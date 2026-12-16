import { query } from '../../core/db.js';
import { AppError, sendOk } from '../../core/http.js';
import { parseJsonField, parsePagination, parsePositiveInt } from '../adminCms/adminCms.helpers.js';

function mapUserRow(u) {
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
    onboardingStep: u.onboarding_step,
    emailVerifiedAt: u.email_verified_at,
    createdAt: u.created_at,
    teamId: u.team_id,
    teamCode: u.team_code,
    teamName: u.team_name,
    paymentStatus: u.payment_status,
    stageStatus: u.stage_status,
    utr: u.utr_number,
    utrNumber: u.utr_number,
  };
}

export async function handleListUsers(req, res) {
  const { page, limit, offset } = parsePagination(req.query, 25, 100);
  const rawSearch = typeof req.query.q === 'string' ? req.query.q : req.query.search;
  const q = typeof rawSearch === 'string' ? rawSearch.trim() : '';
  const where = [`u.role = 'USER'`];
  const params = [];

  if (q) {
    const like = `%${q}%`;
    where.push(`(u.full_name LIKE ? OR u.email LIKE ? OR u.college_name LIKE ? OR t.team_name LIKE ? OR t.team_code LIKE ?)`);
    params.push(like, like, like, like, like);
  }

  const whereSql = `WHERE ${where.join(' AND ')}`;

  const safeLimit = Math.max(1, Math.floor(limit));
  const safeOffset = Math.max(0, Math.floor(offset));
  const [countRows, rows] = await Promise.all([
    query(`SELECT COUNT(*) AS total FROM users u LEFT JOIN teams t ON t.id = u.team_id ${whereSql}`, params),
    query(
      `SELECT u.id, u.email, u.full_name, u.phone, u.college_name, u.profile_image_url,
              u.selected_track, u.is_leader, u.whatsapp_channel_joined, u.onboarding_step,
              u.email_verified_at, u.created_at,
              t.id AS team_id, t.team_code, t.team_name, t.payment_status, t.stage_status, t.utr_number
       FROM users u
       LEFT JOIN teams t ON t.id = u.team_id
       ${whereSql}
       ORDER BY u.created_at DESC, u.id DESC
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
    const teamRows = await query(`SELECT * FROM teams WHERE id = ? LIMIT 1`, [u.team_id]);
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
        amountExpectedInr: t.amount_expected_inr,
        utrNumber: t.utr_number,
        payerAccountHolderName: t.payer_account_holder_name,
        paymentScreenshotUrl: t.payment_screenshot_url,
        paymentSubmittedAt: t.payment_submitted_at,
        rejectionReason: t.rejection_reason,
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