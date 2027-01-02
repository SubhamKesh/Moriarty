import { query, withTransaction } from '../../core/db.js';
import {
  buildBrandedEmailHtml,
  getSmtpConfigSummary,
  sendMail,
} from '../../core/emailService.js';
import { AppError, readJsonBody, sendOk } from '../../core/http.js';
import { isValidEmail, normalizeEmail } from '../auth/authService.js';
import { logAdminAudit, parseJsonField } from '../adminCms/adminCms.helpers.js';

const TRACK_LABELS = {
  HARDWARE: 'Hardware Track',
  SOFTWARE: 'Software Track',
};

const VALID_MODES = new Set([
  'SINGLE_TEAM_LEAD',
  'SINGLE_TEAM_ALL',
  'MULTI_TEAMS',
  'SINGLE_PARTICIPANT',
  'MULTI_PARTICIPANTS',
  'ALL_PARTICIPANTS',
  'ALL_TEAM_LEADS',
  'FILTERED_GROUP',
  'CUSTOM_EMAILS',
]);

function formatTrackLabel(track) {
  return TRACK_LABELS[String(track || '').toUpperCase()] || 'Hackathon Track';
}

function applyTemplateVariables(template, recipient) {
  const safe = (v, fallback) => (v && String(v).trim() ? String(v).trim() : fallback);
  return String(template || '')
    .replace(/\{\{\s*name\s*\}\}/gi, safe(recipient.fullName, 'Participant'))
    .replace(/\{\{\s*team\s*\}\}/gi, safe(recipient.teamName, 'Your Team'))
    .replace(/\{\{\s*team_code\s*\}\}/gi, safe(recipient.teamCode, 'N/A'))
    .replace(/\{\{\s*track\s*\}\}/gi, formatTrackLabel(recipient.track))
    .replace(/\{\{\s*college\s*\}\}/gi, safe(recipient.college, 'your college'))
    .replace(/\{\{\s*stage\s*\}\}/gi, safe(recipient.stageStatus, 'REGISTERED'));
}

async function loadDirectoryData() {
  const [userRows, teamRows, pptRows] = await Promise.all([
    query(
      `SELECT u.id, u.email, u.full_name, u.phone, u.college_name,
              u.selected_track, u.is_leader, u.email_verified_at, u.is_active,
              u.team_id,
              t.team_code, t.team_name, t.track AS team_track,
              t.stage_status, t.payment_status, t.is_roster_locked
       FROM users u
       LEFT JOIN teams t ON t.id = u.team_id
       WHERE u.role = 'USER' AND u.is_active = 1
       ORDER BY u.is_leader DESC, u.full_name ASC, u.id ASC`
    ),
    query(
      `SELECT id, team_code, team_name, track, stage_status, payment_status,
              is_roster_locked, created_at
       FROM teams
       ORDER BY created_at DESC, id DESC`
    ),
    query(`SELECT DISTINCT team_id FROM ppt_submissions WHERE team_id IS NOT NULL`).catch(() => []),
  ]);

  const pptTeamSet = new Set(pptRows.map((r) => Number(r.team_id)));

  const participants = userRows.map((u) => {
    const teamId = u.team_id ? Number(u.team_id) : null;
    return {
      id: Number(u.id),
      email: u.email,
      fullName: u.full_name || u.email.split('@')[0],
      phone: u.phone || '',
      college: (u.college_name || '').trim(),
      track: u.team_track || u.selected_track || '',
      isLeader: Boolean(u.is_leader),
      emailVerified: Boolean(u.email_verified_at),
      teamId,
      teamCode: u.team_code || '',
      teamName: u.team_name || '',
      stageStatus: u.stage_status || (teamId ? 'ONBOARDING' : 'NO_TEAM'),
      paymentStatus: u.payment_status || 'UNPAID',
      hasPpt: Boolean(teamId && pptTeamSet.has(teamId)),
    };
  });

  const membersByTeam = new Map();
  for (const p of participants) {
    if (!p.teamId) continue;
    if (!membersByTeam.has(p.teamId)) membersByTeam.set(p.teamId, []);
    membersByTeam.get(p.teamId).push(p);
  }

  const teams = teamRows.map((t) => {
    const id = Number(t.id);
    const members = membersByTeam.get(id) || [];
    const lead = members.find((m) => m.isLeader) || members[0] || null;
    return {
      id,
      teamCode: t.team_code || '',
      teamName: t.team_name || `Team #${id}`,
      track: t.track || '',
      stageStatus: t.stage_status || 'ONBOARDING',
      paymentStatus: t.payment_status || 'UNPAID',
      isRosterLocked: Boolean(t.is_roster_locked),
      hasPpt: pptTeamSet.has(id),
      memberCount: members.length,
      lead: lead
        ? {
            id: lead.id,
            fullName: lead.fullName,
            email: lead.email,
            college: lead.college,
            emailVerified: lead.emailVerified,
          }
        : null,
      members: members.map((m) => ({
        id: m.id,
        fullName: m.fullName,
        email: m.email,
        college: m.college,
        isLeader: m.isLeader,
        emailVerified: m.emailVerified,
      })),
    };
  });

  const collegeSet = new Set();
  for (const p of participants) {
    if (p.college) collegeSet.add(p.college);
  }

  return {
    teams,
    participants,
    colleges: [...collegeSet].sort((a, b) => a.localeCompare(b)),
  };
}

/**
 * GET /api/v1/superadmin/contact/directory
 * Returns teams, participants, filter options, and SMTP status for the Contact Panel.
 */
export async function handleGetContactDirectory(req, res) {
  const [{ teams, participants, colleges }, smtp] = await Promise.all([
    loadDirectoryData(),
    Promise.resolve(getSmtpConfigSummary()),
  ]);

  sendOk(res, {
    smtp,
    teams,
    participants,
    colleges,
    summary: {
      totalTeams: teams.length,
      totalParticipants: participants.length,
      verifiedParticipants: participants.filter((p) => p.emailVerified).length,
      totalTeamLeads: teams.filter((t) => Boolean(t.lead?.email)).length,
    },
  });
}

/**
 * GET /api/v1/superadmin/contact/logs
 * Returns recent SMTP dispatches logged in audit_logs for the Contact Panel.
 */
export async function handleGetContactLogs(req, res) {
  const rows = await query(
    `SELECT id, actor_email, entity_id, after_snapshot, created_at
     FROM audit_logs
     WHERE section_key = 'contact_panel' AND action = 'CONTACT_EMAIL_SEND'
     ORDER BY created_at DESC, id DESC
     LIMIT 50`
  );

  const logs = rows.map((row) => {
    const snap = parseJsonField(row.after_snapshot, {});
    return {
      id: Number(row.id),
      actorEmail: row.actor_email,
      mode: snap.mode || 'UNKNOWN',
      subject: snap.subject || '',
      replyTo: snap.replyTo || '',
      totalRecipients: Number(snap.totalRecipients || 0),
      sentCount: Number(snap.sentCount || 0),
      failedCount: Number(snap.failedCount || 0),
      skippedCount: Number(snap.skippedCount || 0),
      sampleRecipients: Array.isArray(snap.sampleRecipients) ? snap.sampleRecipients : [],
      createdAt: row.created_at,
    };
  });

  sendOk(res, { logs });
}

function resolveRecipients(target, { teams, participants }) {
  const mode = String(target?.mode || '').toUpperCase();
  if (!VALID_MODES.has(mode)) {
    throw new AppError('INVALID_TARGET_MODE', 'Please select a valid recipient mode.', 400);
  }

  const includeUnverified = Boolean(target?.includeUnverified);
  const rawList = [];

  const pushParticipant = (p) => {
    if (!p || !p.email) return;
    rawList.push({
      email: normalizeEmail(p.email),
      fullName: p.fullName || '',
      teamName: p.teamName || '',
      teamCode: p.teamCode || '',
      track: p.track || '',
      college: p.college || '',
      stageStatus: p.stageStatus || '',
    });
  };

  if (mode === 'SINGLE_TEAM_LEAD' || mode === 'SINGLE_TEAM_ALL') {
    const teamId = Number(target.teamId);
    const team = teams.find((t) => t.id === teamId);
    if (!team) {
      throw new AppError('TEAM_NOT_FOUND', 'Selected team was not found.', 404);
    }
    if (mode === 'SINGLE_TEAM_LEAD') {
      if (!team.lead) {
        throw new AppError('LEAD_NOT_FOUND', 'Selected team does not have an active lead.', 404);
      }
      const leadUser = participants.find((p) => p.id === team.lead.id);
      if (leadUser) pushParticipant(leadUser);
    } else {
      participants.filter((p) => p.teamId === team.id).forEach(pushParticipant);
    }
  } else if (mode === 'MULTI_TEAMS') {
    const ids = new Set(
      (Array.isArray(target.teamIds) ? target.teamIds : []).map((x) => Number(x)).filter(Boolean)
    );
    if (ids.size === 0) {
      throw new AppError('NO_TEAMS_SELECTED', 'Please select at least one team.', 400);
    }
    const scope = target.teamScope === 'ALL_MEMBERS' ? 'ALL_MEMBERS' : 'LEADS_ONLY';
    for (const team of teams) {
      if (!ids.has(team.id)) continue;
      if (scope === 'LEADS_ONLY') {
        if (team.lead) {
          const leadUser = participants.find((p) => p.id === team.lead.id);
          if (leadUser) pushParticipant(leadUser);
        }
      } else {
        participants.filter((p) => p.teamId === team.id).forEach(pushParticipant);
      }
    }
  } else if (mode === 'SINGLE_PARTICIPANT') {
    const userId = Number(target.userId);
    const p = participants.find((u) => u.id === userId);
    if (!p) {
      throw new AppError('PARTICIPANT_NOT_FOUND', 'Selected participant was not found.', 404);
    }
    pushParticipant(p);
  } else if (mode === 'MULTI_PARTICIPANTS') {
    const ids = new Set(
      (Array.isArray(target.userIds) ? target.userIds : []).map((x) => Number(x)).filter(Boolean)
    );
    if (ids.size === 0) {
      throw new AppError('NO_PARTICIPANTS_SELECTED', 'Please select at least one participant.', 400);
    }
    participants.filter((p) => ids.has(p.id)).forEach(pushParticipant);
  } else if (mode === 'ALL_PARTICIPANTS') {
    participants
      .filter((p) => includeUnverified || p.emailVerified)
      .forEach(pushParticipant);
  } else if (mode === 'ALL_TEAM_LEADS') {
    for (const team of teams) {
      if (!team.lead) continue;
      const leadUser = participants.find((p) => p.id === team.lead.id);
      if (leadUser && (includeUnverified || leadUser.emailVerified)) {
        pushParticipant(leadUser);
      }
    }
  } else if (mode === 'FILTERED_GROUP') {
    const f = target.filters || {};
    const track = String(f.track || 'ALL').toUpperCase();
    const stageStatus = String(f.stageStatus || 'ALL').toUpperCase();
    const paymentStatus = String(f.paymentStatus || 'ALL').toUpperCase();
    const pptStatus = String(f.pptStatus || 'ALL').toUpperCase();
    const teamStatus = String(f.teamStatus || 'ALL').toUpperCase();
    const college = String(f.college || 'ALL').trim();
    const scope = f.scope === 'LEADS_ONLY' ? 'LEADS_ONLY' : 'ALL_MEMBERS';

    const matched = participants.filter((p) => {
      if (!includeUnverified && !p.emailVerified) return false;
      if (track !== 'ALL' && String(p.track || '').toUpperCase() !== track) return false;
      if (stageStatus !== 'ALL' && String(p.stageStatus || '').toUpperCase() !== stageStatus) return false;
      if (paymentStatus !== 'ALL' && String(p.paymentStatus || '').toUpperCase() !== paymentStatus) return false;
      if (pptStatus === 'SUBMITTED' && !p.hasPpt) return false;
      if (pptStatus === 'NOT_SUBMITTED' && p.hasPpt) return false;
      if (teamStatus === 'IN_TEAM' && !p.teamId) return false;
      if (teamStatus === 'NO_TEAM' && p.teamId) return false;
      if (college && college !== 'ALL' && p.college.toLowerCase() !== college.toLowerCase()) return false;
      if (scope === 'LEADS_ONLY' && !p.isLeader) return false;
      return true;
    });
    matched.forEach(pushParticipant);
  } else if (mode === 'CUSTOM_EMAILS') {
    const rawEmails = Array.isArray(target.customEmails)
      ? target.customEmails
      : String(target.customEmails || '')
          .split(/[\s,;]+/)
          .filter(Boolean);
    const invalid = [];
    for (const entry of rawEmails) {
      const email = normalizeEmail(entry);
      if (!email) continue;
      if (!isValidEmail(email)) {
        invalid.push(entry);
        continue;
      }
      const known = participants.find((p) => normalizeEmail(p.email) === email);
      if (known) {
        pushParticipant(known);
      } else {
        rawList.push({
          email,
          fullName: email.split('@')[0],
          teamName: '',
          teamCode: '',
          track: '',
          college: '',
          stageStatus: '',
        });
      }
    }
    if (invalid.length > 0) {
      throw new AppError(
        'INVALID_CUSTOM_EMAIL',
        `Invalid email address(es): ${invalid.slice(0, 5).join(', ')}`,
        400
      );
    }
  }

  // Deduplicate by email (case-insensitive)
  const deduped = [];
  const seen = new Set();
  for (const r of rawList) {
    if (!r.email || !isValidEmail(r.email) || seen.has(r.email)) continue;
    seen.add(r.email);
    deduped.push(r);
  }

  return { mode, recipients: deduped };
}

/**
 * POST /api/v1/superadmin/contact/send
 * Dispatches personalized branded SMTP emails to the resolved recipients and logs the batch.
 */
export async function handleSendContactEmail(req, res) {
  const body = await readJsonBody(req);
  const subjectRaw = typeof body.subject === 'string' ? body.subject.trim() : '';
  const messageRaw = typeof body.message === 'string' ? body.message.trim() : '';
  const replyToRaw = typeof body.replyTo === 'string' ? body.replyTo.trim() : '';

  if (!subjectRaw || subjectRaw.length > 200) {
    throw new AppError('INVALID_SUBJECT', 'Subject is required and must be under 200 characters.', 400);
  }
  if (!messageRaw || messageRaw.length > 10000) {
    throw new AppError('INVALID_MESSAGE', 'Message body is required and must be under 10,000 characters.', 400);
  }
  if (replyToRaw && !isValidEmail(normalizeEmail(replyToRaw))) {
    throw new AppError('INVALID_REPLY_TO', 'Please enter a valid Reply-To email address.', 400);
  }

  const directory = await loadDirectoryData();
  const { mode, recipients } = resolveRecipients(body.target || {}, directory);

  if (recipients.length === 0) {
    throw new AppError('NO_RECIPIENTS', 'No valid recipients matched your selection.', 400);
  }

  const CONCURRENCY = 5;
  let sentCount = 0;
  let failedCount = 0;
  let skippedCount = 0;
  const failures = [];

  for (let i = 0; i < recipients.length; i += CONCURRENCY) {
    const chunk = recipients.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      chunk.map(async (recipient) => {
        const subject = applyTemplateVariables(subjectRaw, recipient);
        const text = applyTemplateVariables(messageRaw, recipient);
        const html = buildBrandedEmailHtml(subject, text);
        const result = await sendMail({
          to: recipient.email,
          subject,
          text,
          html,
          replyTo: replyToRaw || undefined,
        });
        return { recipient, result };
      })
    );

    for (const { recipient, result } of results) {
      if (result.sent) {
        sentCount += 1;
      } else if (result.skipped) {
        skippedCount += 1;
      } else {
        failedCount += 1;
        if (failures.length < 20) {
          failures.push({
            email: recipient.email,
            name: recipient.fullName,
            error: result.error || 'SMTP_SEND_FAILED',
          });
        }
      }
    }
  }

  const sampleRecipients = recipients.slice(0, 5).map((r) => ({
    name: r.fullName,
    email: r.email,
    team: r.teamName,
  }));

  try {
    await withTransaction(async (conn) => {
      await logAdminAudit(conn, req, {
        sectionKey: 'contact_panel',
        action: 'CONTACT_EMAIL_SEND',
        entityId: `${mode}:${recipients.length}`,
        afterSnapshot: {
          mode,
          subject: subjectRaw.slice(0, 200),
          replyTo: replyToRaw || getSmtpConfigSummary().defaultReplyTo,
          totalRecipients: recipients.length,
          sentCount,
          failedCount,
          skippedCount,
          sampleRecipients,
        },
      });
    });
  } catch (auditErr) {
    console.error('[contact_panel] Failed to record audit log:', auditErr?.message || auditErr);
  }

  sendOk(res, {
    mode,
    totalRecipients: recipients.length,
    sentCount,
    failedCount,
    skippedCount,
    failures,
  });
}
