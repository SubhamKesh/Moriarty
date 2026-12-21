import { query, withTransaction } from '../../core/db.js';
import { AppError, sendOk } from '../../core/http.js';
import { logAdminAudit, parseJsonField, parsePagination, parsePositiveInt } from '../adminCms/adminCms.helpers.js';

function mapUserRow(u) {
  const socials = parseJsonField(u.socials_json, {});
  return {
    id: u.id,
    email: u.email,
    fullName: u.full_name,
    phone: u.phone,
    college: u.college_name,
    collegeName: u.college_name,
    profilePhotoUrl: u.profile_image_url,
    profileImageUrl: u.profile_image_url,
    selectedTrack: u.selected_track,
    isLeader: Boolean(u.is_leader),
    whatsappJoined: Boolean(u.whatsapp_channel_joined),
    gdgChapterMember: Boolean(socials?.gdgChapterMember),
    onboardingStep: u.onboarding_step,
    emailVerifiedAt: u.email_verified_at,
    createdAt: u.created_at,
    teamId: u.team_id,
    teamCode: u.team_code,
    teamName: u.team_name,
    track: u.team_track || u.selected_track,
    paymentStatus: u.payment_status,
    stageStatus: u.stage_status,
    amountExpectedInr: u.amount_expected_inr,
    amount: u.amount_expected_inr,
    utr: u.utr_number,
    utrNumber: u.utr_number,
    accountHolderName: u.payer_account_holder_name,
    payerAccountHolderName: u.payer_account_holder_name,
    paymentProofUrl: u.payment_proof_url,
    paymentScreenshotUrl: u.payment_proof_url,
    screenshotUrl: u.payment_proof_url,
    paymentSubmittedAt: u.payment_submitted_at,
    rejectionReason: u.rejection_reason,
  };
}

export async function handleListUsers(req, res) {
  const { page, limit, offset } = parsePagination(req.query, 50, 100);
  const rawSearch = typeof req.query.q === 'string' ? req.query.q : req.query.search;
  const q = typeof rawSearch === 'string' ? rawSearch.trim() : '';
  const where = [`u.role = 'USER'`];
  const params = [];

  if (q) {
    const like = `%${q}%`;
    where.push(`(u.full_name LIKE ? OR u.email LIKE ? OR u.college_name LIKE ? OR t.team_name LIKE ? OR t.team_code LIKE ? OR t.utr_number LIKE ?)`);
    params.push(like, like, like, like, like, like);
  }

  const whereSql = `WHERE ${where.join(' AND ')}`;

  const safeLimit = Math.max(1, Math.floor(limit));
  const safeOffset = Math.max(0, Math.floor(offset));
  const [countRows, rows] = await Promise.all([
    query(`SELECT COUNT(*) AS total FROM users u LEFT JOIN teams t ON t.id = u.team_id ${whereSql}`, params),
    query(
      `SELECT u.id, u.email, u.full_name, u.phone, u.college_name, u.profile_image_url,
              u.selected_track, u.is_leader, u.whatsapp_channel_joined, u.socials_json, u.onboarding_step,
              u.email_verified_at, u.created_at,
              t.id AS team_id, t.team_code, t.team_name, t.track AS team_track,
              t.payment_status, t.stage_status, t.amount_expected_inr,
              t.utr_number, t.payer_account_holder_name, t.payment_proof_url,
              t.payment_submitted_at, t.rejection_reason
       FROM users u
       LEFT JOIN teams t ON t.id = u.team_id
       ${whereSql}
       ORDER BY (t.id IS NULL) ASC, t.created_at DESC, u.is_leader DESC, u.created_at DESC, u.id DESC
       LIMIT ${safeLimit} OFFSET ${safeOffset}`,
      params
    ),
  ]);

  const total = Number(countRows[0]?.total || 0);
  return sendOk(res, rows.map(mapUserRow), { page, limit, total, totalPages: Math.ceil(total / limit) });
}

export async function handleGetUserDetail(req, res) {
  const userId = parsePositiveInt(req.params.id, 'id');
  const rows = await query(
    `SELECT u.id, u.email, u.full_name, u.phone, u.college_name, u.profile_image_url,
            u.selected_track, u.team_id, u.is_leader, u.socials_json,
            u.college_handles_acknowledged, u.whatsapp_channel_joined,
            u.terms_version_accepted, u.onboarding_step, u.email_verified_at,
            u.is_active, u.last_login_at, u.created_at
     FROM users u
     WHERE u.id = ? AND u.role = 'USER'
     LIMIT 1`,
    [userId]
  );

  if (!rows.length) throw new AppError('NOT_FOUND', 'Participant not found.', 404);
  const u = rows[0];

  let team = null;
  if (u.team_id) {
    const [teamRows, memberRows] = await Promise.all([
      query(`SELECT * FROM teams WHERE id = ? LIMIT 1`, [u.team_id]),
      query(
        `SELECT id, full_name, email, phone, college_name, profile_image_url, is_leader
         FROM users WHERE team_id = ? ORDER BY is_leader DESC, id ASC`,
        [u.team_id]
      ),
    ]);
    const t = teamRows[0] || null;
    if (t) {
      team = {
        id: t.id,
        teamCode: t.team_code,
        teamName: t.team_name,
        track: t.track,
        paymentStatus: t.payment_status,
        stageStatus: t.stage_status,
        isRosterLocked: Boolean(t.is_roster_locked),
        teamSizeSnapshot: t.team_size_snapshot,
        amountExpectedInr: t.amount_expected_inr,
        amount: t.amount_expected_inr,
        utrNumber: t.utr_number,
        utr: t.utr_number,
        payerAccountHolderName: t.payer_account_holder_name,
        accountHolderName: t.payer_account_holder_name,
        paymentProofUrl: t.payment_proof_url,
        paymentScreenshotUrl: t.payment_proof_url,
        screenshotUrl: t.payment_proof_url,
        extraPaymentFields: parseJsonField(t.extra_payment_fields_json, {}),
        paymentSubmittedAt: t.payment_submitted_at,
        rejectionReason: t.rejection_reason,
        adminNotes: t.admin_notes,
        members: memberRows.map((m) => ({
          id: m.id,
          fullName: m.full_name,
          email: m.email,
          phone: m.phone,
          college: m.college_name,
          profilePhotoUrl: m.profile_image_url,
          isLeader: Boolean(m.is_leader),
          memberRole: m.is_leader ? 'LEADER' : 'MEMBER',
        })),
      };
    }
  }

  return sendOk(res, {
    user: {
      id: u.id,
      email: u.email,
      fullName: u.full_name,
      phone: u.phone,
      college: u.college_name,
      collegeName: u.college_name,
      profilePhotoUrl: u.profile_image_url,
      selectedTrack: u.selected_track,
      teamId: u.team_id,
      isLeader: Boolean(u.is_leader),
      socials: parseJsonField(u.socials_json, {}),
      collegeHandlesAcknowledged: Boolean(u.college_handles_acknowledged),
      whatsappJoined: Boolean(u.whatsapp_channel_joined),
      gdgChapterMember: Boolean(parseJsonField(u.socials_json, {})?.gdgChapterMember),
      termsVersionAccepted: u.terms_version_accepted,
      onboardingStep: u.onboarding_step,
      emailVerifiedAt: u.email_verified_at,
      isActive: Boolean(u.is_active),
      lastLoginAt: u.last_login_at,
      createdAt: u.created_at,
    },
    team,
  });
}

export async function handleDeleteUser(req, res) {
  const userId = parsePositiveInt(req.params.id, 'id');

  const deletedMeta = await withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      `SELECT id, email, full_name, team_id, is_leader FROM users WHERE id = ? AND role = 'USER' LIMIT 1 FOR UPDATE`,
      [userId]
    );
    if (!rows.length) {
      throw new AppError('NOT_FOUND', 'Participant not found.', 404);
    }
    const target = rows[0];

    // Handle teams led by this user (fk_teams_leader is ON DELETE RESTRICT)
    const [ledTeams] = await conn.execute(
      `SELECT id, team_code, team_name FROM teams WHERE leader_user_id = ? FOR UPDATE`,
      [userId]
    );

    const deletedTeams = [];
    const reassignedTeams = [];

    for (const team of ledTeams) {
      const [otherMembers] = await conn.execute(
        `SELECT id FROM users WHERE team_id = ? AND id <> ? ORDER BY id ASC`,
        [team.id, userId]
      );

      if (otherMembers.length > 0) {
        const nextLeaderId = otherMembers[0].id;
        await conn.execute(`UPDATE teams SET leader_user_id = ? WHERE id = ?`, [nextLeaderId, team.id]);
        await conn.execute(`UPDATE users SET is_leader = 1 WHERE id = ?`, [nextLeaderId]);
        await conn.execute(
          `UPDATE ppt_submissions SET submitted_by = ? WHERE team_id = ? AND submitted_by = ?`,
          [nextLeaderId, team.id, userId]
        );
        reassignedTeams.push({ teamId: team.id, teamCode: team.team_code, newLeaderId: nextLeaderId });
      } else {
        await conn.execute(`UPDATE users SET team_id = NULL, is_leader = 0 WHERE id = ?`, [userId]);
        await conn.execute(`DELETE FROM teams WHERE id = ?`, [team.id]);
        deletedTeams.push({ teamId: team.id, teamCode: team.team_code, teamName: team.team_name });
      }
    }

    // Reassign any remaining ppt_submissions where this user was submitter (fk_ppt_submitter is ON DELETE RESTRICT)
    await conn.execute(
      `UPDATE ppt_submissions p
       INNER JOIN teams t ON t.id = p.team_id
       SET p.submitted_by = t.leader_user_id
       WHERE p.submitted_by = ?`,
      [userId]
    );

    await conn.execute(`DELETE FROM users WHERE id = ?`, [userId]);

    await logAdminAudit(conn, req, {
      sectionKey: 'registrations',
      action: 'DELETE_USER',
      entityId: userId,
      beforeSnapshot: {
        email: target.email,
        fullName: target.full_name,
        teamId: target.team_id,
      },
      afterSnapshot: { deletedTeams, reassignedTeams },
    });

    return {
      deletedId: userId,
      email: target.email,
      deletedTeamsCount: deletedTeams.length,
      reassignedTeamsCount: reassignedTeams.length,
    };
  });

  return sendOk(res, deletedMeta);
}

export async function handleDeleteRegistration(req, res) {
  const teamId = parsePositiveInt(req.params.teamId, 'teamId');

  const deletedMeta = await withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      `SELECT id, team_code, team_name, track, payment_status FROM teams WHERE id = ? LIMIT 1 FOR UPDATE`,
      [teamId]
    );
    if (!rows.length) {
      throw new AppError('NOT_FOUND', 'Team registration not found.', 404);
    }
    const team = rows[0];

    const [members] = await conn.execute(`SELECT id FROM users WHERE team_id = ?`, [teamId]);
    await conn.execute(
      `UPDATE users SET team_id = NULL, is_leader = 0, onboarding_step = 'PROFILE_AND_TEAM' WHERE team_id = ?`,
      [teamId]
    );
    await conn.execute(`DELETE FROM teams WHERE id = ?`, [teamId]);

    await logAdminAudit(conn, req, {
      sectionKey: 'registrations',
      action: 'DELETE_TEAM_REGISTRATION',
      entityId: teamId,
      beforeSnapshot: {
        teamCode: team.team_code,
        teamName: team.team_name,
        track: team.track,
        paymentStatus: team.payment_status,
        memberCount: members.length,
      },
    });

    return {
      deletedTeamId: teamId,
      teamCode: team.team_code,
      teamName: team.team_name,
      unlinkedMembers: members.length,
    };
  });

  return sendOk(res, deletedMeta);
}
