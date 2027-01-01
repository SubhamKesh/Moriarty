import crypto from 'node:crypto';
import { query, withTransaction } from '../../core/db.js';
import { AppError } from '../../core/http.js';
import { writeAuditLog } from '../../core/auditService.js';

export const DEFAULT_GUIDE_QUESTIONS = [
  {
    id: 'q1',
    question: 'What Are Benefit Points?',
    answer:
      'Benefit Points are your official referral score in Moriarty 2K27. They determine your standing on the Referral Leaderboard and unlock special event perks.',
  },
  {
    id: 'q2',
    question: 'How Do Benefit Points Increase?',
    answer:
      'Each verified referral fills 1 slot on your 5-step Benefit Bar. Once the bar hits 5/5, it resets to 0 and adds +1 Benefit Point — with no upper cap.',
  },
  {
    id: 'q3',
    question: 'What Happens When You Refer Friends?',
    answer:
      'Friends who sign up through your referral URL appear immediately under Invited Friends with their live registration stage. Eligible referrals are credited after verification.',
  },
];

export const DEFAULT_REFERRAL_SETTINGS = {
  isEnabled: true,
  isLeaderboardFrozen: false,
  referralsPerBenefitPoint: 5,
  requireReferrerPaid: true,
  blockSameTeam: true,
  flagSamePayer: true,
  blockDuplicatePhone: true,
  blockEmailAliasFarming: true,
  leaderboardLimit: 10,
  dashboardSubtitle:
    'Every 5 successful referrals resets the Benefit Bar to 0 and awards +1 Benefit Point on the leaderboard.',
  shareMessageTemplate:
    "Join me at Moriarty 2K27 Hackathon! Register using my referral link and let's build something unforgettable: {referralUrl}",
  benefitBarInfoText:
    'The Benefit Bar keeps increasing with each successful referral. On touching 5, the bar resets to 0 and your Benefit Points increase by +1 point.',
  whatIsBenefitPointsText: DEFAULT_GUIDE_QUESTIONS[0].answer,
  howPointsIncreaseText: DEFAULT_GUIDE_QUESTIONS[1].answer,
  whatHappensReferralText: DEFAULT_GUIDE_QUESTIONS[2].answer,
  guideQuestions: DEFAULT_GUIDE_QUESTIONS,
  top1RewardText:
    'Grand Ambassador Swag Kit, Certificate of Excellence & Stage Spotlight',
  top2RewardText: 'Exclusive Moriarty Merch Pack & Runner-Up Certificate',
  top3RewardText: "Collector's Goodie Box & Merit Certificate",
  basicRulesText:
    'Only genuine, eligible referrals count toward Benefit Points. Organisers review all entries before final rewards.',
};

function normalizeGuideQuestions(raw, legacyRow = null) {
  let parsed = raw;
  if (typeof raw === 'string' && raw.trim()) {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  if (Array.isArray(parsed)) {
    const cleaned = parsed
      .slice(0, 12)
      .map((item, idx) => ({
        id:
          typeof item?.id === 'string' && item.id.trim()
            ? item.id.trim().slice(0, 40)
            : `q${idx + 1}`,
        question: String(item?.question || '').trim().slice(0, 200),
        answer: String(item?.answer || '').trim().slice(0, 1000),
      }))
      .filter((item) => item.question || item.answer);
    if (cleaned.length > 0) return cleaned;
  }
  if (legacyRow) {
    return [
      {
        id: 'q1',
        question: DEFAULT_GUIDE_QUESTIONS[0].question,
        answer: legacyRow.what_is_benefit_points_text || DEFAULT_GUIDE_QUESTIONS[0].answer,
      },
      {
        id: 'q2',
        question: DEFAULT_GUIDE_QUESTIONS[1].question,
        answer: legacyRow.how_points_increase_text || DEFAULT_GUIDE_QUESTIONS[1].answer,
      },
      {
        id: 'q3',
        question: DEFAULT_GUIDE_QUESTIONS[2].question,
        answer: legacyRow.what_happens_referral_text || DEFAULT_GUIDE_QUESTIONS[2].answer,
      },
    ];
  }
  return DEFAULT_GUIDE_QUESTIONS.map((item) => ({ ...item }));
}

/**
 * Canonicalize an email address to catch Gmail dot / +alias farming.
 * e.g. "j.o.h.n+1@googlemail.com" -> "john@gmail.com"
 */
export function canonicalizeEmail(rawEmail) {
  const cleaned = String(rawEmail || '').trim().toLowerCase();
  const atIdx = cleaned.lastIndexOf('@');
  if (atIdx <= 0) return cleaned;
  let local = cleaned.slice(0, atIdx);
  let domain = cleaned.slice(atIdx + 1);
  if (domain === 'googlemail.com') domain = 'gmail.com';
  const plusIdx = local.indexOf('+');
  if (plusIdx !== -1) local = local.slice(0, plusIdx);
  if (domain === 'gmail.com') {
    local = local.replace(/\./g, '');
  }
  return `${local}@${domain}`;
}

export function normalizePhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return digits;
}

export function generateReferralCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `MOR-${suffix}`;
}

function formatSettingsRow(row) {
  if (!row) return { ...DEFAULT_REFERRAL_SETTINGS };
  return {
    isEnabled: Boolean(row.is_enabled),
    isLeaderboardFrozen: Boolean(row.is_leaderboard_frozen),
    referralsPerBenefitPoint: Math.max(1, Number(row.referrals_per_benefit_point || 5)),
    requireReferrerPaid: Boolean(row.require_referrer_paid),
    blockSameTeam: Boolean(row.block_same_team),
    flagSamePayer: Boolean(row.flag_same_payer),
    blockDuplicatePhone: Boolean(row.block_duplicate_phone),
    blockEmailAliasFarming: Boolean(row.block_email_alias_farming),
    leaderboardLimit: Math.max(3, Math.min(50, Number(row.leaderboard_limit || 10))),
    dashboardSubtitle: row.dashboard_subtitle || DEFAULT_REFERRAL_SETTINGS.dashboardSubtitle,
    shareMessageTemplate:
      row.share_message_template || DEFAULT_REFERRAL_SETTINGS.shareMessageTemplate,
    benefitBarInfoText: row.benefit_bar_info_text || DEFAULT_REFERRAL_SETTINGS.benefitBarInfoText,
    whatIsBenefitPointsText:
      row.what_is_benefit_points_text || DEFAULT_REFERRAL_SETTINGS.whatIsBenefitPointsText,
    howPointsIncreaseText:
      row.how_points_increase_text || DEFAULT_REFERRAL_SETTINGS.howPointsIncreaseText,
    whatHappensReferralText:
      row.what_happens_referral_text || DEFAULT_REFERRAL_SETTINGS.whatHappensReferralText,
    guideQuestions: normalizeGuideQuestions(row.guide_questions_json, row),
    top1RewardText: row.top1_reward_text || DEFAULT_REFERRAL_SETTINGS.top1RewardText,
    top2RewardText: row.top2_reward_text || DEFAULT_REFERRAL_SETTINGS.top2RewardText,
    top3RewardText: row.top3_reward_text || DEFAULT_REFERRAL_SETTINGS.top3RewardText,
    basicRulesText: row.basic_rules_text || DEFAULT_REFERRAL_SETTINGS.basicRulesText,
    updatedAt: row.updated_at || null,
  };
}

export async function getReferralSettings(conn = null) {
  try {
    const rows = conn
      ? (await conn.execute('SELECT * FROM referral_settings WHERE id = 1 LIMIT 1'))[0]
      : await query('SELECT * FROM referral_settings WHERE id = 1 LIMIT 1');
    return formatSettingsRow(rows[0] || null);
  } catch {
    return { ...DEFAULT_REFERRAL_SETTINGS };
  }
}

export async function updateReferralSettings(patch, actorUserId, req = null) {
  const current = await getReferralSettings();
  const next = {
    isEnabled: patch.isEnabled !== undefined ? Boolean(patch.isEnabled) : current.isEnabled,
    isLeaderboardFrozen:
      patch.isLeaderboardFrozen !== undefined
        ? Boolean(patch.isLeaderboardFrozen)
        : current.isLeaderboardFrozen,
    referralsPerBenefitPoint:
      patch.referralsPerBenefitPoint !== undefined
        ? Math.max(1, Math.min(50, Math.round(Number(patch.referralsPerBenefitPoint) || 5)))
        : current.referralsPerBenefitPoint,
    requireReferrerPaid:
      patch.requireReferrerPaid !== undefined
        ? Boolean(patch.requireReferrerPaid)
        : current.requireReferrerPaid,
    blockSameTeam:
      patch.blockSameTeam !== undefined ? Boolean(patch.blockSameTeam) : current.blockSameTeam,
    flagSamePayer:
      patch.flagSamePayer !== undefined ? Boolean(patch.flagSamePayer) : current.flagSamePayer,
    blockDuplicatePhone:
      patch.blockDuplicatePhone !== undefined
        ? Boolean(patch.blockDuplicatePhone)
        : current.blockDuplicatePhone,
    blockEmailAliasFarming:
      patch.blockEmailAliasFarming !== undefined
        ? Boolean(patch.blockEmailAliasFarming)
        : current.blockEmailAliasFarming,
    leaderboardLimit:
      patch.leaderboardLimit !== undefined
        ? Math.max(3, Math.min(50, Math.round(Number(patch.leaderboardLimit) || 10)))
        : current.leaderboardLimit,
    dashboardSubtitle:
      typeof patch.dashboardSubtitle === 'string' && patch.dashboardSubtitle.trim()
        ? patch.dashboardSubtitle.trim().slice(0, 300)
        : current.dashboardSubtitle,
    shareMessageTemplate:
      typeof patch.shareMessageTemplate === 'string' && patch.shareMessageTemplate.trim()
        ? patch.shareMessageTemplate.trim().slice(0, 500)
        : current.shareMessageTemplate,
    benefitBarInfoText:
      typeof patch.benefitBarInfoText === 'string' && patch.benefitBarInfoText.trim()
        ? patch.benefitBarInfoText.trim().slice(0, 500)
        : current.benefitBarInfoText,
    whatIsBenefitPointsText:
      typeof patch.whatIsBenefitPointsText === 'string' && patch.whatIsBenefitPointsText.trim()
        ? patch.whatIsBenefitPointsText.trim()
        : current.whatIsBenefitPointsText,
    howPointsIncreaseText:
      typeof patch.howPointsIncreaseText === 'string' && patch.howPointsIncreaseText.trim()
        ? patch.howPointsIncreaseText.trim()
        : current.howPointsIncreaseText,
    guideQuestions: Array.isArray(patch.guideQuestions)
      ? normalizeGuideQuestions(patch.guideQuestions)
      : current.guideQuestions,
    whatHappensReferralText:
      typeof patch.whatHappensReferralText === 'string' && patch.whatHappensReferralText.trim()
        ? patch.whatHappensReferralText.trim()
        : current.whatHappensReferralText,
    top1RewardText:
      typeof patch.top1RewardText === 'string' && patch.top1RewardText.trim()
        ? patch.top1RewardText.trim().slice(0, 255)
        : current.top1RewardText,
    top2RewardText:
      typeof patch.top2RewardText === 'string' && patch.top2RewardText.trim()
        ? patch.top2RewardText.trim().slice(0, 255)
        : current.top2RewardText,
    top3RewardText:
      typeof patch.top3RewardText === 'string' && patch.top3RewardText.trim()
        ? patch.top3RewardText.trim().slice(0, 255)
        : current.top3RewardText,
    basicRulesText:
      typeof patch.basicRulesText === 'string' && patch.basicRulesText.trim()
        ? patch.basicRulesText.trim()
        : current.basicRulesText,
  };

  await withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE referral_settings
       SET is_enabled = ?,
           is_leaderboard_frozen = ?,
           referrals_per_benefit_point = ?,
           require_referrer_paid = ?,
           block_same_team = ?,
           flag_same_payer = ?,
           block_duplicate_phone = ?,
           block_email_alias_farming = ?,
           leaderboard_limit = ?,
           dashboard_subtitle = ?,
           share_message_template = ?,
           benefit_bar_info_text = ?,
           what_is_benefit_points_text = ?,
           how_points_increase_text = ?,
           what_happens_referral_text = ?,
           guide_questions_json = ?,
           top1_reward_text = ?,
           top2_reward_text = ?,
           top3_reward_text = ?,
           basic_rules_text = ?,
           updated_by = ?
       WHERE id = 1`,
      [
        next.isEnabled ? 1 : 0,
        next.isLeaderboardFrozen ? 1 : 0,
        next.referralsPerBenefitPoint,
        next.requireReferrerPaid ? 1 : 0,
        next.blockSameTeam ? 1 : 0,
        next.flagSamePayer ? 1 : 0,
        next.blockDuplicatePhone ? 1 : 0,
        next.blockEmailAliasFarming ? 1 : 0,
        next.leaderboardLimit,
        next.dashboardSubtitle,
        next.shareMessageTemplate,
        next.benefitBarInfoText,
        next.guideQuestions[0]?.answer || next.whatIsBenefitPointsText,
        next.guideQuestions[1]?.answer || next.howPointsIncreaseText,
        next.guideQuestions[2]?.answer || next.whatHappensReferralText,
        JSON.stringify(next.guideQuestions),
        next.top1RewardText,
        next.top2RewardText,
        next.top3RewardText,
        next.basicRulesText,
        actorUserId,
      ]
    );

    if (req) {
      await writeAuditLog(conn, {
        actorUserId,
        actorRole: req.user?.role || 'SUPER_ADMIN',
        sectionKey: 'referral_dashboard',
        action: 'UPDATE_REFERRAL_SETTINGS',
        entityType: 'referral_settings',
        entityId: '1',
        beforeSnapshot: current,
        afterSnapshot: next,
        req,
      });
    }
  });

  return getReferralSettings();
}

export async function ensureUserReferralCode(conn, userId) {
  const [rows] = await conn.execute('SELECT referral_code FROM users WHERE id = ? LIMIT 1', [
    userId,
  ]);
  if (rows[0]?.referral_code) return rows[0].referral_code;

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = generateReferralCode();
    try {
      await conn.execute('UPDATE users SET referral_code = ? WHERE id = ? AND referral_code IS NULL', [
        code,
        userId,
      ]);
      const [check] = await conn.execute('SELECT referral_code FROM users WHERE id = ? LIMIT 1', [
        userId,
      ]);
      if (check[0]?.referral_code) return check[0].referral_code;
    } catch (err) {
      if (err?.code !== 'ER_DUP_ENTRY') throw err;
    }
  }
  throw new AppError('INTERNAL_ERROR', 'Could not allocate unique referral code.', 500);
}

/**
 * Bind an immutable referral attribution during initial user signup.
 * Enforces:
 * - Referral system enabled
 * - No self-referral
 * - No circular/mutual referral (A -> B -> A)
 * - No Gmail alias / canonical email duplicate farming
 * - Immutable once set (never overwrites existing attribution)
 */
export async function attachReferralAtSignup(conn, { referredUserId, referredEmail, referralCode }) {
  const rawCode = String(referralCode || '').trim().toUpperCase();
  if (!rawCode) return null;

  const settings = await getReferralSettings(conn);
  if (!settings.isEnabled) return null;

  const canonical = canonicalizeEmail(referredEmail);
  await conn.execute('UPDATE users SET canonical_email = ? WHERE id = ?', [
    canonical,
    referredUserId,
  ]);

  // Immutable: if user already has a referral row, never overwrite
  const [existingRef] = await conn.execute(
    'SELECT id FROM referrals WHERE referred_user_id = ? LIMIT 1',
    [referredUserId]
  );
  if (existingRef.length > 0) return null;

  // Resolve referrer by user.referral_code
  const [referrers] = await conn.execute(
    `SELECT id, email, canonical_email, referred_by_user_id, is_referral_banned
     FROM users
     WHERE referral_code = ? AND role = 'USER' AND is_active = 1
     LIMIT 1`,
    [rawCode]
  );
  if (!referrers.length) return null;

  const referrer = referrers[0];

  // Rule: Block self-referral
  if (Number(referrer.id) === Number(referredUserId)) return null;

  // Rule: Block banned referrers
  if (Number(referrer.is_referral_banned) === 1) return null;

  // Rule: Block circular / mutual referral (A -> B -> A)
  if (Number(referrer.referred_by_user_id) === Number(referredUserId)) return null;

  // Rule: Flag / disqualify canonical Gmail alias duplicate
  let status = 'PENDING';
  let disqualificationReason = null;
  let fraudFlag = null;

  const referrerCanonical = referrer.canonical_email || canonicalizeEmail(referrer.email);
  if (settings.blockEmailAliasFarming) {
    const [aliasDupes] = await conn.execute(
      'SELECT id FROM users WHERE canonical_email = ? AND id <> ? LIMIT 1',
      [canonical, referredUserId]
    );
    if (canonical === referrerCanonical || aliasDupes.length > 0) {
      status = 'DISQUALIFIED';
      disqualificationReason = 'EMAIL_ALIAS_DUPLICATE';
      fraudFlag = 'EMAIL_ALIAS_DUPLICATE';
    }
  }

  await conn.execute(
    'UPDATE users SET referred_by_user_id = ? WHERE id = ? AND referred_by_user_id IS NULL',
    [referrer.id, referredUserId]
  );

  await conn.execute(
    `INSERT INTO referrals (referrer_user_id, referred_user_id, referral_code_used, status, disqualification_reason, fraud_flag)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [referrer.id, referredUserId, rawCode, status, disqualificationReason, fraudFlag]
  );

  return { referrerId: referrer.id, status, fraudFlag };
}

/**
 * Reconcile referral credits inside the payment approval/rejection transaction.
 * Enforces:
 * - Only counts when referred user's team payment reaches APPROVED
 * - Blocks ANY same-team referral (referrer.team_id === referred.team_id, whether leader or member)
 * - Blocks duplicate phone numbers across referred accounts
 * - Flags same paying account / same UTR as referrer's team payment
 * - Idempotent: UNIQUE(referred_user_id) + credited_at guarantees at-most-once credit
 * - Revokes credit cleanly if payment is later REJECTED
 */
export async function reconcileReferralsForTeamLock(conn, { teamId, locked = true }) {
  return reconcileReferralsForTeamPayment(conn, {
    teamId,
    decision: locked ? 'APPROVED' : 'REJECTED',
  });
}

export async function reconcileReferralsForTeamPayment(conn, { teamId, decision }) {
  const settings = await getReferralSettings(conn);

  // Fetch all team members who were referred by someone
  const [members] = await conn.execute(
    `SELECT u.id AS user_id, u.team_id, u.phone, u.canonical_email, u.email,
            r.id AS referral_id, r.referrer_user_id, r.status AS referral_status,
            r.disqualification_reason, r.credited_at,
            refu.team_id AS referrer_team_id, refu.phone AS referrer_phone,
            refu.is_referral_banned AS referrer_banned
     FROM users u
     JOIN referrals r ON r.referred_user_id = u.id
     JOIN users refu ON refu.id = r.referrer_user_id
     WHERE u.team_id = ?
     FOR UPDATE`,
    [teamId]
  );

  if (!members.length) return;

  if (decision === 'REJECTED') {
    for (const m of members) {
      if (m.referral_status === 'CREDITED') {
        await conn.execute(
          `UPDATE referrals
           SET status = 'PENDING', credited_team_id = NULL, credited_at = NULL
           WHERE id = ?`,
          [m.referral_id]
        );
      }
    }
    return;
  }

  if (decision !== 'APPROVED') return;

  // Load this team's payment payer metadata for same-payer fraud detection
  const [teamRows] = await conn.execute(
    'SELECT id, utr_number, payer_account_holder_name FROM teams WHERE id = ? LIMIT 1',
    [teamId]
  );
  const currentTeam = teamRows[0] || {};
  const currentPayer = String(currentTeam.payer_account_holder_name || '').trim().toLowerCase();
  const currentUtr = String(currentTeam.utr_number || '').trim().toUpperCase();

  for (const m of members) {
    // Respect prior permanent disqualifications (never overwrite back to CREDITED)
    const PERMANENT_DQ_REASONS = new Set([
      'ADMIN_DISQUALIFIED',
      'EMAIL_ALIAS_DUPLICATE',
      'GCETTB_FEE_WAIVED',
      'REFERRER_BANNED',
      'SAME_TEAM',
    ]);
    if (
      m.referral_status === 'DISQUALIFIED' &&
      PERMANENT_DQ_REASONS.has(m.disqualification_reason)
    ) {
      continue;
    }

    // Idempotent: already credited once
    if (m.referral_status === 'CREDITED' && m.credited_at) {
      continue;
    }

    // Rule: Referrer banned
    if (Number(m.referrer_banned) === 1) {
      await conn.execute(
        `UPDATE referrals
         SET status = 'DISQUALIFIED', disqualification_reason = 'REFERRER_BANNED'
         WHERE id = ?`,
        [m.referral_id]
      );
      continue;
    }

    // Rule 3 + Generalization: Block ANY same-team referral (leader OR member)
    if (
      settings.blockSameTeam &&
      m.referrer_team_id &&
      Number(m.referrer_team_id) === Number(teamId)
    ) {
      await conn.execute(
        `UPDATE referrals
         SET status = 'DISQUALIFIED', disqualification_reason = 'SAME_TEAM', fraud_flag = 'SAME_TEAM'
         WHERE id = ?`,
        [m.referral_id]
      );
      continue;
    }

    // Rule: Flag duplicate phone numbers for admin review instead of auto-disqualifying
    // (protects genuine siblings or friends sharing a parent's phone while keeping abuse visible)
    let fraudFlag = null;
    const normPhone = normalizePhone(m.phone);
    const normRefPhone = normalizePhone(m.referrer_phone);
    if (settings.blockDuplicatePhone && normPhone.length === 10) {
      if (normPhone === normRefPhone) {
        fraudFlag = 'DUPLICATE_PHONE';
      } else {
        const [phoneDupes] = await conn.execute(
          `SELECT r2.id
           FROM referrals r2
           JOIN users u2 ON u2.id = r2.referred_user_id
           WHERE r2.status = 'CREDITED'
             AND r2.referred_user_id <> ?
             AND RIGHT(REGEXP_REPLACE(COALESCE(u2.phone, ''), '[^0-9]', ''), 10) = ?
           LIMIT 1`,
          [m.user_id, normPhone]
        );
        if (phoneDupes.length > 0) {
          fraudFlag = 'DUPLICATE_PHONE';
        }
      }
    }

    // Rule: Flag if paid by same bank account holder or same UTR as referrer's own team
    if (settings.flagSamePayer && m.referrer_team_id && Number(m.referrer_team_id) !== Number(teamId)) {
      const [refTeams] = await conn.execute(
        'SELECT utr_number, payer_account_holder_name FROM teams WHERE id = ? LIMIT 1',
        [m.referrer_team_id]
      );
      const refTeam = refTeams[0];
      if (refTeam) {
        const refPayer = String(refTeam.payer_account_holder_name || '').trim().toLowerCase();
        const refUtr = String(refTeam.utr_number || '').trim().toUpperCase();
        if (currentUtr && refUtr && currentUtr === refUtr) {
          fraudFlag = 'SAME_UTR';
        } else if (currentPayer && refPayer && currentPayer === refPayer) {
          fraudFlag = 'SAME_PAYER_ACCOUNT';
        }
      }
    }

    // Credit referral (at most once)
    await conn.execute(
      `UPDATE referrals
       SET status = 'CREDITED',
           disqualification_reason = NULL,
           fraud_flag = COALESCE(?, fraud_flag),
           credited_team_id = ?,
           credited_at = UTC_TIMESTAMP()
       WHERE id = ?`,
      [fraudFlag, teamId, m.referral_id]
    );
  }
}

/**
 * Immediately flag/disqualify same-team referrals when a participant joins a team.
 */
export async function reconcileSameTeamReferralsForMember(conn, { userId, teamId }) {
  if (!userId || !teamId) return;
  const settings = await getReferralSettings(conn);
  if (!settings.blockSameTeam) return;

  // Case 1: The joining user was referred by someone already in this team
  await conn.execute(
    `UPDATE referrals r
     JOIN users refu ON refu.id = r.referrer_user_id
     SET r.status = 'DISQUALIFIED',
         r.disqualification_reason = 'SAME_TEAM',
         r.fraud_flag = 'SAME_TEAM',
         r.credited_team_id = NULL,
         r.credited_at = NULL
     WHERE r.referred_user_id = ?
       AND refu.team_id = ?
       AND r.status <> 'DISQUALIFIED'`,
    [userId, teamId]
  );

  // Case 2: The joining user had referred someone already in this team
  await conn.execute(
    `UPDATE referrals r
     JOIN users u ON u.id = r.referred_user_id
     SET r.status = 'DISQUALIFIED',
         r.disqualification_reason = 'SAME_TEAM',
         r.fraud_flag = 'SAME_TEAM',
         r.credited_team_id = NULL,
         r.credited_at = NULL
     WHERE r.referrer_user_id = ?
       AND u.team_id = ?
       AND r.status <> 'DISQUALIFIED'`,
    [userId, teamId]
  );
}

function deriveParticipantState(row) {
  if (!row.team_id) return 'Onboarding';
  const pay = String(row.payment_status || 'UNPAID').toUpperCase();
  const stage = String(row.stage_status || 'ONBOARDING').toUpperCase();
  const locked = Boolean(row.is_roster_locked);
  if (stage === 'OFFLINE_ROUND_SELECTED') {
    if (pay === 'APPROVED') return 'Offline Confirmed';
    if (pay === 'PENDING_VERIFICATION') return 'Offline Payment Pending';
    return 'Offline Payment Due';
  }
  if (stage === 'SECOND_ROUND_SELECTED') return 'Round 2 Selected';
  if (stage === 'FIRST_ROUND') return 'PPT Submitted';
  if (locked || stage === 'REGISTERED') return 'Team Locked';
  return 'Onboarding';
}

function formatTrackLabel(track) {
  if (String(track || '').toUpperCase() === 'HARDWARE') return 'Hardware Track';
  if (String(track || '').toUpperCase() === 'SOFTWARE') return 'Software Track';
  return 'Unselected Track';
}

/**
 * Build the live Referral Dashboard payload for an authenticated USER.
 */
export async function buildUserReferralDashboard(userId) {
  const settings = await getReferralSettings();

  const referralCode = await withTransaction(async (conn) => ensureUserReferralCode(conn, userId));

  // Fetch invited friends
  const invitedRows = await query(
    `SELECT r.id, r.status, r.disqualification_reason, r.created_at,
            u.full_name, u.college_name, u.selected_track, u.team_id,
            t.track AS team_track, t.payment_status, t.stage_status, t.is_roster_locked
     FROM referrals r
     JOIN users u ON u.id = r.referred_user_id
     LEFT JOIN teams t ON t.id = u.team_id
     WHERE r.referrer_user_id = ?
     ORDER BY r.created_at DESC`,
    [userId]
  );

  const invitedFriends = invitedRows.map((row) => ({
    id: String(row.id),
    name: row.full_name || 'New Detective',
    college: row.college_name || 'College Pending',
    track: formatTrackLabel(row.team_track || row.selected_track),
    state:
      row.status === 'DISQUALIFIED' && row.disqualification_reason === 'SAME_TEAM'
        ? 'Same Team'
        : deriveParticipantState(row),
    successful: row.status === 'CREDITED',
    status: row.status,
  }));

  const totalReferrals = invitedFriends.length;
  const successfulReferrals = invitedFriends.filter((f) => f.successful).length;
  const pendingReferrals = totalReferrals - successfulReferrals;

  const perPoint = settings.referralsPerBenefitPoint;
  const benefitPoints = Math.floor(successfulReferrals / perPoint);
  const progressInCycle = successfulReferrals % perPoint;

  // Build leaderboard maintained by Benefit Points (with tie-breaker on successful referrals)
  const requirePaidClause = settings.requireReferrerPaid
    ? "AND (EXISTS (SELECT 1 FROM ppt_submissions ps WHERE ps.team_id = rt.id) OR rt.payment_status = 'APPROVED')"
    : '';

  const lbRows = await query(
    `SELECT u.id, u.full_name, u.college_name, u.selected_track,
            rt.track AS team_track,
            COUNT(r.id) AS successful_referrals
     FROM users u
     JOIN referrals r ON r.referrer_user_id = u.id AND r.status = 'CREDITED'
     LEFT JOIN teams rt ON rt.id = u.team_id
     WHERE u.role = 'USER'
       AND u.is_active = 1
       AND u.is_referral_banned = 0
       ${requirePaidClause}
     GROUP BY u.id, u.full_name, u.college_name, u.selected_track, rt.track
     ORDER BY FLOOR(COUNT(r.id) / ?) DESC, COUNT(r.id) DESC, MIN(r.credited_at) ASC
     LIMIT ?`,
    [perPoint, settings.leaderboardLimit]
  );

  const leaderboard = lbRows.map((row, idx) => {
    const refs = Number(row.successful_referrals || 0);
    return {
      id: String(row.id),
      rank: idx + 1,
      name: row.full_name || 'Detective',
      college: row.college_name || 'Participant',
      track: formatTrackLabel(row.team_track || row.selected_track),
      successfulReferrals: refs,
      benefitPoints: Math.floor(refs / perPoint),
      isCurrentUser: Number(row.id) === Number(userId),
    };
  });

  const myRankEntry = leaderboard.find((e) => e.isCurrentUser);

  return {
    settings,
    referralCode,
    stats: {
      totalReferrals,
      successfulReferrals,
      pendingReferrals,
      benefitPoints,
      progressInCycle,
      referralsPerBenefitPoint: perPoint,
      rank: myRankEntry ? myRankEntry.rank : null,
    },
    leaderboard,
    invitedFriends,
  };
}

/**
 * Super Admin overview: settings + summary metrics + all/flagged referrals + top referrers.
 */
export async function buildSuperAdminReferralsOverview({ filter = 'ALL' } = {}) {
  const settings = await getReferralSettings();

  let whereSql = '1=1';
  if (filter === 'FLAGGED') {
    whereSql = 'r.fraud_flag IS NOT NULL';
  } else if (filter === 'CREDITED' || filter === 'PENDING' || filter === 'DISQUALIFIED') {
    whereSql = `r.status = '${filter}'`;
  }

  const rows = await query(
    `SELECT r.id, r.status, r.disqualification_reason, r.fraud_flag, r.admin_note,
            r.credited_at, r.created_at,
            refu.id AS referrer_id, refu.full_name AS referrer_name, refu.email AS referrer_email,
            refu.is_referral_banned AS referrer_banned,
            u.id AS referred_id, u.full_name AS referred_name, u.email AS referred_email,
            u.college_name AS referred_college, u.selected_track AS referred_track,
            t.team_name AS referred_team_name, t.payment_status AS referred_payment_status,
            t.stage_status AS referred_stage_status
     FROM referrals r
     JOIN users refu ON refu.id = r.referrer_user_id
     JOIN users u ON u.id = r.referred_user_id
     LEFT JOIN teams t ON t.id = u.team_id
     WHERE ${whereSql}
     ORDER BY (r.fraud_flag IS NOT NULL) DESC, r.created_at DESC
     LIMIT 200`
  );

  const summaryRows = await query(
    `SELECT
       COUNT(*) AS total,
       SUM(CASE WHEN status = 'CREDITED' THEN 1 ELSE 0 END) AS credited,
       SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) AS pending,
       SUM(CASE WHEN status = 'DISQUALIFIED' THEN 1 ELSE 0 END) AS disqualified,
       SUM(CASE WHEN fraud_flag IS NOT NULL THEN 1 ELSE 0 END) AS flagged
     FROM referrals`
  );
  const s = summaryRows[0] || {};

  return {
    settings,
    summary: {
      total: Number(s.total || 0),
      credited: Number(s.credited || 0),
      pending: Number(s.pending || 0),
      disqualified: Number(s.disqualified || 0),
      flagged: Number(s.flagged || 0),
    },
    referrals: rows.map((r) => ({
      id: r.id,
      status: r.status,
      disqualificationReason: r.disqualification_reason,
      fraudFlag: r.fraud_flag,
      adminNote: r.admin_note,
      creditedAt: r.credited_at,
      createdAt: r.created_at,
      referrer: {
        id: r.referrer_id,
        name: r.referrer_name || r.referrer_email,
        email: r.referrer_email,
        isBanned: Boolean(r.referrer_banned),
      },
      referred: {
        id: r.referred_id,
        name: r.referred_name || r.referred_email,
        email: r.referred_email,
        college: r.referred_college || '—',
        track: formatTrackLabel(r.referred_track),
        teamName: r.referred_team_name || 'No Team',
        paymentStatus: r.referred_payment_status || 'UNPAID',
        stageStatus: r.referred_stage_status || 'ONBOARDING',
      },
    })),
  };
}

export async function moderateReferralStatus(referralId, { status, reason, adminNote }, req) {
  const upper = String(status || '').trim().toUpperCase();
  if (!['CREDITED', 'DISQUALIFIED', 'PENDING'].includes(upper)) {
    throw new AppError('VALIDATION_ERROR', 'status must be CREDITED, DISQUALIFIED, or PENDING.', 400);
  }

  return withTransaction(async (conn) => {
    const [rows] = await conn.execute('SELECT * FROM referrals WHERE id = ? FOR UPDATE', [
      referralId,
    ]);
    if (!rows.length) throw new AppError('NOT_FOUND', 'Referral record not found.', 404);
    const before = rows[0];

    const disqReason =
      upper === 'DISQUALIFIED' ? String(reason || 'ADMIN_DISQUALIFIED').slice(0, 120) : null;

    await conn.execute(
      `UPDATE referrals
       SET status = ?,
           disqualification_reason = ?,
           credited_at = CASE WHEN ? = 'CREDITED' THEN COALESCE(credited_at, UTC_TIMESTAMP()) ELSE NULL END,
           reviewed_by = ?,
           reviewed_at = UTC_TIMESTAMP(),
           admin_note = ?
       WHERE id = ?`,
      [upper, disqReason, upper, req.user.id, adminNote?.trim() || null, referralId]
    );

    await writeAuditLog(conn, {
      actorUserId: req.user.id,
      actorRole: req.user.role,
      sectionKey: 'referral_dashboard',
      action: `REFERRAL_${upper}`,
      entityType: 'referral',
      entityId: String(referralId),
      beforeSnapshot: { status: before.status, disqualificationReason: before.disqualification_reason },
      afterSnapshot: { status: upper, disqualificationReason: disqReason, adminNote: adminNote || null },
      req,
    });

    return { id: referralId, status: upper, disqualificationReason: disqReason };
  });
}

export async function setReferrerBanStatus(targetUserId, { isBanned, reason }, req) {
  const bannedFlag = Boolean(isBanned);
  return withTransaction(async (conn) => {
    const [rows] = await conn.execute('SELECT id, is_referral_banned FROM users WHERE id = ? FOR UPDATE', [
      targetUserId,
    ]);
    if (!rows.length) throw new AppError('NOT_FOUND', 'User not found.', 404);

    await conn.execute(
      `UPDATE users
       SET is_referral_banned = ?, referral_ban_reason = ?
       WHERE id = ?`,
      [bannedFlag ? 1 : 0, bannedFlag ? String(reason || 'Banned by Super Admin').slice(0, 300) : null, targetUserId]
    );

    if (bannedFlag) {
      await conn.execute(
        `UPDATE referrals
         SET status = 'DISQUALIFIED', disqualification_reason = 'REFERRER_BANNED', credited_at = NULL
         WHERE referrer_user_id = ? AND status IN ('PENDING', 'CREDITED')`,
        [targetUserId]
      );
    }

    await writeAuditLog(conn, {
      actorUserId: req.user.id,
      actorRole: req.user.role,
      sectionKey: 'referral_dashboard',
      action: bannedFlag ? 'BAN_REFERRER' : 'UNBAN_REFERRER',
      entityType: 'user',
      entityId: String(targetUserId),
      beforeSnapshot: { isReferralBanned: Boolean(rows[0].is_referral_banned) },
      afterSnapshot: { isReferralBanned: bannedFlag, reason: reason || null },
      req,
    });

    return { userId: targetUserId, isBanned: bannedFlag };
  });
}
