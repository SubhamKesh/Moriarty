import { reconcileReferralsForTeamPayment } from '../referrals/referralService.js';
import { query, withTransaction } from '../../core/db.js';
import { AppError, readJsonBody, sendOk } from '../../core/http.js';
import { signCloudinaryUpload } from '../../core/cloudinarySign.js';
import { sendPaymentStatusEmail, sendPaymentUnlockedEmail } from '../../core/emailService.js';
import {
  ADMIN_UPLOAD_PURPOSE_TO_SECTION,
  logAdminAudit,
  parseJsonField,
  parsePagination,
  parsePositiveInt,
  sanitizeCsvCell,
} from './adminCms.helpers.js';

const VALID_INQUIRY_STATUSES = new Set(['NEW', 'READ', 'RESOLVED']);
const VALID_PAYMENT_STATUSES = new Set(['UNPAID', 'PENDING_VERIFICATION', 'APPROVED', 'REJECTED']);
const VALID_TRACKS = new Set(['HARDWARE', 'SOFTWARE']);

const UPLOAD_PURPOSE_ALIASES = {
  gallery_thumbnail: 'gallery_photo',
  brochure_pdf: 'site_document',
  sop_pdf: 'site_document',
};

// --- 1. ADMIN MEDIA SIGNING ---

export async function handleAdminUploadSign(req, res) {
  const { purpose: rawPurpose, mimeType, fileSizeBytes } = await readJsonBody(req);
  const purpose = UPLOAD_PURPOSE_ALIASES[rawPurpose] || rawPurpose;
  const requiredSection = ADMIN_UPLOAD_PURPOSE_TO_SECTION[purpose];

  if (!requiredSection) {
    throw new AppError('FORBIDDEN_PURPOSE', 'Invalid or unauthorized upload purpose for Admin.', 403);
  }

  if (req.user.role !== 'SUPER_ADMIN') {
    const perms = await query(
      `SELECT 1 FROM admin_permissions WHERE admin_id = ? AND section_key = ? LIMIT 1`,
      [req.user.id, requiredSection]
    );
    if (!perms.length) {
      throw new AppError('FORBIDDEN', `Missing permission for section: ${requiredSection}.`, 403);
    }
  }

  const signed = signCloudinaryUpload({ purpose, mimeType, fileSizeBytes });

  // Track PENDING media asset so cleanup-media.js can sweep abandoned admin uploads
  const baseUrl = (
    process.env.CLOUDINARY_PUBLIC_BASE_URL || `https://res.cloudinary.com/${signed.cloudName}/`
  ).replace(/\/+$/, '');
  const fullPublicId = `${signed.params.folder}/${signed.params.public_id}`;
  const placeholderUrl = `${baseUrl}/${signed.resourceType}/upload/${fullPublicId}`;

  await query(
    `INSERT INTO media_assets (id, purpose, cloudinary_public_id, public_url, resource_type, mime_type, file_size_bytes, status, uploaded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)`,
    [
      signed.assetId,
      purpose,
      fullPublicId,
      placeholderUrl,
      signed.resourceType,
      String(mimeType || '').trim().toLowerCase(),
      Math.floor(Number(fileSizeBytes)),
      req.user.id,
    ]
  );

  return sendOk(res, signed);
}

// --- 2. CONTACT INQUIRIES ---

function mapInquiry(r) {
  return {
    id: r.id,
    senderName: r.sender_name,
    name: r.sender_name,
    senderEmail: r.sender_email,
    email: r.sender_email,
    subject: r.subject,
    message: r.message,
    status: r.status,
    handledBy: r.handled_by,
    internalNote: r.internal_note,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function handleListInquiries(req, res) {
  const { page, limit, offset } = parsePagination(req.query, 20, 100);
  const rawStatus = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';
  const status = rawStatus === 'OPEN' ? 'NEW' : rawStatus;
  const where = [];
  const params = [];

  if (status) {
    if (!VALID_INQUIRY_STATUSES.has(status)) {
      throw new AppError('VALIDATION_ERROR', 'Invalid status filter.', 400);
    }
    where.push('status = ?');
    params.push(status);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const safeLimit = Math.max(1, Math.floor(limit));
  const safeOffset = Math.max(0, Math.floor(offset));
  const [countRows, rows] = await Promise.all([
    query(`SELECT COUNT(*) AS total FROM contact_inquiries ${whereSql}`, params),
    query(
      `SELECT * FROM contact_inquiries ${whereSql} ORDER BY created_at DESC, id DESC LIMIT ${safeLimit} OFFSET ${safeOffset}`,
      params
    ),
  ]);

  const total = Number(countRows[0]?.total || 0);
  return sendOk(res, rows.map(mapInquiry), { page, limit, total, totalPages: Math.ceil(total / limit) });
}

export async function handleUpdateInquiry(req, res) {
  const id = parsePositiveInt(req.params.id);
  const b = await readJsonBody(req);
  const existing = await query(`SELECT * FROM contact_inquiries WHERE id = ? LIMIT 1`, [id]);
  if (!existing.length) throw new AppError('NOT_FOUND', 'Inquiry not found.', 404);
  const prev = existing[0];

  const status = b.status ? b.status.toUpperCase() : prev.status;
  if (!VALID_INQUIRY_STATUSES.has(status)) {
    throw new AppError('VALIDATION_ERROR', 'status must be NEW, READ, or RESOLVED.', 400);
  }

  await withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE contact_inquiries SET status = ?, internal_note = ?, handled_by = ? WHERE id = ?`,
      [status, b.internalNote !== undefined ? (b.internalNote?.trim() || null) : prev.internal_note, req.user.id, id]
    );
    await logAdminAudit(conn, req, {
      sectionKey: 'inquiries',
      action: 'UPDATE',
      entityId: id,
      beforeSnapshot: { status: prev.status },
      afterSnapshot: { status },
    });
  });

  return sendOk(res, { id, status });
}

// --- 3. REGISTRATIONS & PAYMENT VERIFICATION ---

function dispatchPaymentEmailAsync(teamId, { recipients, teamName, teamCode, status, rejectionReason }) {
  Promise.resolve()
    .then(() =>
      sendPaymentStatusEmail({
        to: recipients.join(', '),
        teamName,
        teamCode,
        status,
        rejectionReason,
      })
    )
    .then((result) => {
      if (result.sent) {
        return query(
          `UPDATE teams SET last_status_email_status = 'SENT', last_status_email_sent_at = UTC_TIMESTAMP() WHERE id = ?`,
          [teamId]
        );
      }
      return query(`UPDATE teams SET last_status_email_status = 'FAILED' WHERE id = ?`, [teamId]);
    })
    .catch(() => query(`UPDATE teams SET last_status_email_status = 'FAILED' WHERE id = ?`, [teamId]));
}

function mapRegistrationRow(r) {
  const extra = parseJsonField(r.extra_payment_fields_json, {});
  const paymentHistory = Array.isArray(extra.paymentHistory) ? extra.paymentHistory : [];
  const creditAmountInr = Math.max(0, Math.floor(Number(extra.paymentCreditInr) || 0));
  return {
    id: r.id,
    teamCode: r.team_code,
    code: r.team_code,
    teamName: r.team_name,
    name: r.team_name,
    track: r.track,
    paymentStatus: r.payment_status,
    stageStatus: r.stage_status,
    isRosterLocked: Boolean(r.is_roster_locked),
    teamSizeSnapshot: r.team_size_snapshot,
    amountExpectedInr: r.amount_expected_inr,
    amount: r.amount_expected_inr,
    baseAmountInr: extra.baseAmountInr ?? r.amount_expected_inr,
    creditAmountInr,
    noAdditionalPayment: Boolean(extra.noAdditionalPayment),
    paymentHistoryCount: paymentHistory.length,
    utrNumber: r.utr_number,
    utr: r.utr_number,
    payerAccountHolderName: r.payer_account_holder_name,
    accountHolderName: r.payer_account_holder_name,
    paymentProofUrl: r.payment_proof_url,
    paymentScreenshotUrl: r.payment_proof_url,
    screenshotUrl: r.payment_proof_url,
    paymentSubmittedAt: r.payment_submitted_at,
    rejectionReason: r.rejection_reason,
    lastStatusEmailStatus: r.last_status_email_status,
    createdAt: r.created_at,
    leaderName: r.leader_name,
    leaderEmail: r.leader_email,
    memberCount: Number(r.member_count || 0),
  };
}

export async function handleListRegistrations(req, res) {
  const { page, limit, offset } = parsePagination(req.query, 25, 100);
  const rawSearch = typeof req.query.q === 'string' ? req.query.q : req.query.search;
  const q = typeof rawSearch === 'string' ? rawSearch.trim() : '';
  const paymentStatus = typeof req.query.paymentStatus === 'string' ? req.query.paymentStatus.trim().toUpperCase() : '';
  const track = typeof req.query.track === 'string' ? req.query.track.trim().toUpperCase() : '';
  const rawSort = typeof req.query.sort === 'string' ? req.query.sort.trim() : (typeof req.query.sortBy === 'string' ? req.query.sortBy.trim() : 'created_desc');

  const where = [];
  const params = [];

  if (paymentStatus && VALID_PAYMENT_STATUSES.has(paymentStatus)) {
    where.push('t.payment_status = ?');
    params.push(paymentStatus);
  }
  if (track && VALID_TRACKS.has(track)) {
    where.push('t.track = ?');
    params.push(track);
  }
  if (q) {
    const like = `%${q}%`;
    where.push(
      `(t.team_name LIKE ? OR t.team_code LIKE ? OR t.utr_number LIKE ? OR EXISTS (SELECT 1 FROM users u WHERE u.team_id = t.id AND (u.full_name LIKE ? OR u.email LIKE ?)))`
    );
    params.push(like, like, like, like, like);
  }

  const orderMap = {
    created_desc: 't.created_at DESC',
    createdAt: 't.created_at DESC',
    created_asc: 't.created_at ASC',
    name_asc: 't.team_name ASC',
    name: 't.team_name ASC',
    utr_asc: 't.utr_number ASC',
    utr: 't.utr_number ASC',
  };
  const orderBy = orderMap[rawSort] || orderMap.created_desc;
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const safeLimit = Math.max(1, Math.floor(limit));
  const safeOffset = Math.max(0, Math.floor(offset));
  const [countRows, rows] = await Promise.all([
    query(`SELECT COUNT(*) AS total FROM teams t ${whereSql}`, params),
    query(
      `SELECT t.id, t.team_code, t.team_name, t.track, t.payment_status, t.stage_status,
              t.is_roster_locked, t.team_size_snapshot, t.amount_expected_inr,
              t.utr_number, t.payer_account_holder_name, t.payment_proof_url,
              t.extra_payment_fields_json, t.payment_submitted_at, t.rejection_reason,
              t.last_status_email_status, t.created_at,
              leader.full_name AS leader_name, leader.email AS leader_email,
              (SELECT COUNT(*) FROM users m WHERE m.team_id = t.id) AS member_count
       FROM teams t
       INNER JOIN users leader ON leader.id = t.leader_user_id
       ${whereSql}
       ORDER BY ${orderBy}
       LIMIT ${safeLimit} OFFSET ${safeOffset}`,
      params
    ),
  ]);

  const total = Number(countRows[0]?.total || 0);
  return sendOk(res, rows.map(mapRegistrationRow), { page, limit, total, totalPages: Math.ceil(total / limit) });
}

export async function handleGetRegistrationDetail(req, res) {
  const teamId = parsePositiveInt(req.params.teamId, 'teamId');
  const [teamRows, members] = await Promise.all([
    query(`SELECT * FROM teams WHERE id = ? LIMIT 1`, [teamId]),
    query(
      `SELECT id, full_name, email, phone, college_name, profile_image_url, is_leader,
              whatsapp_channel_joined, onboarding_step
       FROM users
       WHERE team_id = ?
       ORDER BY is_leader DESC, id ASC`,
      [teamId]
    ),
  ]);

  if (!teamRows.length) throw new AppError('NOT_FOUND', 'Team not found.', 404);
  const t = teamRows[0];
  const extraPaymentFields = parseJsonField(t.extra_payment_fields_json, {});
  const paymentHistory = Array.isArray(extraPaymentFields.paymentHistory)
    ? extraPaymentFields.paymentHistory
    : [];
  const creditAmountInr = Math.max(0, Math.floor(Number(extraPaymentFields.paymentCreditInr) || 0));
  return sendOk(res, {
    team: {
      id: t.id,
      teamCode: t.team_code,
      code: t.team_code,
      teamName: t.team_name,
      name: t.team_name,
      track: t.track,
      paymentStatus: t.payment_status,
      stageStatus: t.stage_status,
      isRosterLocked: Boolean(t.is_roster_locked),
      teamSizeSnapshot: t.team_size_snapshot,
      amountExpectedInr: t.amount_expected_inr,
      amount: t.amount_expected_inr,
      baseAmountInr: extraPaymentFields.baseAmountInr ?? t.amount_expected_inr,
      creditAmountInr,
      noAdditionalPayment: Boolean(extraPaymentFields.noAdditionalPayment),
      paymentHistory,
      paymentHistoryCount: paymentHistory.length,
      utrNumber: t.utr_number,
      utr: t.utr_number,
      payerAccountHolderName: t.payer_account_holder_name,
      accountHolderName: t.payer_account_holder_name,
      paymentProofUrl: t.payment_proof_url,
      paymentScreenshotUrl: t.payment_proof_url,
      screenshotUrl: t.payment_proof_url,
      extraPaymentFields,
      paymentSubmittedAt: t.payment_submitted_at,
      rejectionReason: t.rejection_reason,
      adminNotes: t.admin_notes,
      lastStatusEmailStatus: t.last_status_email_status,
      createdAt: t.created_at,
    },
    members: members.map((m) => ({
      id: m.id,
      userId: m.id,
      fullName: m.full_name,
      email: m.email,
      phone: m.phone,
      college: m.college_name,
      profilePhotoUrl: m.profile_image_url,
      isLeader: Boolean(m.is_leader),
      memberRole: m.is_leader ? 'LEADER' : 'MEMBER',
      whatsappJoined: Boolean(m.whatsapp_channel_joined),
      onboardingStep: m.onboarding_step,
    })),
  });
}

export async function handleVerifyRegistration(req, res) {
  const teamId = parsePositiveInt(req.params.teamId, 'teamId');
  const b = await readJsonBody(req);
  const decision = typeof b.decision === 'string' ? b.decision.trim().toUpperCase() : '';

  if (decision !== 'APPROVED' && decision !== 'REJECTED') {
    throw new AppError('VALIDATION_ERROR', 'decision must be APPROVED or REJECTED.', 400);
  }
  if (decision === 'REJECTED' && !b.rejectionReason?.trim()) {
    throw new AppError('VALIDATION_ERROR', 'rejectionReason is required when rejecting payment.', 400);
  }

  const emailContext = await withTransaction(async (conn) => {
    const [rows] = await conn.execute(`SELECT * FROM teams WHERE id = ? FOR UPDATE`, [teamId]);
    if (!rows.length) throw new AppError('NOT_FOUND', 'Team not found.', 404);
    const team = rows[0];

    if (team.payment_status === 'UNPAID') {
      throw new AppError(
        'PAYMENT_NOT_SUBMITTED',
        'Cannot approve or reject a team that has not submitted payment proof.',
        409
      );
    }

    if (decision === 'APPROVED') {
      const nextStage = team.stage_status === 'ONBOARDING' ? 'REGISTERED' : team.stage_status;
      await conn.execute(
        `UPDATE teams
         SET payment_status = 'APPROVED', stage_status = ?,
             reviewed_by = ?, reviewed_at = UTC_TIMESTAMP(),
             rejection_reason = NULL, admin_notes = ?
         WHERE id = ?`,
        [nextStage, req.user.id, b.adminNotes?.trim() || null, teamId]
      );
    } else {
      const nextStage = team.stage_status === 'OFFLINE_ROUND_SELECTED' ? 'OFFLINE_ROUND_SELECTED' : team.stage_status;
      await conn.execute(
        `UPDATE teams
         SET payment_status = 'REJECTED', stage_status = ?,
             reviewed_by = ?, reviewed_at = UTC_TIMESTAMP(),
             rejection_reason = ?, admin_notes = ?
         WHERE id = ?`,
        [nextStage, req.user.id, b.rejectionReason.trim(), b.adminNotes?.trim() || null, teamId]
      );
    }

    if (decision === 'APPROVED') {
      await reconcileReferralsForTeamPayment(conn, { teamId, decision });
    }

    await logAdminAudit(conn, req, {
      sectionKey: 'registrations',
      action: decision === 'APPROVED' ? 'APPROVE_PAYMENT' : 'REJECT_PAYMENT',
      entityId: teamId,
      beforeSnapshot: { paymentStatus: team.payment_status, stageStatus: team.stage_status },
      afterSnapshot: { paymentStatus: decision, rejectionReason: b.rejectionReason?.trim() || null },
    });

    const [members] = await conn.execute(`SELECT email, full_name FROM users WHERE team_id = ?`, [teamId]);
    return {
      recipients: members.map((m) => m.email),
      teamName: team.team_name,
      teamCode: team.team_code,
      status: decision,
      rejectionReason: b.rejectionReason?.trim() || null,
    };
  });

  // Non-blocking email dispatch AFTER DB commit
  if (emailContext.recipients.length > 0) {
    dispatchPaymentEmailAsync(teamId, emailContext);
  }

  return sendOk(res, { teamId, paymentStatus: decision });
}

export async function handleUnlockRegistrationPayment(req, res) {
  const teamId = parsePositiveInt(req.params.teamId, 'teamId');
  const b = await readJsonBody(req);
  const reason = typeof b.reason === 'string' ? b.reason.trim() : '';
  const isSuperAdmin = req.user?.role === 'SUPER_ADMIN';
  const rawDeduct = b.deductAmountInr ?? b.creditAmountInr ?? 0;
  const parsedDeduct = Number.isFinite(Number(rawDeduct)) ? Math.max(0, Math.floor(Number(rawDeduct))) : 0;
  const deductAmountInr = isSuperAdmin ? parsedDeduct : 0;

  if (!reason) {
    throw new AppError('VALIDATION_ERROR', 'A reason is required when unlocking a verified payment.', 400);
  }

  const outcome = await withTransaction(async (conn) => {
    const [rows] = await conn.execute(`SELECT * FROM teams WHERE id = ? FOR UPDATE`, [teamId]);
    if (!rows.length) throw new AppError('NOT_FOUND', 'Team not found.', 404);
    const team = rows[0];

    if (team.payment_status !== 'APPROVED') {
      throw new AppError(
        'INVALID_STATE',
        'Only teams with APPROVED payment can be unlocked for re-payment.',
        409
      );
    }

    // Allow unlocking verified offline payment while keeping current stage_status intact

    const prevExtra = parseJsonField(team.extra_payment_fields_json, {});
    const history = Array.isArray(prevExtra.paymentHistory) ? [...prevExtra.paymentHistory] : [];

    history.push({
      attemptNumber: history.length + 1,
      previousStatus: team.payment_status,
      eventType: 'UNLOCKED_BY_ADMIN',
      utr: team.utr_number || null,
      accountHolderName: team.payer_account_holder_name || null,
      amount: team.amount_expected_inr ?? 0,
      baseAmountInr: prevExtra.baseAmountInr ?? team.amount_expected_inr ?? 0,
      creditAppliedInr: prevExtra.paymentCreditInr ?? 0,
      creditGrantedInr: deductAmountInr,
      noAdditionalPayment: Boolean(prevExtra.noAdditionalPayment),
      teamSizeSnapshot: team.team_size_snapshot || null,
      paymentProofUrl: team.payment_proof_url || null,
      submittedAt: team.payment_submitted_at || null,
      archivedAt: new Date().toISOString(),
      archivedBy: req.user?.email || req.user?.role || 'ADMIN',
      reason,
    });

    const nextExtra = {
      ...prevExtra,
      paymentHistory: history,
      paymentCreditInr: deductAmountInr,
      noAdditionalPayment: false,
      lastUnlockReason: reason,
      lastUnlockedAt: new Date().toISOString(),
    };

    const preservedStage = team.stage_status === 'OFFLINE_ROUND_SELECTED' ? 'OFFLINE_ROUND_SELECTED' : 'ONBOARDING';
    await conn.execute(
      `UPDATE teams
       SET payment_status = 'UNPAID',
           stage_status = ?,
           is_roster_locked = 0,
           idempotency_key = NULL,
           utr_number = NULL,
           payer_account_holder_name = NULL,
           payment_proof_url = NULL,
           payment_proof_asset_id = NULL,
           payment_submitted_at = NULL,
           rejection_reason = NULL,
           admin_notes = ?,
           extra_payment_fields_json = ?,
           reviewed_by = ?,
           reviewed_at = UTC_TIMESTAMP()
       WHERE id = ?`,
      [preservedStage, reason, JSON.stringify(nextExtra), req.user.id, teamId]
    );

    await logAdminAudit(conn, req, {
      sectionKey: 'registrations',
      action: 'UNLOCK_PAYMENT',
      entityId: teamId,
      beforeSnapshot: {
        paymentStatus: team.payment_status,
        stageStatus: team.stage_status,
        utr: team.utr_number,
        amount: team.amount_expected_inr,
      },
      afterSnapshot: {
        paymentStatus: 'UNPAID',
        stageStatus: preservedStage,
        isRosterLocked: false,
        creditAmountInr: deductAmountInr,
        reason,
      },
    });

    const [members] = await conn.execute(`SELECT email FROM users WHERE team_id = ?`, [teamId]);

    return {
      payload: {
        teamId,
        paymentStatus: 'UNPAID',
        stageStatus: preservedStage,
        isRosterLocked: false,
        creditAmountInr: deductAmountInr,
        paymentHistory: history,
        paymentHistoryCount: history.length,
      },
      emailContext: {
        recipients: members.map((m) => m.email).filter(Boolean),
        teamName: team.team_name,
        teamCode: team.team_code,
        reason,
        creditAmountInr: deductAmountInr,
      },
    };
  });

  // Non-blocking acknowledgement email dispatch AFTER DB commit
  if (outcome.emailContext.recipients.length > 0) {
    Promise.allSettled(
      outcome.emailContext.recipients.map((to) =>
        sendPaymentUnlockedEmail({
          to,
          teamName: outcome.emailContext.teamName,
          teamCode: outcome.emailContext.teamCode,
          reason: outcome.emailContext.reason,
          creditAmountInr: outcome.emailContext.creditAmountInr,
        })
      )
    )
      .then((results) => {
        const anySent = results.some((r) => r.status === 'fulfilled' && r.value?.sent);
        if (anySent) {
          return query(
            `UPDATE teams SET last_status_email_status = 'SENT', last_status_email_sent_at = UTC_TIMESTAMP() WHERE id = ?`,
            [teamId]
          );
        }
        return query(`UPDATE teams SET last_status_email_status = 'FAILED' WHERE id = ?`, [teamId]);
      })
      .catch(() => query(`UPDATE teams SET last_status_email_status = 'FAILED' WHERE id = ?`, [teamId]));
  }

  return sendOk(res, outcome.payload);
}

export async function handleUnlockTeamRoster(req, res) {
  const teamId = parsePositiveInt(req.params.teamId, 'teamId');
  const b = await readJsonBody(req);
  const reason = typeof b.reason === 'string' && b.reason.trim()
    ? b.reason.trim().slice(0, 500)
    : 'Emergency team roster unlock by admin.';

  const payload = await withTransaction(async (conn) => {
    const [rows] = await conn.execute(`SELECT * FROM teams WHERE id = ? FOR UPDATE`, [teamId]);
    if (!rows.length) throw new AppError('NOT_FOUND', 'Team not found.', 404);
    const team = rows[0];

    if (!team.is_roster_locked) {
      return {
        teamId,
        isRosterLocked: false,
        stageStatus: team.stage_status,
        alreadyUnlocked: true,
      };
    }

    await conn.execute(
      `UPDATE teams
       SET is_roster_locked = 0,
           admin_notes = ?
       WHERE id = ?`,
      [reason, teamId]
    );

    await logAdminAudit(conn, req, {
      sectionKey: 'registrations',
      action: 'UNLOCK_TEAM_ROSTER',
      entityId: teamId,
      beforeSnapshot: {
        isRosterLocked: true,
        stageStatus: team.stage_status,
        paymentStatus: team.payment_status,
      },
      afterSnapshot: {
        isRosterLocked: false,
        stageStatus: team.stage_status,
        reason,
      },
    });

    return {
      teamId,
      isRosterLocked: false,
      stageStatus: team.stage_status,
      reason,
    };
  });

  return sendOk(res, payload);
}

export async function handleResendRegistrationEmail(req, res) {
  const teamId = parsePositiveInt(req.params.teamId, 'teamId');
  const [teamRows, members] = await Promise.all([
    query(`SELECT * FROM teams WHERE id = ? LIMIT 1`, [teamId]),
    query(`SELECT email FROM users WHERE team_id = ?`, [teamId]),
  ]);

  if (!teamRows.length) throw new AppError('NOT_FOUND', 'Team not found.', 404);
  const team = teamRows[0];
  if (team.payment_status !== 'APPROVED' && team.payment_status !== 'REJECTED') {
    throw new AppError('INVALID_STATE', 'Can only resend status email for APPROVED or REJECTED teams.', 409);
  }

  dispatchPaymentEmailAsync(teamId, {
    recipients: members.map((m) => m.email),
    teamName: team.team_name,
    teamCode: team.team_code,
    status: team.payment_status,
    rejectionReason: team.rejection_reason,
  });

  return sendOk(res, { queued: true, teamId });
}

export async function handleExportRegistrationsCsv(req, res) {
  const rows = await query(
    `SELECT t.team_code, t.team_name, t.track, t.payment_status, t.stage_status,
            t.amount_expected_inr, t.utr_number, t.payer_account_holder_name,
            leader.full_name AS leader_name, leader.email AS leader_email, leader.phone AS leader_phone,
            (SELECT COUNT(*) FROM users m WHERE m.team_id = t.id) AS member_count,
            t.created_at
     FROM teams t
     INNER JOIN users leader ON leader.id = t.leader_user_id
     ORDER BY t.created_at DESC`
  );

  const headers = [
    'Team Code', 'Team Name', 'Track', 'Payment Status', 'Stage Status',
    'Members', 'Expected INR', 'UTR', 'Payer Name', 'Leader Name', 'Leader Email', 'Leader Phone', 'Created At',
  ];

  const csvLines = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((r) =>
      [
        r.team_code, r.team_name, r.track, r.payment_status, r.stage_status,
        r.member_count, r.amount_expected_inr, r.utr_number, r.payer_account_holder_name,
        r.leader_name, r.leader_email, r.leader_phone, r.created_at,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    ),
  ];

  res.writeHead(200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': 'attachment; filename="moriarty_registrations.csv"',
  });
  res.end(csvLines.join('\n'));
}

export async function handleDeleteInquiry(req, res) {
  const id = parsePositiveInt(req.params.id, 'id');

  const deleted = await withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      `SELECT id, sender_name, sender_email, subject, status FROM contact_inquiries WHERE id = ? LIMIT 1 FOR UPDATE`,
      [id]
    );
    if (!rows.length) {
      throw new AppError('NOT_FOUND', 'Inquiry not found.', 404);
    }
    const prev = rows[0];
    await conn.execute(`DELETE FROM contact_inquiries WHERE id = ?`, [id]);

    await logAdminAudit(conn, req, {
      sectionKey: 'inquiries',
      action: 'DELETE_INQUIRY',
      entityId: id,
      beforeSnapshot: {
        senderName: prev.sender_name,
        senderEmail: prev.sender_email,
        subject: prev.subject,
        status: prev.status,
      },
    });

    return { deletedId: id };
  });

  return sendOk(res, deleted);
}

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function getInquiryNotificationRecipients() {
  const [payRows, siteRows] = await Promise.all([
    query(`SELECT extra_config_json FROM payment_settings WHERE id = 1 LIMIT 1`),
    query(`SELECT contact_email FROM site_settings WHERE id = 1 LIMIT 1`),
  ]);

  const extra = parseJsonField(payRows[0]?.extra_config_json, {});
  const fallbackContactEmail =
    typeof siteRows[0]?.contact_email === 'string' && SIMPLE_EMAIL_RE.test(siteRows[0].contact_email.trim())
      ? siteRows[0].contact_email.trim().toLowerCase()
      : null;

  if (Array.isArray(extra.inquiryNotificationEmails)) {
    const cleaned = [...new Set(
      extra.inquiryNotificationEmails
        .map((e) => String(e || '').trim().toLowerCase())
        .filter((e) => SIMPLE_EMAIL_RE.test(e))
    )];
    return { emails: cleaned, isConfigured: true, fallbackContactEmail };
  }

  return {
    emails: fallbackContactEmail ? [fallbackContactEmail] : [],
    isConfigured: false,
    fallbackContactEmail,
  };
}

export async function handleGetInquiryNotificationEmails(_req, res) {
  const data = await getInquiryNotificationRecipients();
  return sendOk(res, data);
}

export async function handleUpdateInquiryNotificationEmails(req, res) {
  const b = await readJsonBody(req);
  if (!Array.isArray(b.emails)) {
    throw new AppError('VALIDATION_ERROR', 'emails must be an array of email addresses.', 400);
  }

  const normalized = [];
  const seen = new Set();
  for (const raw of b.emails) {
    const email = String(raw || '').trim().toLowerCase();
    if (!email) continue;
    if (!SIMPLE_EMAIL_RE.test(email) || email.length > 254) {
      throw new AppError('VALIDATION_ERROR', `Invalid email address: "${raw}"`, 400);
    }
    if (!seen.has(email)) {
      seen.add(email);
      normalized.push(email);
    }
  }

  if (normalized.length > 20) {
    throw new AppError('VALIDATION_ERROR', 'You can configure up to 20 notification email addresses.', 400);
  }

  await withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      `SELECT extra_config_json FROM payment_settings WHERE id = 1 LIMIT 1 FOR UPDATE`
    );
    const prevExtra = parseJsonField(rows[0]?.extra_config_json, {});
    const nextExtra = {
      ...prevExtra,
      inquiryNotificationEmails: normalized,
    };

    await conn.execute(
      `UPDATE payment_settings SET extra_config_json = ?, updated_by = ? WHERE id = 1`,
      [JSON.stringify(nextExtra), req.user.id]
    );

    await logAdminAudit(conn, req, {
      sectionKey: 'inquiries',
      action: 'UPDATE_INQUIRY_NOTIFICATION_EMAILS',
      entityId: '1',
      beforeSnapshot: { inquiryNotificationEmails: prevExtra.inquiryNotificationEmails || [] },
      afterSnapshot: { inquiryNotificationEmails: normalized },
    });
  });

  return sendOk(res, { emails: normalized, isConfigured: true });
}
