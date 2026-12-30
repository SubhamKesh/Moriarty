import crypto from 'node:crypto';
import { query } from '../../core/db.js';
import { getOrSetCache } from '../../core/cache.js';

const SETTINGS_CACHE_TTL_MS = 60_000;
const LEADERBOARD_CACHE_TTL_MS = 60_000;

// Excludes confusing characters 0/O/1/I per Phase 3 specification
const TEAM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TEAM_CODE_LENGTH = 8;

export const VALID_TRACKS = new Set(['HARDWARE', 'SOFTWARE']);
export const DEFAULT_PRE_PAYMENT_POPUP_TEXT =
  'All offline round fees are strictly non-refundable. Only the team leader pays for the entire team.';
export const DEFAULT_OFFLINE_PAYMENT_ELIGIBILITY_TITLE =
  'Complete Payment to Confirm Offline Round Eligibility';
export const DEFAULT_OFFLINE_PAYMENT_ELIGIBILITY_TEXT =
  'Congratulations on qualifying for the Grand Offline Round at GCETTB! To confirm your team\'s seat and be eligible for the offline finale, your team leader must complete the registration fee payment and submit payment proof below.';
export const DEFAULT_PAYMENT_PENDING_TITLE =
  'Payment Proof Received — Verification Pending';
export const DEFAULT_PAYMENT_PENDING_TEXT =
  'Thank you for submitting your offline round payment proof. Our organising team is manually verifying your transaction. Please do not pay again—you will receive a confirmation email once verified and your Offline Round seat is confirmed.';

export function parsePaymentJsonObject(raw) {
  if (!raw) return {};
  if (typeof raw === 'object' && !Array.isArray(raw)) return { ...raw };
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}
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
  if (!conn) {
    return getOrSetCache('settings:site_limits', SETTINGS_CACHE_TTL_MS, () => loadSiteLimits(null));
  }
  return loadSiteLimits(conn);
}

async function loadSiteLimits(conn = null) {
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
  if (!conn) {
    return getOrSetCache('settings:payment', SETTINGS_CACHE_TTL_MS, () => loadPaymentSettings(null));
  }
  return loadPaymentSettings(conn);
}

async function loadPaymentSettings(conn = null) {
  const sql = `
    SELECT is_payment_required, hardware_fee_per_person_inr, software_fee_per_person_inr,
           upi_id, payee_name,
           confirmation_eta_text, instructions_text, refund_policy_note, extra_config_json
    FROM payment_settings
    WHERE id = 1
    LIMIT 1
  `;
  const rows = conn ? (await conn.execute(sql))[0] : await query(sql);
  if (rows.length > 0) {
    const extraConfig = parsePaymentJsonObject(rows[0].extra_config_json);
    const pickExtra = (key, fallback) =>
      typeof extraConfig[key] === 'string' && extraConfig[key].trim()
        ? extraConfig[key].trim()
        : fallback;
    return {
      isPaymentRequired: Boolean(rows[0].is_payment_required),
      hardwareFeePerPersonInr: Number(rows[0].hardware_fee_per_person_inr),
      softwareFeePerPersonInr: Number(rows[0].software_fee_per_person_inr),
      upiId: rows[0].upi_id || null,
      payeeName: rows[0].payee_name || 'Moriarty Hackathon',
      confirmationEtaText: rows[0].confirmation_eta_text,
      instructionsText: rows[0].instructions_text,
      refundPolicyNote: rows[0].refund_policy_note || null,
      prePaymentPopupText: pickExtra('prePaymentPopupText', DEFAULT_PRE_PAYMENT_POPUP_TEXT),
      offlinePaymentEligibilityTitle: pickExtra(
        'offlinePaymentEligibilityTitle',
        DEFAULT_OFFLINE_PAYMENT_ELIGIBILITY_TITLE
      ),
      offlinePaymentEligibilityText: pickExtra(
        'offlinePaymentEligibilityText',
        DEFAULT_OFFLINE_PAYMENT_ELIGIBILITY_TEXT
      ),
      paymentPendingTitle: pickExtra('paymentPendingTitle', DEFAULT_PAYMENT_PENDING_TITLE),
      paymentPendingText: pickExtra('paymentPendingText', DEFAULT_PAYMENT_PENDING_TEXT),
      extraConfig,
    };
  }
  return {
    isPaymentRequired: true,
    hardwareFeePerPersonInr: 99,
    softwareFeePerPersonInr: 49,
    upiId: null,
    payeeName: 'Moriarty Hackathon',
    confirmationEtaText:
      'Confirmation expected within ~1 week. An email will be sent once verified.',
    instructionsText:
      'Scan the UPI QR code matching your track and team size, then upload your payment proof.',
    refundPolicyNote: null,
    prePaymentPopupText: DEFAULT_PRE_PAYMENT_POPUP_TEXT,
    offlinePaymentEligibilityTitle: DEFAULT_OFFLINE_PAYMENT_ELIGIBILITY_TITLE,
    offlinePaymentEligibilityText: DEFAULT_OFFLINE_PAYMENT_ELIGIBILITY_TEXT,
    paymentPendingTitle: DEFAULT_PAYMENT_PENDING_TITLE,
    paymentPendingText: DEFAULT_PAYMENT_PENDING_TEXT,
    extraConfig: {},
  };
}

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

  const roundSettings = await getRoundProgressionSettings();
  let myFinalRank = null;
  let myFinalScore = null;
  if (roundSettings.finalResultsPublished) {
    try {
      const flRows = await query(
        'SELECT final_rank, final_score FROM final_leaderboard WHERE team_id = ? LIMIT 1',
        [t.id]
      );
      if (flRows.length) {
        myFinalRank = Number(flRows[0].final_rank);
        myFinalScore = Number(flRows[0].final_score);
      }
    } catch {
      // ignore if table not yet migrated
    }
  }

  const frontendStage = t.stage_status;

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
    finalResultsPublished: roundSettings.finalResultsPublished,
    myFinalRank,
    myFinalScore,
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

/**
 * Fetch round_progression_settings singleton (Steps 4, 5, 6 editable content & messages).
 * Falls back cleanly to defaults if migration 010 has not been applied yet.
 */
export async function getRoundProgressionSettings(conn = null) {
  if (!conn) {
    return getOrSetCache('settings:round_progression', SETTINGS_CACHE_TTL_MS, () => loadRoundProgressionSettings(null));
  }
  return loadRoundProgressionSettings(conn);
}

async function loadRoundProgressionSettings(conn = null) {
  const defaults = {
    round2SelectedMessage:
      'Congratulations, Detectives! You have cleared Round 1 and are selected for Round 2 (Online Evaluation). Join your track evaluation session using the link below and review the demo briefing.',
    round2EvalLinkLabel: 'Join Online Evaluation',
    round2HardwareEvalLinkUrl: null,
    round2SoftwareEvalLinkUrl: null,
    round2DemoVideoTitle: 'Round 2 Evaluation Demo & Briefing',
    round2DemoVideoUrl: null,
    round2NotSelectedMessage:
      'Thank you for competing in Round 1 of MORIARTY 2027. Your team was not shortlisted for Round 2 this time. Better luck next time!',
    offlineSelectedMessage:
      'You have officially qualified for the Offline Round at GCETTB! Pack your gear, plan your route using the directions below, and get ready for the Grand Finale.',
    offlineNotSelectedMessage:
      'Thank you for participating in Round 2 Online Evaluation. Your team was not selected for the Offline Round this season. Better luck next time!',
    finalResultsPublished: false,
    finalRank1CongratsTitle: '1st Place Champion — MORIARTY 2027!',
    finalRank1CongratsMessage:
      'Unbelievable detective work! Your team solved the grand case and claimed 1st Place in your track at MORIARTY 2027.',
    finalRank2CongratsTitle: '2nd Place Runner-Up — MORIARTY 2027!',
    finalRank2CongratsMessage:
      'Brilliant execution! Your team secured 2nd Place on the podium in your track at MORIARTY 2027.',
    finalRank3CongratsTitle: '3rd Place Podium Finisher — MORIARTY 2027!',
    finalRank3CongratsMessage:
      'Outstanding effort! Your team earned 3rd Place on the podium in your track at MORIARTY 2027.',
    finalNotSelectedMessage:
      'Thank you for competing in MORIARTY 2027! Check your track leaderboard below—and better luck next time!',
    version: 1,
    updatedAt: null,
  };

  try {
    const sql = 'SELECT * FROM round_progression_settings WHERE id = 1 LIMIT 1';
    const rows = conn ? (await conn.execute(sql))[0] : await query(sql);
    if (!rows.length) return defaults;
    const r = rows[0];
    return {
      round2SelectedMessage: r.round2_selected_message,
      round2EvalLinkLabel: r.round2_eval_link_label || defaults.round2EvalLinkLabel,
      round2HardwareEvalLinkUrl: r.round2_hardware_eval_link_url || null,
      round2SoftwareEvalLinkUrl: r.round2_software_eval_link_url || null,
      round2DemoVideoTitle: r.round2_demo_video_title || defaults.round2DemoVideoTitle,
      round2DemoVideoUrl: r.round2_demo_video_url || null,
      round2NotSelectedMessage: r.round2_not_selected_message,
      offlineSelectedMessage: r.offline_selected_message,
      offlineNotSelectedMessage: r.offline_not_selected_message,
      finalResultsPublished: Boolean(r.final_results_published),
      finalRank1CongratsTitle: r.final_rank1_congrats_title || defaults.finalRank1CongratsTitle,
      finalRank1CongratsMessage: r.final_rank1_congrats_message || defaults.finalRank1CongratsMessage,
      finalRank2CongratsTitle: r.final_rank2_congrats_title || defaults.finalRank2CongratsTitle,
      finalRank2CongratsMessage: r.final_rank2_congrats_message || defaults.finalRank2CongratsMessage,
      finalRank3CongratsTitle: r.final_rank3_congrats_title || defaults.finalRank3CongratsTitle,
      finalRank3CongratsMessage: r.final_rank3_congrats_message || defaults.finalRank3CongratsMessage,
      finalNotSelectedMessage: r.final_not_selected_message,
      version: Number(r.version || 1),
      updatedAt: r.updated_at || null,
    };
  } catch {
    return defaults;
  }
}

/**
 * Build the Step 4, Step 5, and Step 6 payload for the authenticated participant's team.
 * - Scopes Round 2 evaluation link strictly to the team's own track (HARDWARE vs SOFTWARE) and only if Round 1 was cleared.
 * - Scopes Step 6 Top 20 leaderboard strictly to the team's own track.
 */
export async function getUserRoundStagePayload(userId) {
  const [settings, paySettings] = await Promise.all([
    getRoundProgressionSettings(),
    getPaymentSettings(),
  ]);
  const userRows = await query('SELECT team_id FROM users WHERE id = ? LIMIT 1', [userId]);
  const teamId = userRows[0]?.team_id || null;

  let team = null;
  if (teamId) {
    const tRows = await query(
      `SELECT t.id, t.team_code, t.team_name, t.track, t.stage_status,
              t.leader_user_id, t.is_roster_locked, t.payment_status,
              t.amount_expected_inr, t.utr_number, t.payment_submitted_at,
              t.rejection_reason, t.extra_payment_fields_json,
              (SELECT COUNT(*) FROM users m WHERE m.team_id = t.id) AS member_count
       FROM teams t
       WHERE t.id = ?
       LIMIT 1`,
      [teamId]
    );
    if (tRows.length) {
      const r = tRows[0];
      const memberCount = Number(r.member_count || 1);
      const feePerPerson =
        r.track === 'HARDWARE'
          ? paySettings.hardwareFeePerPersonInr
          : paySettings.softwareFeePerPersonInr;
      const extraPay = parsePaymentJsonObject(r.extra_payment_fields_json);
      const creditAmountInr = Math.max(0, Math.floor(Number(extraPay.paymentCreditInr) || 0));
      const baseTotalAmount = feePerPerson * memberCount;
      const fixedAmountInr =
        r.amount_expected_inr ?? Math.max(0, baseTotalAmount - creditAmountInr);
      team = {
        id: r.id,
        code: r.team_code,
        name: r.team_name,
        track: r.track,
        stageStatus: r.stage_status,
        isLeader: Number(r.leader_user_id) === Number(userId),
        isRosterLocked: Boolean(r.is_roster_locked),
        paymentStatus: r.payment_status || 'UNPAID',
        memberCount,
        feePerPerson,
        creditAmountInr,
        fixedAmountInr,
        utrNumber: r.utr_number || null,
        paymentSubmittedAt: r.payment_submitted_at || null,
        rejectionReason: r.rejection_reason || null,
      };
    }
  }

  const stage = team?.stageStatus || 'ONBOARDING';
  const clearedRound1 =
    stage === 'SECOND_ROUND_SELECTED' ||
    stage === 'OFFLINE_ROUND_SELECTED' ||
    stage === 'OFFLINE_ROUND_NOT_SELECTED';
  const clearedRound2 = stage === 'OFFLINE_ROUND_SELECTED';

  const trackEvalLinkUrl =
    team?.track === 'HARDWARE'
      ? settings.round2HardwareEvalLinkUrl
      : team?.track === 'SOFTWARE'
        ? settings.round2SoftwareEvalLinkUrl
        : null;

  let top20 = [];
  let myEntry = null;

  if (settings.finalResultsPublished && team?.track) {
    try {
      const lbRows = await getOrSetCache(
        `leaderboard:top20:${team.track}`,
        LEADERBOARD_CACHE_TTL_MS,
        () =>
          query(
            `SELECT fl.team_id, fl.track, fl.final_rank, fl.final_score, fl.remarks,
                    t.team_code, t.team_name
             FROM final_leaderboard fl
             INNER JOIN teams t ON t.id = fl.team_id
             WHERE fl.track = ?
             ORDER BY fl.final_rank ASC, fl.final_score DESC, t.id ASC
             LIMIT 20`,
            [team.track]
          )
      );
      top20 = lbRows.map((r) => ({
        teamId: r.team_id,
        teamCode: r.team_code,
        teamName: r.team_name,
        track: r.track,
        rank: Number(r.final_rank),
        score: Number(r.final_score),
        remarks: r.remarks || null,
        isMyTeam: Number(r.team_id) === Number(team.id),
      }));

      const myRows = await query(
        `SELECT fl.final_rank, fl.final_score, fl.remarks
         FROM final_leaderboard fl
         WHERE fl.team_id = ? AND fl.track = ?
         LIMIT 1`,
        [team.id, team.track]
      );
      if (myRows.length) {
        myEntry = {
          teamId: team.id,
          teamCode: team.code,
          teamName: team.name,
          track: team.track,
          rank: Number(myRows[0].final_rank),
          score: Number(myRows[0].final_score),
          remarks: myRows[0].remarks || null,
        };
      }
    } catch {
      // Table not migrated yet
    }
  }

  let podiumTitle = null;
  let podiumMessage = null;
  if (myEntry?.rank === 1) {
    podiumTitle = settings.finalRank1CongratsTitle;
    podiumMessage = settings.finalRank1CongratsMessage;
  } else if (myEntry?.rank === 2) {
    podiumTitle = settings.finalRank2CongratsTitle;
    podiumMessage = settings.finalRank2CongratsMessage;
  } else if (myEntry?.rank === 3) {
    podiumTitle = settings.finalRank3CongratsTitle;
    podiumMessage = settings.finalRank3CongratsMessage;
  }

  return {
    team,
    stageStatus: stage,
    step4: {
      status: clearedRound1
        ? 'SELECTED'
        : stage === 'SECOND_ROUND_NOT_SELECTED'
          ? 'NOT_SELECTED'
          : 'PENDING',
      track: team?.track || null,
      selectedMessage: clearedRound1 ? settings.round2SelectedMessage : null,
      evalLinkLabel: clearedRound1 ? settings.round2EvalLinkLabel : null,
      evalLinkUrl: clearedRound1 ? trackEvalLinkUrl : null,
      demoVideoTitle: clearedRound1 ? settings.round2DemoVideoTitle : null,
      demoVideoUrl: clearedRound1 ? settings.round2DemoVideoUrl : null,
      notSelectedMessage: settings.round2NotSelectedMessage,
    },
    step5: {
      status: clearedRound2
        ? 'SELECTED'
        : stage === 'OFFLINE_ROUND_NOT_SELECTED' || stage === 'SECOND_ROUND_NOT_SELECTED'
          ? 'NOT_SELECTED'
          : 'PENDING',
      paymentStatus: team?.paymentStatus || 'UNPAID',
      isLeader: Boolean(team?.isLeader),
      memberCount: team?.memberCount || 1,
      feePerPerson: team?.feePerPerson ?? null,
      fixedAmountInr: team?.fixedAmountInr ?? null,
      utrNumber: team?.utrNumber || null,
      paymentSubmittedAt: team?.paymentSubmittedAt || null,
      rejectionReason: team?.rejectionReason || null,
      confirmationEtaText: paySettings.confirmationEtaText,
      offlinePaymentEligibilityTitle: paySettings.offlinePaymentEligibilityTitle,
      offlinePaymentEligibilityText: paySettings.offlinePaymentEligibilityText,
      paymentPendingTitle: paySettings.paymentPendingTitle,
      paymentPendingText: paySettings.paymentPendingText,
      selectedMessage: clearedRound2 ? settings.offlineSelectedMessage : null,
      notSelectedMessage: settings.offlineNotSelectedMessage,
    },
    step6: {
      published: settings.finalResultsPublished,
      track: team?.track || null,
      isTopThree: Boolean(myEntry && myEntry.rank >= 1 && myEntry.rank <= 3),
      myEntry,
      top20,
      podiumTitle,
      podiumMessage,
      notSelectedMessage: settings.finalNotSelectedMessage,
    },
  };
}
