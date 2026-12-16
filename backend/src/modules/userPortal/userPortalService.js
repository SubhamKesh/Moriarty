import crypto from 'node:crypto';
import { query } from '../../core/db.js';

// Excludes confusing characters 0/O/1/I per Phase 3 specification
const TEAM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TEAM_CODE_LENGTH = 8;

export const VALID_TRACKS = new Set(['HARDWARE', 'SOFTWARE']);
export const MAX_PPT_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_PPT_PAGES = 6;

export const ALLOWED_PPT_MIMES = new Set([
  'application/pdf',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

/**
 * Generate a cryptographically random 8-character team join code (excluding 0/O/1/I).
 * @returns {string}
 */
export function generateTeamCode() {
  const bytes = crypto.randomBytes(TEAM_CODE_LENGTH);
  let code = '';
  for (let i = 0; i < TEAM_CODE_LENGTH; i += 1) {
    code += TEAM_CODE_ALPHABET[bytes[i] % TEAM_CODE_ALPHABET.length];
  }
  return code;
}

/**
 * Infer PPT MIME type from file extension if client sent an empty or generic MIME type.
 * @param {string} filename
 * @param {string} [providedMime]
 * @returns {string}
 */
export function resolvePptMimeType(filename, providedMime = '') {
  const normalized = String(providedMime || '').trim().toLowerCase();
  if (ALLOWED_PPT_MIMES.has(normalized)) return normalized;

  const lower = String(filename || '').trim().toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.pptx')) {
    return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  }
  if (lower.endsWith('.ppt')) return 'application/vnd.ms-powerpoint';
  return normalized;
}

/**
 * Check if a filename has an allowed PPT/PDF extension.
 * @param {string} filename
 */
export function hasValidPptExtension(filename) {
  const lower = String(filename || '').trim().toLowerCase();
  return lower.endsWith('.pdf') || lower.endsWith('.ppt') || lower.endsWith('.pptx');
}

/**
 * Fetch site settings limits safely (works even if site_settings row hasn't been seeded yet).
 * @param {import('mysql2/promise').PoolConnection | null} [conn]
 */
export async function getSiteLimits(conn = null) {
  const sql = `
    SELECT min_team_size, max_team_size, registration_open, registration_deadline,
           ppt_submission_open, ppt_submission_deadline
    FROM site_settings
    WHERE id = 1
    LIMIT 1
  `;
  try {
    const rows = conn ? (await conn.execute(sql))[0] : await query(sql);
    if (rows.length > 0) {
      return {
        minTeamSize: Number(rows[0].min_team_size) || 1,
        maxTeamSize: Number(rows[0].max_team_size) || 5,
        registrationOpen: Boolean(rows[0].registration_open),
        registrationDeadline: rows[0].registration_deadline || null,
        pptSubmissionOpen: Boolean(rows[0].ppt_submission_open),
        pptSubmissionDeadline: rows[0].ppt_submission_deadline || null,
        hasRow: true,
      };
    }
  } catch {
    // Fallback if site_settings table is not yet seeded
  }
  return {
    minTeamSize: 1,
    maxTeamSize: 5,
    registrationOpen: true,
    registrationDeadline: null,
    pptSubmissionOpen: true,
    pptSubmissionDeadline: null,
    hasRow: false,
  };
}

/**
 * Fetch payment_settings singleton row with contract defaults.
 * @param {import('mysql2/promise').PoolConnection | null} [conn]
 */
export async function getPaymentSettings(conn = null) {
  const sql = `
    SELECT is_payment_required, hardware_fee_per_person_inr, software_fee_per_person_inr,
           upi_id, payee_name,
           confirmation_eta_text, instructions_text, refund_policy_note
    FROM payment_settings
    WHERE id = 1
    LIMIT 1
  `;
  const rows = conn ? (await conn.execute(sql))[0] : await query(sql);
  if (rows.length > 0) {
    return {
      isPaymentRequired: Boolean(rows[0].is_payment_required),
      hardwareFeePerPersonInr: Number(rows[0].hardware_fee_per_person_inr),
      softwareFeePerPersonInr: Number(rows[0].software_fee_per_person_inr),
      upiId: rows[0].upi_id || null,
      payeeName: rows[0].payee_name || 'Moriarty Hackathon',
      confirmationEtaText: rows[0].confirmation_eta_text,
      instructionsText: rows[0].instructions_text,
      refundPolicyNote: rows[0].refund_policy_note || null,
    };
  }
  return {
    isPaymentRequired: true,
    hardwareFeePerPersonInr: 100,
    softwareFeePerPersonInr: 49,
    upiId: null,
    payeeName: 'Moriarty Hackathon',
    confirmationEtaText:
      'Confirmation expected within ~1 week. An email will be sent once verified.',
    instructionsText:
      'Scan the UPI QR code matching your track and team size, then upload your payment proof.',
    refundPolicyNote: null,
  };
}
// export add buildUpiPaymentUri 
// Build an NPCI-compliant UPI payment URI with locked payable amount.
export function buildUpiPaymentUri({ upiId, payeeName, amountInr, teamCode }) {
  const pa = encodeURIComponent(upiId.trim());
  const pn = encodeURIComponent((payeeName || 'Moriarty Hackathon').trim());
  const am = Number(amountInr).toFixed(2);
  const tn = encodeURIComponent(`Moriarty ${teamCode}`);
  return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
}

/**
 * Fetch active lossless PNG QR code matching (track, teamSize), prioritizing least-used active QR.
 * @param {import('mysql2/promise').PoolConnection | null} conn
 * @param {'HARDWARE' | 'SOFTWARE'} track
 * @param {number} teamSize
 */
export async function findActiveQrForTeam(conn, track, teamSize) {
  const sql = `
    SELECT id, track, team_size, label, fixed_amount_inr, upi_id, payee_name, qr_image_url
    FROM payment_qr_codes
    WHERE track = ? AND team_size = ? AND is_active = 1
    ORDER BY usage_count ASC, id ASC
    LIMIT 1
  `;
  const rows = conn ? (await conn.execute(sql, [track, teamSize]))[0] : await query(sql, [track, teamSize]);
  return rows[0] || null;
}

/**
 * Mark a media_assets row as ATTACHED if assetId is provided and owned by userId.
 * @param {import('mysql2/promise').PoolConnection} conn
 * @param {string | null | undefined} assetId
 * @param {number} userId
 */
export async function markMediaAttached(conn, assetId, userId) {
  if (!assetId || typeof assetId !== 'string' || !assetId.trim()) return;
  await conn.execute(
    `UPDATE media_assets
     SET status = 'ATTACHED'
     WHERE id = ? AND uploaded_by = ? AND status = 'PENDING'`,
    [assetId.trim(), userId]
  );
}

/**
 * Build the complete participant + team + payment + PPT payload for /user/me and /user/dashboard.
 * @param {number} userId
 */
export async function buildUserPortalPayload(userId) {
  const userRows = await query(
    `SELECT id, email, role, full_name, phone, college_name, profile_image_url,
            profile_image_asset_id, selected_track, team_id, is_leader, socials_json,
            college_handles_acknowledged, whatsapp_channel_joined, terms_version_accepted,
            onboarding_step, email_verified_at
     FROM users
     WHERE id = ?
     LIMIT 1`,
    [userId]
  );

  if (!userRows.length) return null;
  const u = userRows[0];

  let socials = {};
  if (u.socials_json) {
    socials = typeof u.socials_json === 'string' ? JSON.parse(u.socials_json) : u.socials_json;
  }

  const userProfile = {
    id: u.id,
    email: u.email,
    role: u.role,
    fullName: u.full_name,
    phone: u.phone,
    collegeName: u.college_name,
    college: u.college_name,
    profileImageUrl: u.profile_image_url,
    profilePhotoUrl: u.profile_image_url,
    profileImageAssetId: u.profile_image_asset_id,
    selectedTrack: u.selected_track,
    track: u.selected_track,
    teamId: u.team_id,
    isLeader: Boolean(u.is_leader),
    socials,
    collegeHandlesAcknowledged: Boolean(u.college_handles_acknowledged),
    whatsappChannelJoined: Boolean(u.whatsapp_channel_joined),
    termsVersionAccepted: u.terms_version_accepted,
    onboardingStep: u.onboarding_step,
    onboardingCompleted: u.onboarding_step === 'DASHBOARD',
  };

  if (!u.team_id) {
    return {
      user: userProfile,
      team: null,
      stageStatus: 'ONBOARDING',
      paymentStatus: 'UNPAID',
      fixedAmountInr: null,
      pptSubmission: null,
    };
  }

  const teamRows = await query(
    `SELECT id, team_code, team_name, track, leader_user_id, is_roster_locked,
            assigned_qr_id, payment_status, stage_status, team_size_snapshot,
            amount_expected_inr, utr_number, payer_account_holder_name,
            payment_proof_url, payment_submitted_at, rejection_reason
     FROM teams
     WHERE id = ?
     LIMIT 1`,
    [u.team_id]
  );

  if (!teamRows.length) {
    return {
      user: userProfile,
      team: null,
      stageStatus: 'ONBOARDING',
      paymentStatus: 'UNPAID',
      fixedAmountInr: null,
      pptSubmission: null,
    };
  }

  const t = teamRows[0];
  const memberRows = await query(
    `SELECT id, full_name, email, college_name, profile_image_url, is_leader
     FROM users
     WHERE team_id = ?
     ORDER BY is_leader DESC, id ASC`,
    [t.id]
  );

  const members = memberRows.map((m) => ({
    id: m.id,
    fullName: m.full_name,
    email: m.email,
    collegeName: m.college_name,
    college: m.college_name,
    profileImageUrl: m.profile_image_url,
    profilePhotoUrl: m.profile_image_url,
    isLeader: Boolean(m.is_leader),
  }));

  const pptRows = await query(
    `SELECT id, file_url, file_asset_id, original_filename, mime_type,
            file_size_bytes, declared_page_count, submitted_by, submitted_at, updated_at
     FROM ppt_submissions
     WHERE team_id = ?
     LIMIT 1`,
    [t.id]
  );

  const pptSubmission = pptRows.length
    ? {
        id: pptRows[0].id,
        fileUrl: pptRows[0].file_url,
        fileAssetId: pptRows[0].file_asset_id,
        originalFilename: pptRows[0].original_filename,
        fileName: pptRows[0].original_filename,
        mimeType: pptRows[0].mime_type,
        fileSizeBytes: pptRows[0].file_size_bytes,
        declaredPageCount: pptRows[0].declared_page_count,
        submittedBy: pptRows[0].submitted_by,
        submittedAt: pptRows[0].submitted_at,
        updatedAt: pptRows[0].updated_at,
      }
    : null;

  const paySettings = await getPaymentSettings();
  const memberCount = members.length || 1;
  const feePerPerson =
    t.track === 'HARDWARE'
      ? paySettings.hardwareFeePerPersonInr
      : paySettings.softwareFeePerPersonInr;

  const matchedQr = await findActiveQrForTeam(null, t.track, memberCount);
  const fixedAmountInr =
    t.amount_expected_inr ?? matchedQr?.fixed_amount_inr ?? feePerPerson * memberCount;

  // Map DB stage_status to frontend stepper compatibility as well
  const frontendStage =
    t.stage_status === 'SECOND_ROUND_NOT_SELECTED' ? 'NOT_SELECTED' : t.stage_status;

  const teamPayload = {
    id: t.id,
    code: t.team_code,
    teamCode: t.team_code,
    name: t.team_name,
    teamName: t.team_name,
    track: t.track,
    leaderId: t.leader_user_id,
    isLeader: Number(t.leader_user_id) === Number(u.id),
    isSolo: memberCount === 1,
    memberCount,
    isRosterLocked: Boolean(t.is_roster_locked),
    paymentStatus: t.payment_status,
    stageStatus: t.stage_status,
    stage: frontendStage,
    feePerPerson,
    fixedAmountInr,
    amountExpectedInr: fixedAmountInr,
    utrNumber: t.utr_number,
    rejectionReason: t.rejection_reason,
    paymentSubmittedAt: t.payment_submitted_at,
    pptSubmitted: Boolean(pptSubmission),
    pptSubmission,
    members,
  };

  return {
    user: userProfile,
    team: teamPayload,
    stageStatus: t.stage_status,
    paymentStatus: t.payment_status,
    fixedAmountInr,
    pptSubmission,
  };
}
