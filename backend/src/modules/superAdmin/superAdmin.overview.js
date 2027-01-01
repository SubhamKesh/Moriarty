import { query } from '../../core/db.js';
import { sendOk } from '../../core/http.js';
import { parseJsonField } from '../adminCms/adminCms.helpers.js';
import { isGcettbCollege } from './superAdmin.users.js';
import { getReferralSettings } from '../referrals/referralService.js';

async function safeQuery(sql, params = [], fallback = []) {
  try {
    return await query(sql, params);
  } catch {
    return fallback;
  }
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function buildDateRangeBuckets(days = 14) {
  const nowIst = new Date(Date.now() + IST_OFFSET_MS);
  const buckets = [];
  const map = new Map();

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate() - i));
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const key = `${yyyy}-${mm}-${dd}`;
    const bucket = {
      date: key,
      label: `${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}`,
      participants: 0,
      teams: 0,
    };
    buckets.push(bucket);
    map.set(key, bucket);
  }

  return { buckets, map };
}

function buildAllTimeBuckets(dateKeys) {
  const nowIst = new Date(Date.now() + IST_OFFSET_MS);
  const todayUtc = Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate());
  let minUtc = todayUtc - 13 * 86400000;
  for (const k of dateKeys) {
    if (!k) continue;
    const [y, m, d] = k.split('-').map(Number);
    if (!y || !m || !d) continue;
    const ms = Date.UTC(y, m - 1, d);
    if (ms < minUtc) minUtc = ms;
  }
  const spanDays = Math.min(90, Math.max(14, Math.floor((todayUtc - minUtc) / 86400000) + 1));
  return buildDateRangeBuckets(spanDays);
}

function toIstDateKey(raw) {
  if (!raw) return null;
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    return raw.trim();
  }
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return null;
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  const yyyy = ist.getUTCFullYear();
  const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(ist.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export async function handleGetSuperAdminOverview(req, res) {
  const [
    siteSettingsRows,
    maintenanceRows,
    userRows,
    teamRows,
    staffRows,
    pptRows,
    scoredSubmissionRows,
    inquiryRows,
    noticeRows,
    auditRows,
    referralSummaryRows,
    topReferrerRows,
    referralSettings,
  ] = await Promise.all([
    safeQuery(
      `SELECT registration_open, ppt_submission_open FROM site_settings WHERE id = 1 LIMIT 1`
    ),
    safeQuery(
      `SELECT is_enabled FROM maintenance_settings WHERE id = 1 LIMIT 1`
    ),
    safeQuery(
      `SELECT id, college_name, team_id, socials_json, whatsapp_channel_joined, onboarding_step, email_verified_at, created_at
       FROM users
       WHERE role = 'USER'`
    ),
    safeQuery(
      `SELECT id, track, is_roster_locked, payment_status, stage_status, amount_expected_inr, created_at
       FROM teams`
    ),
    safeQuery(
      `SELECT role, COUNT(*) AS cnt
       FROM users
       WHERE role IN ('JUDGE', 'ADMIN', 'SUPER_ADMIN') AND is_active = 1
       GROUP BY role`
    ),
    safeQuery(`SELECT id, team_id FROM ppt_submissions`),
    safeQuery(`SELECT DISTINCT submission_id FROM judge_scores`),
    safeQuery(
      `SELECT COUNT(*) AS open_count
       FROM contact_inquiries
       WHERE status IN ('NEW', 'READ')`
    ),
    safeQuery(`SELECT COUNT(*) AS total FROM notices WHERE is_published = 1`),
    safeQuery(
      `SELECT id, actor_email, actor_role, section_key, action, entity_id, created_at
       FROM audit_logs
       ORDER BY created_at DESC, id DESC
       LIMIT 6`
    ),
    safeQuery(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN status = 'CREDITED' THEN 1 ELSE 0 END) AS credited,
         SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) AS pending,
         SUM(CASE WHEN fraud_flag IS NOT NULL THEN 1 ELSE 0 END) AS flagged,
         COUNT(DISTINCT CASE WHEN status = 'CREDITED' THEN referrer_user_id ELSE NULL END) AS active_referrers
       FROM referrals`
    ),
    safeQuery(
      `SELECT u.id, u.full_name, u.college_name,
              COUNT(r.id) AS qualified_count
       FROM referrals r
       JOIN users u ON u.id = r.referrer_user_id
       WHERE r.status = 'CREDITED'
       GROUP BY u.id, u.full_name, u.college_name
       ORDER BY qualified_count DESC, u.id ASC
       LIMIT 4`
    ),
    getReferralSettings().catch(() => ({ referralsPerBenefitPoint: 5 })),
  ]);

  // 1. Live System Status
  const siteSettings = siteSettingsRows[0] || {};
  const maintenance = maintenanceRows[0] || {};
  const systemStatus = {
    registrationOpen: siteSettings.registration_open === undefined ? true : Boolean(siteSettings.registration_open),
    pptSubmissionOpen: Boolean(siteSettings.ppt_submission_open),
    maintenanceEnabled: Boolean(maintenance.is_enabled),
  };

  // 2. Participant metrics, colleges, team-college mapping & 14-day trend
  const allDateKeys = [];
  for (const u of userRows) {
    if (u.email_verified_at && u.created_at) allDateKeys.push(toIstDateKey(u.created_at));
  }
  for (const t of teamRows) {
    if (t.created_at) allDateKeys.push(toIstDateKey(t.created_at));
  }
  const { buckets: trendAll, map: trendAllMap } = buildAllTimeBuckets(allDateKeys);
  const trend14d = trendAll.slice(-14);
  const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;

  let verifiedParticipants = 0;
  let unverifiedSignups = 0;
  let onboardedParticipants = 0;
  let newParticipants7d = 0;
  let gdgMembers = 0;
  let whatsappJoined = 0;
  let discordJoined = 0;
  let unassignedUsers = 0;

  const collegeMap = new Map();
  const teamMemberColleges = new Map();

  for (const u of userRows) {
    if (u.team_id) {
      const tid = Number(u.team_id);
      if (!teamMemberColleges.has(tid)) teamMemberColleges.set(tid, []);
      teamMemberColleges.get(tid).push(u.college_name);
    }

    if (!u.email_verified_at) {
      unverifiedSignups += 1;
      continue;
    }

    verifiedParticipants += 1;
    if (u.onboarding_step === 'DASHBOARD') onboardedParticipants += 1;
    if (u.whatsapp_channel_joined) whatsappJoined += 1;
    if (!u.team_id) unassignedUsers += 1;

    const socials = parseJsonField(u.socials_json, {});
    if (socials?.gdgChapterMember) gdgMembers += 1;
    const isDiscord =
      typeof socials?.discordJoined === 'boolean'
        ? socials.discordJoined
        : Boolean(u.whatsapp_channel_joined);
    if (isDiscord) discordJoined += 1;

    if (u.created_at) {
      const ts = new Date(u.created_at).getTime();
      if (!Number.isNaN(ts) && ts >= sevenDaysAgoMs) {
        newParticipants7d += 1;
      }
      const dateKey = toIstDateKey(u.created_at);
      if (dateKey && trendAllMap.has(dateKey)) {
        trendAllMap.get(dateKey).participants += 1;
      }
    }

    const rawCollege = String(u.college_name || '').trim();
    if (rawCollege) {
      const gcettb = isGcettbCollege(rawCollege);
      const normKey = gcettb
        ? '__gcettb__'
        : rawCollege
            .toLowerCase()
            .replace(/\([^)]*\)/g, ' ')
            .replace(/\b(govt\.?|government)\b/g, 'government')
            .replace(/\b(engg\.?|engineering)\b/g, 'engineering')
            .replace(/\b(inst\.?|institute)\b/g, 'institute')
            .replace(/\b(tech\.?|technology)\b/g, 'technology')
            .replace(/,.*$/, '')
            .replace(/[^a-z0-9]/g, '');
      const existing = collegeMap.get(normKey);
      if (existing) {
        existing.count += 1;
        // Prefer the fuller formatted display name (e.g. with acronym/city)
        if (!gcettb && rawCollege.length > existing.name.length) {
          existing.name = rawCollege;
        }
      } else {
        collegeMap.set(normKey, {
          name: gcettb ? 'GCETTB, Berhampore' : rawCollege,
          count: 1,
          isGcettb: gcettb,
        });
      }
    }
  }

  const allColleges = [...collegeMap.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const topColleges = allColleges.slice(0, 6);

  // 3. Team metrics, payments, stage funnel & GCETTB free approval queue
  let softwareTeams = 0;
  let hardwareTeams = 0;
  let lockedTeams = 0;
  let approvedPayments = 0;
  let pendingPayments = 0;
  let rejectedPayments = 0;
  let unpaidTeams = 0;
  let verifiedRevenueInr = 0;
  let gcettbFreeQueue = 0;
  const pptEligible = teamRows.length;

  const stageFunnel = {
    onboarding: 0,
    registered: 0,
    firstRound: 0,
    round2Selected: 0,
    offlineSelected: 0,
    notSelected: 0,
  };

  for (const t of teamRows) {
    if (t.track === 'SOFTWARE') softwareTeams += 1;
    else if (t.track === 'HARDWARE') hardwareTeams += 1;

    if (t.is_roster_locked) lockedTeams += 1;

    const pay = t.payment_status || 'UNPAID';
    if (pay === 'APPROVED') {
      approvedPayments += 1;
      verifiedRevenueInr += Number(t.amount_expected_inr || 0);
    } else if (pay === 'PENDING_VERIFICATION') {
      pendingPayments += 1;
    } else if (pay === 'REJECTED') {
      rejectedPayments += 1;
    } else {
      unpaidTeams += 1;
    }

    if (pay !== 'APPROVED' && t.stage_status === 'OFFLINE_ROUND_SELECTED') {
      const memberColleges = teamMemberColleges.get(Number(t.id)) || [];
      if (memberColleges.length > 0 && memberColleges.every((c) => isGcettbCollege(c))) {
        gcettbFreeQueue += 1;
      }
    }

    const stage = t.stage_status || 'ONBOARDING';
    if (stage === 'ONBOARDING') {
      stageFunnel.onboarding += 1;
    } else if (stage === 'REGISTERED') {
      stageFunnel.registered += 1;
    } else if (stage === 'FIRST_ROUND') {
      stageFunnel.firstRound += 1;
    } else if (stage === 'SECOND_ROUND_SELECTED') {
      stageFunnel.round2Selected += 1;
    } else if (stage === 'OFFLINE_ROUND_SELECTED') {
      stageFunnel.offlineSelected += 1;
    } else if (stage === 'SECOND_ROUND_NOT_SELECTED' || stage === 'OFFLINE_ROUND_NOT_SELECTED') {
      stageFunnel.notSelected += 1;
    }

    if (t.created_at) {
      const dateKey = toIstDateKey(t.created_at);
      if (dateKey && trendAllMap.has(dateKey)) {
        trendAllMap.get(dateKey).teams += 1;
      }
    }
  }

  // 4. Judging & PPT progress
  const scoredSet = new Set(scoredSubmissionRows.map((r) => Number(r.submission_id)));
  const pptSubmitted = pptRows.length;
  let pptEvaluated = 0;
  for (const sub of pptRows) {
    if (scoredSet.has(Number(sub.id))) pptEvaluated += 1;
  }
  const unscoredPpts = Math.max(0, pptSubmitted - pptEvaluated);

  // 5. Staff counts
  let activeJudges = 0;
  let activeAdmins = 0;
  for (const s of staffRows) {
    if (s.role === 'JUDGE') activeJudges = Number(s.cnt || 0);
    if (s.role === 'ADMIN' || s.role === 'SUPER_ADMIN') {
      activeAdmins += Number(s.cnt || 0);
    }
  }

  // 6. Inquiries, Notices & Referrals
  const openInquiries = Number(inquiryRows[0]?.open_count || 0);
  const totalNotices = Number(noticeRows[0]?.total || 0);

  const refSummary = referralSummaryRows[0] || {};
  const perPoint = Math.max(1, Number(referralSettings?.referralsPerBenefitPoint || 5));
  const flaggedReferrals = Number(refSummary.flagged || 0);

  const referrals = {
    totalReferrals: Number(refSummary.total || 0),
    totalQualified: Number(refSummary.credited || 0),
    pendingReferrals: Number(refSummary.pending || 0),
    flaggedReferrals,
    totalReferrers: Number(refSummary.active_referrers || 0),
    referralsPerBenefitPoint: perPoint,
    topReferrers: topReferrerRows.map((r) => {
      const q = Number(r.qualified_count || 0);
      return {
        id: r.id,
        fullName: r.full_name || 'Participant',
        college: r.college_name || '—',
        qualifiedCount: q,
        points: Math.floor(q / perPoint),
      };
    }),
  };

  // 7. Recent Audit Logs
  const recentAuditLogs = auditRows.map((a) => ({
    id: a.id,
    actorEmail: a.actor_email,
    actorRole: a.actor_role,
    sectionKey: a.section_key,
    action: a.action,
    entityId: a.entity_id,
    createdAt: a.created_at,
  }));

  return sendOk(res, {
    generatedAt: new Date().toISOString(),
    systemStatus,
    alerts: {
      pendingPayments,
      gcettbFreeQueue,
      openInquiries,
      unscoredPpts,
      flaggedReferrals,
    },
    kpis: {
      totalParticipants: verifiedParticipants,
      unverifiedSignups,
      onboardedParticipants,
      newParticipants7d,
      gdgMembers,
      whatsappJoined,
      discordJoined,
      totalTeams: teamRows.length,
      softwareTeams,
      hardwareTeams,
      lockedTeams,
      inTeamUsers: Math.max(0, verifiedParticipants - unassignedUsers),
      unassignedUsers,
      approvedPayments,
      pendingPayments,
      rejectedPayments,
      unpaidTeams,
      verifiedRevenueInr,
      pptSubmitted,
      pptEligible,
      pptEvaluated,
      activeJudges,
      activeAdmins,
      totalNotices,
    },
    trend14d,
    trendAll,
    stageFunnel,
    topColleges,
    totalColleges: allColleges.length,
    referrals,
    recentAuditLogs,
  });
}
