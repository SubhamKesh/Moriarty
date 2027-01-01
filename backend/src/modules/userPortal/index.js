import {
  buildUserReferralDashboard,
  reconcileReferralsForTeamLock,
  reconcileSameTeamReferralsForMember,
} from '../referrals/referralService.js';
import { isValidCloudinaryUrl, signCloudinaryUpload } from '../../core/cloudinarySign.js';
import { query, withTransaction } from '../../core/db.js';
import {
  sendPptReceivedEmail,
  sendTeamDisbandedEmail,
  sendTeamMemberJoinedEmail,
  sendTeamMemberLeftEmail,
} from '../../core/emailService.js';
import { AppError, readJsonBody, sendOk } from '../../core/http.js';
import { rateLimit, requireAuth, requireCsrf, requireRole } from '../../core/middleware.js';
import { generateQrDataUri } from '../../core/totpService.js';
import { inspectPresentationFromUrl } from '../../core/pptPageCounter.js';
import {
  ALLOWED_PPT_MIMES,
  MAX_PPT_BYTES,
  MAX_PPT_PAGES,
  VALID_TRACKS,
  buildUpiPaymentUri,
  buildUserPortalPayload,
  generateTeamCode,
  getPaymentSettings,
  parsePaymentJsonObject,
  getUserRoundStagePayload,
  getSiteLimits,
  hasValidPptExtension,
  markMediaAttached,
  resolvePptMimeType,
} from './userPortalService.js';

const USER_ALLOWED_UPLOAD_PURPOSES = new Set([
  'profile_image',
  'payment_proof',
  'ppt_submission',
]);

async function requireVerifiedUser(req) {
  if (!req.user?.emailVerifiedAt) {
    throw new AppError(
      'EMAIL_NOT_VERIFIED',
      'Please verify your email address before continuing.',
      403
    );
  }
}

/**
 * GET /api/v1/user/me  (alias: GET /api/v1/user/dashboard)
 */
async function handleGetMe(req, res) {
  const payload = await buildUserPortalPayload(req.user.id);
  if (!payload) {
    throw new AppError('USER_NOT_FOUND', 'Account not found.', 404);
  }
  sendOk(res, payload);
}

/**
 * PUT /api/v1/user/profile
 */
async function handleUpdateProfile(req, res) {
  const body = await readJsonBody(req);
  const fullName = String(body.fullName || '').trim();
  const phone = body.phone !== undefined && body.phone !== null ? String(body.phone).trim() : null;
  const collegeName = String(body.collegeName || body.college || '').trim();
  const selectedTrack = body.selectedTrack || body.track || null;
  const profileImageUrl = body.profileImageUrl || body.profilePhotoUrl || null;
  const profileImageAssetId = body.profileImageAssetId || null;

  if (!fullName || fullName.length > 120) {
    throw new AppError('INVALID_INPUT', 'Full name is required (max 120 characters).', 400);
  }
  if (!collegeName || collegeName.length > 200) {
    throw new AppError('INVALID_INPUT', 'College name is required (max 200 characters).', 400);
  }
  if (phone && phone.length > 20) {
    throw new AppError('INVALID_INPUT', 'Phone number must be 20 characters or fewer.', 400);
  }
  if (selectedTrack && !VALID_TRACKS.has(selectedTrack)) {
    throw new AppError('INVALID_TRACK', 'Track must be HARDWARE or SOFTWARE.', 400);
  }
  if (profileImageUrl && !isValidCloudinaryUrl(profileImageUrl)) {
    throw new AppError(
      'INVALID_MEDIA_URL',
      'Profile image URL must be a valid Cloudinary URL.',
      400
    );
  }

  const hasWhatsappField =
    body.whatsappChannelJoined !== undefined || body.whatsappJoined !== undefined;
  const nextWhatsappJoined = hasWhatsappField
    ? Boolean(body.whatsappChannelJoined ?? body.whatsappJoined)
    : null;

  const hasSocialsUpdate =
    (body.socials && typeof body.socials === 'object') ||
    body.department !== undefined ||
    body.yearOfStudy !== undefined ||
    body.gdgChapterMember !== undefined ||
    body.discordJoined !== undefined;

  await withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      'SELECT team_id, selected_track, socials_json, whatsapp_channel_joined FROM users WHERE id = ? LIMIT 1 FOR UPDATE',
      [req.user.id]
    );
    if (!rows.length) {
      throw new AppError('USER_NOT_FOUND', 'Account not found.', 404);
    }
    if (rows[0].team_id && selectedTrack && rows[0].selected_track && selectedTrack !== rows[0].selected_track) {
      throw new AppError(
        'TRACK_LOCKED_BY_TEAM',
        'Cannot change track while assigned to an existing team.',
        409
      );
    }

    let nextSocialsJson = null;
    if (hasSocialsUpdate) {
      let existingSocials = {};
      if (rows[0].socials_json) {
        try {
          existingSocials =
            typeof rows[0].socials_json === 'string'
              ? JSON.parse(rows[0].socials_json)
              : rows[0].socials_json;
          if (!existingSocials || typeof existingSocials !== 'object') existingSocials = {};
        } catch {
          existingSocials = {};
        }
      }

      const merged = { ...existingSocials };
      if (body.socials && typeof body.socials === 'object') {
        for (const k of ['github', 'linkedin', 'instagram', 'twitter', 'portfolio']) {
          if (body.socials[k] !== undefined) {
            merged[k] = String(body.socials[k] || '').trim().slice(0, 255);
          }
        }
      }
      if (body.department !== undefined) {
        merged.department = String(body.department || '').trim().slice(0, 120);
      }
      if (body.yearOfStudy !== undefined) {
        merged.yearOfStudy = String(body.yearOfStudy || '').trim().slice(0, 40);
      }
      if (body.gdgChapterMember !== undefined) {
        merged.gdgChapterMember = Boolean(body.gdgChapterMember);
      }
      if (body.discordJoined !== undefined) {
        merged.discordJoined = Boolean(body.discordJoined);
      }
      nextSocialsJson = JSON.stringify(merged);
    }

    const finalWhatsapp =
      nextWhatsappJoined !== null
        ? nextWhatsappJoined
          ? 1
          : 0
        : rows[0].whatsapp_channel_joined;

    await conn.execute(
      `UPDATE users
       SET full_name = ?,
           phone = ?,
           college_name = ?,
           selected_track = COALESCE(?, selected_track),
           profile_image_url = COALESCE(?, profile_image_url),
           profile_image_asset_id = COALESCE(?, profile_image_asset_id),
           socials_json = COALESCE(?, socials_json),
           whatsapp_channel_joined = ?
       WHERE id = ?`,
      [
        fullName,
        phone || null,
        collegeName,
        selectedTrack,
        profileImageUrl || null,
        profileImageAssetId || null,
        nextSocialsJson,
        finalWhatsapp,
        req.user.id,
      ]
    );

    await markMediaAttached(conn, profileImageAssetId, req.user.id);
  });

  const payload = await buildUserPortalPayload(req.user.id);
  sendOk(res, payload);
}

/**
 * POST /api/v1/user/team/create  (alias: POST /api/v1/teams)
 */
async function handleCreateTeam(req, res) {
  const body = await readJsonBody(req);
  const rawName = String(body.teamName || body.name || '').trim();
  const requestedTrack = body.track || body.selectedTrack || null;

  if (!rawName || rawName.length > 120) {
    throw new AppError('INVALID_TEAM_NAME', 'Team name is required (max 120 characters).', 400);
  }
  if (requestedTrack && !VALID_TRACKS.has(requestedTrack)) {
    throw new AppError('INVALID_TRACK', 'Track must be HARDWARE or SOFTWARE.', 400);
  }

  const created = await withTransaction(async (conn) => {
    const [userRows] = await conn.execute(
      'SELECT id, team_id, selected_track FROM users WHERE id = ? LIMIT 1 FOR UPDATE',
      [req.user.id]
    );
    if (!userRows.length) {
      throw new AppError('USER_NOT_FOUND', 'Account not found.', 404);
    }
    const userRow = userRows[0];
    if (userRow.team_id) {
      throw new AppError('ALREADY_IN_TEAM', 'You are already part of a team.', 409);
    }

    const track = requestedTrack || userRow.selected_track;
    if (!track || !VALID_TRACKS.has(track)) {
      throw new AppError(
        'TRACK_REQUIRED',
        'Please select a track (HARDWARE or SOFTWARE) before creating a team.',
        400
      );
    }

    // Generate unique 8-char team_code (retry on rare collision)
    let teamCode = null;
    let teamId = null;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const candidate = generateTeamCode();
      try {
        const [ins] = await conn.execute(
          `INSERT INTO teams (team_code, team_name, track, leader_user_id, payment_status, stage_status)
           VALUES (?, ?, ?, ?, 'UNPAID', 'ONBOARDING')`,
          [candidate, rawName, track, req.user.id]
        );
        teamCode = candidate;
        teamId = ins.insertId;
        break;
      } catch (err) {
        if (err?.code === 'ER_DUP_ENTRY') continue;
        throw err;
      }
    }

    if (!teamId || !teamCode) {
      throw new AppError('TEAM_CODE_GENERATION_FAILED', 'Could not generate a unique team code.', 500);
    }

    await conn.execute(
      `UPDATE users
       SET team_id = ?,
           is_leader = 1,
           selected_track = ?
       WHERE id = ?`,
      [teamId, track, req.user.id]
    );

    return {
      id: teamId,
      code: teamCode,
      teamCode,
      joinCode: teamCode,
      name: rawName,
      teamName: rawName,
      track,
      isLeader: true,
      memberCount: 1,
    };
  });

  sendOk(res, created, null, 201);
}

/**
 * GET /api/v1/teams/lookup?code=XXXXXXXX (Authenticated USER alias for OnboardingWizard)
 */
async function handleUserTeamLookup(req, res) {
  const code = String(req.query?.code || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{8}$/.test(code)) {
    throw new AppError('INVALID_TEAM_CODE', 'Team code must be 8 alphanumeric characters.', 400);
  }

  const rows = await query(
    `SELECT t.id, t.team_code, t.team_name, t.track, t.is_roster_locked,
            l.full_name AS leader_name,
            (SELECT COUNT(*) FROM users m WHERE m.team_id = t.id) AS member_count
     FROM teams t
     INNER JOIN users l ON l.id = t.leader_user_id
     WHERE t.team_code = ?
     LIMIT 1`,
    [code]
  );

  if (!rows.length) {
    throw new AppError('TEAM_NOT_FOUND', 'No team found with that join code.', 404);
  }

  const t = rows[0];
  const limits = await getSiteLimits();
  sendOk(res, {
    id: t.id,
    code: t.team_code,
    teamCode: t.team_code,
    name: t.team_name,
    teamName: t.team_name,
    track: t.track,
    leaderName: t.leader_name,
    memberCount: Number(t.member_count),
    maxTeamSize: limits.maxTeamSize,
    isRosterLocked: Boolean(t.is_roster_locked),
  });
}

function isTeamLockedForRoster(team) {
  return Boolean(team.is_roster_locked);
}

/**
 * POST /api/v1/user/team/join  (alias: POST /api/v1/teams/join)
 * Concurrency-safe join using SELECT ... FOR UPDATE on teams row.
 * Allowed until payment is submitted. Emails existing team members on join.
 */
async function handleJoinTeam(req, res) {
  const body = await readJsonBody(req);
  const code = String(body.teamCode || body.code || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{8}$/.test(code)) {
    throw new AppError('INVALID_TEAM_CODE', 'Team join code must be 8 alphanumeric characters.', 400);
  }

  const joined = await withTransaction(async (conn) => {
    const [userRows] = await conn.execute(
      'SELECT id, full_name, email, team_id, selected_track FROM users WHERE id = ? LIMIT 1 FOR UPDATE',
      [req.user.id]
    );
    if (!userRows.length) {
      throw new AppError('USER_NOT_FOUND', 'Account not found.', 404);
    }
    const userRow = userRows[0];
    if (userRow.team_id) {
      throw new AppError('ALREADY_IN_TEAM', 'You are already part of a team. Leave your current team first.', 409);
    }

    // Lock the target team row to serialize concurrent joins
    const [teamRows] = await conn.execute(
      `SELECT id, team_code, team_name, track, leader_user_id, is_roster_locked, payment_status
       FROM teams
       WHERE team_code = ?
       LIMIT 1
       FOR UPDATE`,
      [code]
    );

    if (!teamRows.length) {
      throw new AppError('TEAM_NOT_FOUND', 'No team found with that join code.', 404);
    }

    const team = teamRows[0];
    if (isTeamLockedForRoster(team)) {
      throw new AppError(
        'TEAM_ROSTER_LOCKED',
        'This team roster has been permanently locked. No members can be added.',
        409
      );
    }

    if (userRow.selected_track && userRow.selected_track !== team.track) {
      throw new AppError(
        'TRACK_MISMATCH',
        `This team is registered under the ${team.track} track, which does not match your selected track (${userRow.selected_track}).`,
        409
      );
    }

    const limits = await getSiteLimits(conn);
    const [existingMembers] = await conn.execute(
      'SELECT id, email FROM users WHERE team_id = ?',
      [team.id]
    );
    const currentCount = existingMembers.length;
    if (currentCount >= limits.maxTeamSize) {
      throw new AppError(
        'TEAM_FULL',
        `This team already has the maximum of ${limits.maxTeamSize} members.`,
        409
      );
    }

    await conn.execute(
      `UPDATE users
       SET team_id = ?,
           is_leader = 0,
           selected_track = ?
       WHERE id = ?`,
      [team.id, team.track, req.user.id]
    );

    await reconcileSameTeamReferralsForMember(conn, {
      userId: req.user.id,
      teamId: team.id,
    });

    return {
      id: team.id,
      code: team.team_code,
      teamCode: team.team_code,
      name: team.team_name,
      teamName: team.team_name,
      track: team.track,
      isLeader: false,
      memberCount: currentCount + 1,
      _notifyEmails: existingMembers.map((m) => m.email).filter(Boolean),
      _memberName: userRow.full_name || userRow.email,
      _memberEmail: userRow.email,
    };
  });

  // Non-blocking join email notification to existing teammates
  const recipients = Array.from(new Set(joined._notifyEmails));
  if (recipients.length > 0) {
    void sendTeamMemberJoinedEmail({
      to: recipients.join(', '),
      teamName: joined.teamName,
      teamCode: joined.teamCode,
      memberName: joined._memberName,
      memberEmail: joined._memberEmail,
      memberCount: joined.memberCount,
    });
  }

  const { _notifyEmails, _memberName, _memberEmail, ...responsePayload } = joined;
  sendOk(res, responsePayload);
}

/**
 * POST /api/v1/user/team/leave  (alias: POST /api/v1/teams/leave)
 * Allows any member OR the team leader to leave until payment is submitted.
 * - If a regular member leaves: they are unassigned and remaining teammates are emailed.
 * - If the team leader leaves: all team members are stashed (team_id = NULL, is_leader = 0),
 *   the unpaid team is disbanded (deleted), and all former teammates are emailed.
 */
async function handleLeaveTeam(req, res) {
  const outcome = await withTransaction(async (conn) => {
    const [actorRows] = await conn.execute(
      'SELECT id, full_name, email, team_id, is_leader FROM users WHERE id = ? LIMIT 1 FOR UPDATE',
      [req.user.id]
    );
    const actor = actorRows[0];
    if (!actor?.team_id) {
      throw new AppError('TEAM_REQUIRED', 'You are not currently in a team.', 400);
    }

    const [teamRows] = await conn.execute(
      `SELECT id, team_code, team_name, leader_user_id, is_roster_locked, payment_status, stage_status
       FROM teams
       WHERE id = ?
       LIMIT 1
       FOR UPDATE`,
      [actor.team_id]
    );
    if (!teamRows.length) {
      throw new AppError('TEAM_NOT_FOUND', 'Team not found.', 404);
    }
    const team = teamRows[0];
    if (isTeamLockedForRoster(team)) {
      throw new AppError(
        'TEAM_ROSTER_LOCKED',
        'This team roster has been permanently locked. Members can no longer leave or disband the team.',
        409
      );
    }

    const [otherMembers] = await conn.execute(
      'SELECT id, email, full_name FROM users WHERE team_id = ? AND id <> ?',
      [team.id, actor.id]
    );

    const isLeader = Number(team.leader_user_id) === Number(actor.id);

    if (isLeader) {
      if (team.stage_status !== 'ONBOARDING' || team.payment_status !== 'UNPAID') {
        throw new AppError(
          'CANNOT_DISBAND_AFTER_SUBMISSION',
          'This team has already progressed past onboarding or submitted a PPT and cannot be disbanded. You can still add or remove members while unlocked.',
          409
        );
      }
      // Stash all team members (detach everyone from the team) and delete the unpaid team
      await conn.execute(
        'UPDATE users SET team_id = NULL, is_leader = 0 WHERE team_id = ?',
        [team.id]
      );
      await conn.execute('DELETE FROM teams WHERE id = ?', [team.id]);

      return {
        left: true,
        disbanded: true,
        stashedMemberCount: otherMembers.length,
        teamName: team.team_name,
        teamCode: team.team_code,
        _notifyEmails: otherMembers.map((m) => m.email).filter(Boolean),
        _actorName: actor.full_name || actor.email,
        _actorEmail: actor.email,
      };
    }

    // Regular member leaves
    await conn.execute(
      'UPDATE users SET team_id = NULL, is_leader = 0 WHERE id = ? AND team_id = ?',
      [actor.id, team.id]
    );

    return {
      left: true,
      disbanded: false,
      stashedMemberCount: 0,
      remainingCount: otherMembers.length,
      teamName: team.team_name,
      teamCode: team.team_code,
      _notifyEmails: otherMembers.map((m) => m.email).filter(Boolean),
      _actorName: actor.full_name || actor.email,
      _actorEmail: actor.email,
    };
  });

  // Non-blocking email notifications after commit
  const recipients = Array.from(new Set(outcome._notifyEmails));
  if (recipients.length > 0) {
    if (outcome.disbanded) {
      void sendTeamDisbandedEmail({
        to: recipients.join(', '),
        teamName: outcome.teamName,
        teamCode: outcome.teamCode,
        leaderName: outcome._actorName,
      });
    } else {
      void sendTeamMemberLeftEmail({
        to: recipients.join(', '),
        teamName: outcome.teamName,
        teamCode: outcome.teamCode,
        memberName: outcome._actorName,
        memberEmail: outcome._actorEmail,
        removedByLeader: false,
        remainingCount: outcome.remainingCount,
      });
    }
  }

  const { _notifyEmails, _actorName, _actorEmail, ...responsePayload } = outcome;
  sendOk(res, responsePayload);
}

/**
 * POST /api/v1/teams/members/:memberId/remove
 * Allows team leader to remove a member (or any user/leader to leave via self-remove) while unpaid & unlocked.
 */
async function handleRemoveTeamMember(req, res) {
  const memberId = Number(req.params.memberId);
  if (!Number.isInteger(memberId) || memberId <= 0) {
    throw new AppError('INVALID_MEMBER_ID', 'Invalid team member ID.', 400);
  }

  // If user is removing themselves, use the unified leave/disband flow
  if (Number(req.user.id) === memberId) {
    return handleLeaveTeam(req, res);
  }

  const outcome = await withTransaction(async (conn) => {
    const [actorRows] = await conn.execute(
      'SELECT id, team_id, is_leader FROM users WHERE id = ? LIMIT 1 FOR UPDATE',
      [req.user.id]
    );
    const actor = actorRows[0];
    if (!actor?.team_id) {
      throw new AppError('TEAM_REQUIRED', 'You are not in a team.', 400);
    }

    const [teamRows] = await conn.execute(
      `SELECT id, team_code, team_name, leader_user_id, is_roster_locked, payment_status
       FROM teams
       WHERE id = ?
       LIMIT 1
       FOR UPDATE`,
      [actor.team_id]
    );
    if (!teamRows.length) {
      throw new AppError('TEAM_NOT_FOUND', 'Team not found.', 404);
    }
    const team = teamRows[0];
    if (isTeamLockedForRoster(team)) {
      throw new AppError(
        'TEAM_ROSTER_LOCKED',
        'This team roster has been permanently locked. Members can no longer be removed.',
        409
      );
    }

    if (Number(team.leader_user_id) === memberId) {
      throw new AppError('LEADER_CANNOT_LEAVE', 'Only the team leader can leave and disband the team.', 400);
    }

    const isLeader = Number(team.leader_user_id) === Number(actor.id);
    if (!isLeader) {
      throw new AppError('FORBIDDEN', 'Only the team leader can remove other members.', 403);
    }

    const [targetRows] = await conn.execute(
      'SELECT id, full_name, email FROM users WHERE id = ? AND team_id = ? LIMIT 1',
      [memberId, team.id]
    );
    if (!targetRows.length) {
      throw new AppError('MEMBER_NOT_FOUND', 'Member does not belong to your team.', 404);
    }
    const target = targetRows[0];

    await conn.execute(
      'UPDATE users SET team_id = NULL, is_leader = 0 WHERE id = ? AND team_id = ?',
      [memberId, team.id]
    );

    const [remainingRows] = await conn.execute(
      'SELECT email FROM users WHERE team_id = ?',
      [team.id]
    );

    return {
      removed: true,
      memberId,
      teamName: team.team_name,
      teamCode: team.team_code,
      remainingCount: remainingRows.length,
      _notifyEmails: [...remainingRows.map((m) => m.email), target.email].filter(Boolean),
      _memberName: target.full_name || target.email,
      _memberEmail: target.email,
    };
  });

  const recipients = Array.from(new Set(outcome._notifyEmails));
  if (recipients.length > 0) {
    void sendTeamMemberLeftEmail({
      to: recipients.join(', '),
      teamName: outcome.teamName,
      teamCode: outcome.teamCode,
      memberName: outcome._memberName,
      memberEmail: outcome._memberEmail,
      removedByLeader: true,
      remainingCount: outcome.remainingCount,
    });
  }

  const { _notifyEmails, _memberName, _memberEmail, ...responsePayload } = outcome;
  sendOk(res, responsePayload);
}

/**
 * POST /api/v1/user/team/lock  (alias: POST /api/v1/teams/lock)
 * Leader-only permanent team roster lock. Transitions ONBOARDING -> REGISTERED and reconciles Round 1 referrals.
 */
async function handleLockTeam(req, res) {
  if (!req.user.teamId) {
    throw new AppError('TEAM_REQUIRED', 'Join or create a team before locking your roster.', 400);
  }

  const outcome = await withTransaction(async (conn) => {
    const [teamRows] = await conn.execute(
      `SELECT id, team_code, team_name, leader_user_id, is_roster_locked, stage_status
       FROM teams
       WHERE id = ?
       LIMIT 1
       FOR UPDATE`,
      [req.user.teamId]
    );
    if (!teamRows.length) {
      throw new AppError('TEAM_NOT_FOUND', 'Team not found.', 404);
    }
    const team = teamRows[0];
    if (Number(team.leader_user_id) !== Number(req.user.id)) {
      throw new AppError('LEADER_ONLY', 'Only the team leader can lock the team roster.', 403);
    }

    const nextStage = team.stage_status === 'ONBOARDING' ? 'REGISTERED' : team.stage_status;
    if (!team.is_roster_locked || nextStage !== team.stage_status) {
      await conn.execute(
        `UPDATE teams
         SET is_roster_locked = 1,
             stage_status = ?
         WHERE id = ?`,
        [nextStage, team.id]
      );
    }

    return {
      teamId: team.id,
      teamCode: team.team_code,
      teamName: team.team_name,
      isRosterLocked: true,
      stageStatus: nextStage,
    };
  });

  sendOk(res, outcome);
}

/**
 * PUT /api/v1/user/profile/socials
 */
async function handleUpdateSocials(req, res) {
  const body = await readJsonBody(req);
  const src = body.socials && typeof body.socials === 'object' ? body.socials : body;
  const socials = {
    github: String(src.github || '').trim().slice(0, 255),
    linkedin: String(src.linkedin || '').trim().slice(0, 255),
    instagram: String(src.instagram || '').trim().slice(0, 255),
    twitter: String(src.twitter || '').trim().slice(0, 255),
    portfolio: String(src.portfolio || '').trim().slice(0, 255),
  };

  await query(
    `UPDATE users
     SET socials_json = ?,
         onboarding_step = CASE
           WHEN onboarding_step IN ('PROFILE_AND_TEAM', 'SOCIALS') THEN 'COLLEGE_HANDLES'
           ELSE onboarding_step
         END
     WHERE id = ?`,
    [JSON.stringify(socials), req.user.id]
  );

  sendOk(res, { socials });
}

/**
 * POST /api/v1/user/onboarding/complete  (alias: POST /api/v1/user/onboarding)
 * Supports both the step-by-step backend contract payload and OnboardingWizard's combined payload.
 */
async function handleCompleteOnboarding(req, res) {
  const body = await readJsonBody(req);

  const whatsappJoined = Boolean(body.whatsappChannelJoined ?? body.whatsappJoined);
  const termsAcceptedFlag = body.termsAccepted !== undefined ? Boolean(body.termsAccepted) : true;
  const collegeHandlesAck =
    body.collegeHandlesAcknowledged !== undefined ? Boolean(body.collegeHandlesAcknowledged) : true;

  if (!collegeHandlesAck) {
    throw new AppError(
      'COLLEGE_HANDLES_REQUIRED',
      'Please acknowledge the official college handles before continuing.',
      400
    );
  }
  if (!termsAcceptedFlag && !body.termsVersionAccepted) {
    throw new AppError(
      'TERMS_REQUIRED',
      'You must accept the Terms & Conditions to complete onboarding.',
      400
    );
  }

  let termsVersion = body.termsVersionAccepted ? String(body.termsVersionAccepted).trim().slice(0, 32) : null;
  if (!termsVersion) {
    try {
      const tRows = await query('SELECT doc_version FROM terms_documents WHERE id = 1 LIMIT 1');
      termsVersion = tRows[0]?.doc_version || '1.0';
    } catch {
      termsVersion = '1.0';
    }
  }

  // Optional combined profile/socials fields from OnboardingWizard.jsx
  const fullName = body.fullName !== undefined ? String(body.fullName).trim().slice(0, 120) : null;
  const collegeName =
    body.collegeName !== undefined || body.college !== undefined
      ? String(body.collegeName || body.college || '').trim().slice(0, 200)
      : null;
  const phone = body.phone !== undefined ? String(body.phone || '').trim().slice(0, 20) : null;
  const track = body.selectedTrack || body.track || null;
  const profileImageUrl = body.profileImageUrl || body.profilePhotoUrl || null;

  if (track && !VALID_TRACKS.has(track)) {
    throw new AppError('INVALID_TRACK', 'Track must be HARDWARE or SOFTWARE.', 400);
  }
  if (profileImageUrl && !isValidCloudinaryUrl(profileImageUrl)) {
    throw new AppError(
      'INVALID_MEDIA_URL',
      'Profile photo URL must be a valid Cloudinary URL.',
      400
    );
  }

  let socialsJson = null;
  if (body.socials && typeof body.socials === 'object') {
    socialsJson = JSON.stringify({
      github: String(body.socials.github || '').trim().slice(0, 255),
      linkedin: String(body.socials.linkedin || '').trim().slice(0, 255),
      instagram: String(body.socials.instagram || '').trim().slice(0, 255),
      twitter: String(body.socials.twitter || '').trim().slice(0, 255),
      portfolio: String(body.socials.portfolio || '').trim().slice(0, 255),
      ...(body.department ? { department: String(body.department).trim().slice(0, 120) } : {}),
      ...(body.yearOfStudy ? { yearOfStudy: String(body.yearOfStudy).trim().slice(0, 40) } : {}),
      gdgChapterMember: Boolean(body.gdgChapterMember ?? body.socials?.gdgChapterMember ?? false),
      discordJoined: Boolean(body.discordJoined ?? body.socials?.discordJoined ?? false),
    });
  }

  await withTransaction(async (conn) => {
    const [uRows] = await conn.execute(
      'SELECT id, team_id, full_name, college_name, selected_track FROM users WHERE id = ? LIMIT 1 FOR UPDATE',
      [req.user.id]
    );
    if (!uRows.length) {
      throw new AppError('USER_NOT_FOUND', 'Account not found.', 404);
    }

    const finalName = fullName || uRows[0].full_name;
    const finalCollege = collegeName || uRows[0].college_name;
    const finalTrack = track || uRows[0].selected_track;

    // Empty strings are converted to NULL in JS (not via NULLIF(?, '') in SQL) so the
    // statement never compares a bound parameter with a string literal; that comparison
    // raised "Illegal mix of collations" when connection and literal collations differed.
    const orNull = (v) => (typeof v === 'string' && v.trim() !== '' ? v : null);

    await conn.execute(
      `UPDATE users
       SET full_name = COALESCE(?, full_name),
           college_name = COALESCE(?, college_name),
           phone = COALESCE(?, phone),
           selected_track = COALESCE(?, selected_track),
           profile_image_url = COALESCE(?, profile_image_url),
           socials_json = COALESCE(?, socials_json),
           college_handles_acknowledged = 1,
           whatsapp_channel_joined = ?,
           terms_version_accepted = ?,
           onboarding_step = 'DASHBOARD'
       WHERE id = ?`,
      [
        orNull(finalName),
        orNull(finalCollege),
        orNull(phone),
        finalTrack || null,
        profileImageUrl || null,
        socialsJson,
        whatsappJoined ? 1 : 0,
        termsVersion,
        req.user.id,
      ]
    );
  });

  const payload = await buildUserPortalPayload(req.user.id);
  sendOk(res, {
    ...payload,
    onboardingCompleted: true,
    dashboardRoute: '/dashboard',
  });
}

/**
 * POST /api/v1/user/uploads/sign
 * Delegates to Subham's cloudinarySign.js for profile_image, leader-only payment_proof, or verified-team ppt_submission.
 */
async function handleSignUserUpload(req, res) {
  const body = await readJsonBody(req);
  let purpose = String(body.purpose || '').trim();
  if (purpose === 'profile_photo') purpose = 'profile_image';

  if (!USER_ALLOWED_UPLOAD_PURPOSES.has(purpose)) {
    throw new AppError(
      'INVALID_UPLOAD_PURPOSE',
      'Participants may only upload profile_image, payment_proof, or ppt_submission.',
      400
    );
  }

  const fileName = String(body.fileName || body.originalFilename || '').trim();
  let mimeType = String(body.mimeType || body.contentType || '').trim().toLowerCase();
  const fileSizeBytes = Number(body.fileSizeBytes ?? body.sizeBytes);

  if (purpose === 'ppt_submission') {
    if (!fileName || !hasValidPptExtension(fileName)) {
      throw new AppError(
        'INVALID_FILE_TYPE',
        'Only .pdf, .ppt, or .pptx presentation files are accepted.',
        400
      );
    }
    if (!Number.isInteger(fileSizeBytes) || fileSizeBytes <= 0 || fileSizeBytes > MAX_PPT_BYTES) {
      throw new AppError(
        'FILE_TOO_LARGE',
        'PPT file size must be between 1 byte and 15 MB (15,728,640 bytes).',
        400
      );
    }
    mimeType = resolvePptMimeType(fileName, mimeType);
  }

  // Enforce role & team state gates before signing
  if (purpose === 'payment_proof') {
    if (!req.user.teamId || !req.user.isLeader) {
      throw new AppError(
        'LEADER_ONLY',
        'Only the team leader can upload payment proof.',
        403
      );
    }
    const teamRows = await query(
      'SELECT stage_status FROM teams WHERE id = ? LIMIT 1',
      [req.user.teamId]
    );
    if (!teamRows.length || teamRows[0].stage_status !== 'OFFLINE_ROUND_SELECTED') {
      throw new AppError(
        'PAYMENT_NOT_REQUIRED_YET',
        'Payment is only required after your team is selected for the Offline Round.',
        403
      );
    }
  }

  if (purpose === 'ppt_submission') {
    if (!req.user.teamId) {
      throw new AppError('TEAM_REQUIRED', 'Join or create a team before uploading a PPT.', 400);
    }
    const limits = await getSiteLimits();
    if (limits.hasRow && !limits.pptSubmissionOpen) {
      throw new AppError(
        'PPT_SUBMISSION_CLOSED',
        'PPT submission window is currently closed.',
        403
      );
    }
  }

  let signed;
  try {
    signed = signCloudinaryUpload({ purpose, mimeType, fileSizeBytes });
  } catch (err) {
    throw new AppError(
      err.code || 'UPLOAD_SIGN_FAILED',
      err.message || 'Could not sign upload request.',
      err.status || 400
    );
  }

  // Track PENDING media asset for Subham's cleanup-media.js
  const baseUrl = (process.env.CLOUDINARY_PUBLIC_BASE_URL || `https://res.cloudinary.com/${signed.cloudName}/`).replace(/\/+$/, '');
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
      mimeType,
      Math.floor(fileSizeBytes),
      req.user.id,
    ]
  );

  // Return both structured params (contract) and flattened fields (frontend cloudinaryUpload.js)
  sendOk(res, {
    ...signed,
    timestamp: signed.params.timestamp,
    folder: signed.params.folder,
    publicId: signed.params.public_id,
    format: signed.params.format,
    transformation: signed.params.transformation,
  });
}

/**
 * Shared loader for dynamic UPI payment QR / checkout info.
 * - leaderOnly = true for GET /api/v1/user/payment/qr (backend contract)
 * - leaderOnly = false for GET /api/v1/payments/checkout-info (frontend PaymentPage.jsx shows leader status to members)
 */
function createPaymentQrHandler({ leaderOnly }) {
  return async (req, res) => {
    if (!req.user.teamId) {
      throw new AppError('TEAM_REQUIRED', 'Create or join a team before accessing payment.', 400);
    }

    const teamRows = await query(
      `SELECT t.id, t.team_code, t.team_name, t.track, t.leader_user_id,
              t.is_roster_locked, t.payment_status, t.stage_status, t.rejection_reason,
              t.amount_expected_inr, t.utr_number, t.payment_submitted_at,
              t.extra_payment_fields_json, l.full_name AS leader_name
       FROM teams t
       INNER JOIN users l ON l.id = t.leader_user_id
       WHERE t.id = ?
       LIMIT 1`,
      [req.user.teamId]
    );

    if (!teamRows.length) {
      throw new AppError('TEAM_NOT_FOUND', 'Team not found.', 404);
    }

    const team = teamRows[0];
    const isLeader = Number(team.leader_user_id) === Number(req.user.id);

    if (leaderOnly && !isLeader) {
      throw new AppError('LEADER_ONLY', 'Only the team leader can fetch the payment QR code.', 403);
    }

    const isEligibleForPayment = team.stage_status === 'OFFLINE_ROUND_SELECTED';
    if (!isEligibleForPayment && team.payment_status === 'UNPAID') {
      throw new AppError(
        'PAYMENT_NOT_REQUIRED_YET',
        'No payment is required for Round 1 or Round 2. Payment unlocks only after your team is selected for the Offline Round.',
        403
      );
    }

    const memberRows = await query(
      `SELECT id, full_name, email, college_name, is_leader
       FROM users
       WHERE team_id = ?
       ORDER BY is_leader DESC, id ASC`,
      [team.id]
    );

    const memberCount = memberRows.length;
    if (memberCount < 1 || memberCount > 5) {
      throw new AppError('INVALID_TEAM_SIZE', 'Team size must be between 1 and 5 members.', 400);
    }

    const paySettings = await getPaymentSettings();
    const feePerPerson =
      team.track === 'HARDWARE'
        ? paySettings.hardwareFeePerPersonInr
        : paySettings.softwareFeePerPersonInr;

    const extraPaymentFields = parsePaymentJsonObject(team.extra_payment_fields_json);
    const creditAmountInr = Math.max(0, Math.floor(Number(extraPaymentFields.paymentCreditInr) || 0));
    const baseTotalAmount = feePerPerson * memberCount;
    const totalAmount = Math.max(0, baseTotalAmount - creditAmountInr);
    const noAdditionalPaymentRequired = totalAmount === 0;
    const upiId = paySettings.upiId;
    const payeeName = paySettings.payeeName;
    let upiUri = null;
    let qrUrl = null;

    if (isLeader && team.payment_status !== 'APPROVED' && totalAmount > 0) {
      if (!upiId) {
        throw new AppError(
          'PAYMENT_QR_UNAVAILABLE',
          'Payment UPI ID is not configured yet. Please contact the organisers.',
          409
        );
      }
      upiUri = buildUpiPaymentUri({
        upiId,
        payeeName,
        amountInr: totalAmount,
        teamCode: team.team_code,
      });
      qrUrl = generateQrDataUri(upiUri);
    }

    sendOk(res, {
      isLeader,
      leaderName: team.leader_name,
      teamId: team.id,
      teamCode: team.team_code,
      teamName: team.team_name,
      track: team.track,
      teamSize: memberCount,
      members: memberRows.map((m) => ({
        id: m.id,
        fullName: m.full_name,
        email: m.email,
        college: m.college_name,
        isLeader: Boolean(m.is_leader),
      })),
      feePerPerson,
      baseTotalAmount,
      creditAmountInr,
      totalAmount,
      fixedAmountInr: totalAmount,
      noAdditionalPaymentRequired,
      qrId: null,
      qrLabel: `${team.track} - Team of ${memberCount}`,
      qrUrl,
      upiUri,
      upiId,
      payeeName,
      stageStatus: team.stage_status,
      paymentStatus: team.payment_status,
      utrNumber: team.utr_number,
      paymentSubmittedAt: team.payment_submitted_at,
      rejectionReason: team.rejection_reason,
      isRosterLocked: Boolean(team.is_roster_locked),
      confirmationEtaText: paySettings.confirmationEtaText,
      instructionsText: paySettings.instructionsText,
      refundPolicyNote: paySettings.refundPolicyNote,
      prePaymentPopupText: paySettings.prePaymentPopupText,
      offlinePaymentEligibilityTitle: paySettings.offlinePaymentEligibilityTitle,
      offlinePaymentEligibilityText: paySettings.offlinePaymentEligibilityText,
      paymentPendingTitle: paySettings.paymentPendingTitle,
      paymentPendingText: paySettings.paymentPendingText,
    });
  };
}

/**
 * POST /api/v1/user/payment  (alias: POST /api/v1/payments/submit)
 * Leader only + Idempotency-Key support + dynamic amount check + roster lock + unique active UTR.
 */
async function handleSubmitPayment(req, res) {
  if (!req.user.teamId || !req.user.isLeader) {
    throw new AppError('LEADER_ONLY', 'Only the team leader can submit payment proof.', 403);
  }

  const body = await readJsonBody(req);
  const idempotencyKeyHeader = String(req.headers['idempotency-key'] || '').trim().slice(0, 64) || null;
  const paymentProofUrl = String(body.paymentProofUrl || body.screenshotUrl || '').trim();
  const paymentProofAssetId = body.paymentProofAssetId ? String(body.paymentProofAssetId).trim() : null;
  const utrNumber = String(body.utrNumber || body.utr || '').trim().toUpperCase();
  const payerAccountHolderName = String(
    body.payerAccountHolderName || body.accountHolderName || ''
  ).trim();
  const expectedTeamSize =
    body.teamSize !== undefined && body.teamSize !== null ? Number(body.teamSize) : null;
  const extraFields =
    body.extraFields && typeof body.extraFields === 'object'
      ? body.extraFields
      : body.extraPaymentFields && typeof body.extraPaymentFields === 'object'
        ? body.extraPaymentFields
        : null;

  const result = await withTransaction(async (conn) => {
    const [teamRows] = await conn.execute(
      `SELECT id, team_code, team_name, track, leader_user_id, payment_status, stage_status,
              idempotency_key, team_size_snapshot, amount_expected_inr, utr_number,
              payer_account_holder_name, payment_proof_url, extra_payment_fields_json,
              payment_submitted_at, rejection_reason
       FROM teams
       WHERE id = ?
       LIMIT 1
       FOR UPDATE`,
      [req.user.teamId]
    );

    if (!teamRows.length) {
      throw new AppError('TEAM_NOT_FOUND', 'Team not found.', 404);
    }

    const team = teamRows[0];
    if (Number(team.leader_user_id) !== Number(req.user.id)) {
      throw new AppError('LEADER_ONLY', 'Only the team leader can submit payment proof.', 403);
    }

    // Idempotent replay check
    if (idempotencyKeyHeader && team.idempotency_key === idempotencyKeyHeader) {
      return {
        teamId: team.id,
        teamCode: team.team_code,
        paymentStatus: team.payment_status,
        stageStatus: team.stage_status,
        teamSizeSnapshot: team.team_size_snapshot,
        amountExpectedInr: team.amount_expected_inr,
        utrNumber: team.utr_number,
        isRosterLocked: true,
        idempotentReplay: true,
      };
    }

    if (team.stage_status !== 'OFFLINE_ROUND_SELECTED') {
      throw new AppError(
        'PAYMENT_NOT_REQUIRED_YET',
        'Payment is only required after your team is selected for the Offline Round.',
        403
      );
    }
    if (team.payment_status === 'APPROVED') {
      throw new AppError('ALREADY_PAID', 'Your team payment has already been approved.', 409);
    }
    if (team.payment_status === 'PENDING_VERIFICATION') {
      throw new AppError(
        'PAYMENT_PENDING',
        'A payment proof is already pending verification for your team.',
        409
      );
    }

    // Count members inside transaction so roster changes mid-payment are caught
    const [countRows] = await conn.execute(
      'SELECT COUNT(*) AS cnt FROM users WHERE team_id = ?',
      [team.id]
    );
    const memberCount = Number(countRows[0]?.cnt || 0);
    if (memberCount < 1 || memberCount > 5) {
      throw new AppError('INVALID_TEAM_SIZE', 'Team size must be between 1 and 5 members.', 400);
    }

    if (expectedTeamSize !== null && expectedTeamSize !== memberCount) {
      throw new AppError(
        'TEAM_SIZE_CHANGED',
        `Your team size changed to ${memberCount} members. Please reload the QR code matching your updated team size before submitting.`,
        409,
        { currentTeamSize: memberCount }
      );
    }

    const paySettings = await getPaymentSettings(conn);
    const prevExtra = parsePaymentJsonObject(team.extra_payment_fields_json);
    const creditAmountInr = Math.max(0, Math.floor(Number(prevExtra.paymentCreditInr) || 0));

    const feePerPerson =
      team.track === 'HARDWARE'
        ? paySettings.hardwareFeePerPersonInr
        : paySettings.softwareFeePerPersonInr;
    const baseAmountInr = feePerPerson * memberCount;
    const expectedAmountInr = Math.max(0, baseAmountInr - creditAmountInr);
    const noAdditionalPayment = expectedAmountInr === 0;

    if (!noAdditionalPayment) {
      if (!paySettings.upiId) {
        throw new AppError(
          'PAYMENT_QR_UNAVAILABLE',
          'Payment UPI ID is not configured yet. Please contact the organisers.',
          409
        );
      }
      if (!paymentProofUrl || !isValidCloudinaryUrl(paymentProofUrl)) {
        throw new AppError(
          'INVALID_PAYMENT_PROOF',
          'A valid Cloudinary payment screenshot URL is required.',
          400
        );
      }
      if (!utrNumber || utrNumber.length < 4 || utrNumber.length > 64) {
        throw new AppError(
          'INVALID_UTR',
          'A valid UTR / transaction ID (4–64 characters) is required.',
          400
        );
      }
      if (!payerAccountHolderName || payerAccountHolderName.length > 160) {
        throw new AppError(
          'INVALID_ACCOUNT_HOLDER',
          'Payer bank account holder name is required (max 160 characters).',
          400
        );
      }
    }

    const paymentHistory = Array.isArray(prevExtra.paymentHistory) ? [...prevExtra.paymentHistory] : [];
    if (
      team.payment_status === 'REJECTED' &&
      (team.utr_number || team.payment_proof_url || prevExtra.noAdditionalPayment)
    ) {
      paymentHistory.push({
        attemptNumber: paymentHistory.length + 1,
        previousStatus: 'REJECTED',
        eventType: 'REJECTED_BEFORE_RESUBMIT',
        utr: team.utr_number || null,
        accountHolderName: team.payer_account_holder_name || null,
        amount: team.amount_expected_inr ?? 0,
        baseAmountInr: prevExtra.baseAmountInr ?? team.amount_expected_inr ?? 0,
        creditAppliedInr: prevExtra.paymentCreditInr ?? 0,
        noAdditionalPayment: Boolean(prevExtra.noAdditionalPayment),
        teamSizeSnapshot: team.team_size_snapshot || memberCount,
        paymentProofUrl: team.payment_proof_url || null,
        submittedAt: team.payment_submitted_at || null,
        archivedAt: new Date().toISOString(),
        reason: team.rejection_reason || 'Previous payment rejected.',
      });
    }

    const nextExtra = {
      ...prevExtra,
      ...(extraFields || {}),
      paymentCreditInr: creditAmountInr,
      baseAmountInr,
      netPayableInr: expectedAmountInr,
      noAdditionalPayment,
      paymentHistory,
    };

    try {
      await conn.execute(
        `UPDATE teams
         SET is_roster_locked = 1,
             assigned_qr_id = NULL,
             payment_status = 'PENDING_VERIFICATION',
             idempotency_key = ?,
             team_size_snapshot = ?,
             amount_expected_inr = ?,
             utr_number = ?,
             payer_account_holder_name = ?,
             payment_proof_url = ?,
             payment_proof_asset_id = ?,
             extra_payment_fields_json = ?,
             payment_submitted_at = UTC_TIMESTAMP(),
             rejection_reason = NULL
         WHERE id = ?`,
        [
          idempotencyKeyHeader,
          memberCount,
          expectedAmountInr,
          noAdditionalPayment ? null : utrNumber,
          noAdditionalPayment ? null : payerAccountHolderName,
          noAdditionalPayment ? null : paymentProofUrl,
          noAdditionalPayment ? null : paymentProofAssetId,
          JSON.stringify(nextExtra),
          team.id,
        ]
      );
    } catch (err) {
      if (err?.code === 'ER_DUP_ENTRY') {
        const msg = String(err.sqlMessage || '');
        if (msg.includes('uq_teams_active_utr') || msg.includes('active_utr_guard')) {
          throw new AppError(
            'DUPLICATE_UTR',
            'This UTR / transaction ID has already been used by another team.',
            409
          );
        }
        if (msg.includes('idempotency_key')) {
          throw new AppError(
            'DUPLICATE_IDEMPOTENCY_KEY',
            'This Idempotency-Key was already used for another payment.',
            409
          );
        }
      }
      throw err;
    }

    if (!noAdditionalPayment && paymentProofAssetId) {
      await markMediaAttached(conn, paymentProofAssetId, req.user.id);
    }

    return {
      teamId: team.id,
      teamCode: team.team_code,
      paymentStatus: 'PENDING_VERIFICATION',
      stageStatus: team.stage_status,
      teamSizeSnapshot: memberCount,
      baseAmountInr,
      creditAmountInr,
      amountExpectedInr: expectedAmountInr,
      noAdditionalPayment,
      utrNumber: noAdditionalPayment ? null : utrNumber,
      isRosterLocked: true,
    };
  });

  sendOk(res, result);
}

/**
 * GET /api/v1/user/ppt  (alias: GET /api/v1/submissions/ppt)
 */
async function handleGetPpt(req, res) {
  if (!req.user.teamId) {
    sendOk(res, null);
    return;
  }

  const rows = await query(
    `SELECT id, team_id, file_url, file_asset_id, original_filename, mime_type,
            file_size_bytes, declared_page_count, submitted_by, submitted_at, updated_at
     FROM ppt_submissions
     WHERE team_id = ?
     LIMIT 1`,
    [req.user.teamId]
  );

  if (!rows.length) {
    sendOk(res, null);
    return;
  }

  const r = rows[0];
  sendOk(res, {
    id: r.id,
    teamId: r.team_id,
    fileUrl: r.file_url,
    fileAssetId: r.file_asset_id,
    originalFilename: r.original_filename,
    fileName: r.original_filename,
    mimeType: r.mime_type,
    fileSizeBytes: r.file_size_bytes,
    pageCount: r.declared_page_count,
    declaredPageCount: r.declared_page_count,
    submittedBy: r.submitted_by,
    submittedAt: r.submitted_at,
    updatedAt: r.updated_at,
  });
}

/**
 * POST /api/v1/user/ppt  (alias: POST /api/v1/submissions/ppt)
 * Requires payment_status === 'APPROVED' and ppt_submission_open === 1.
 * Enforces <= 15 MB, 1..6 declared pages, .pdf/.ppt/.pptx, and transitions stage_status to FIRST_ROUND.
 */
async function handleSubmitPpt(req, res) {
  if (!req.user.teamId) {
    throw new AppError('TEAM_REQUIRED', 'Join or create a team before submitting a PPT.', 400);
  }

  const body = await readJsonBody(req);
  const fileUrl = String(body.fileUrl || '').trim();
  const fileAssetId = body.fileAssetId ? String(body.fileAssetId).trim() : null;
  const originalFilename = String(body.originalFilename || body.fileName || '').trim();
  const mimeType = resolvePptMimeType(originalFilename, body.mimeType);
  const fileSizeBytes = Number(body.fileSizeBytes);

  if (!fileUrl || !isValidCloudinaryUrl(fileUrl)) {
    throw new AppError(
      'INVALID_FILE_URL',
      'PPT file URL must be a valid Cloudinary URL.',
      400
    );
  }
  if (!originalFilename || originalFilename.length > 255 || !hasValidPptExtension(originalFilename)) {
    throw new AppError(
      'INVALID_FILE_TYPE',
      'Only .pdf, .ppt, or .pptx presentation files are accepted.',
      400
    );
  }
  if (!ALLOWED_PPT_MIMES.has(mimeType)) {
    throw new AppError(
      'INVALID_FILE_TYPE',
      'Invalid MIME type. Accepted formats: PDF, PPT, PPTX.',
      400
    );
  }
  if (!Number.isInteger(fileSizeBytes) || fileSizeBytes <= 0 || fileSizeBytes > MAX_PPT_BYTES) {
    throw new AppError(
      'FILE_TOO_LARGE',
      'PPT file size must be between 1 byte and 15 MB (15,728,640 bytes).',
      400
    );
  }

  // Verify actual file size, format signature, and slide/page count BEFORE opening DB transaction
  const { pageCount: detectedPageCount, actualFileSizeBytes } = await inspectPresentationFromUrl({
    fileUrl,
    fileName: originalFilename,
    mimeType,
    maxBytes: MAX_PPT_BYTES,
    maxPages: MAX_PPT_PAGES,
  });

  const saved = await withTransaction(async (conn) => {
    const limits = await getSiteLimits(conn);
    if (limits.hasRow && !limits.pptSubmissionOpen) {
      throw new AppError(
        'PPT_SUBMISSION_CLOSED',
        'The PPT submission window is currently closed.',
        403
      );
    }
    if (limits.pptSubmissionDeadline && new Date(limits.pptSubmissionDeadline).getTime() < Date.now()) {
      throw new AppError(
        'PPT_DEADLINE_PASSED',
        'The PPT submission deadline has passed.',
        403
      );
    }

    const [teamRows] = await conn.execute(
      `SELECT t.id, t.team_code, t.team_name, t.payment_status, t.stage_status,
              l.email AS leader_email
       FROM teams t
       INNER JOIN users l ON l.id = t.leader_user_id
       WHERE t.id = ?
       LIMIT 1
       FOR UPDATE`,
      [req.user.teamId]
    );

    if (!teamRows.length) {
      throw new AppError('TEAM_NOT_FOUND', 'Team not found.', 404);
    }

    const team = teamRows[0];

    await conn.execute(
      `INSERT INTO ppt_submissions (
         team_id, file_url, file_asset_id, original_filename, mime_type,
         file_size_bytes, declared_page_count, submitted_by
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         file_url = VALUES(file_url),
         file_asset_id = VALUES(file_asset_id),
         original_filename = VALUES(original_filename),
         mime_type = VALUES(mime_type),
         file_size_bytes = VALUES(file_size_bytes),
         declared_page_count = VALUES(declared_page_count),
         submitted_by = VALUES(submitted_by),
         updated_at = UTC_TIMESTAMP()`,
      [
        team.id,
        fileUrl,
        fileAssetId,
        originalFilename,
        mimeType,
        actualFileSizeBytes,
        detectedPageCount,
        req.user.id,
      ]
    );

    const nextStage =
      team.stage_status === 'ONBOARDING' || team.stage_status === 'REGISTERED'
        ? 'FIRST_ROUND'
        : team.stage_status;

    // Automatically and permanently lock team roster upon PPT submission
    await conn.execute(
      'UPDATE teams SET is_roster_locked = 1, stage_status = ? WHERE id = ?',
      [nextStage, team.id]
    );

    await reconcileReferralsForTeamLock(conn, { teamId: team.id, locked: true });
    await markMediaAttached(conn, fileAssetId, req.user.id);

    const [pptRows] = await conn.execute(
      'SELECT id, submitted_at, updated_at FROM ppt_submissions WHERE team_id = ? LIMIT 1',
      [team.id]
    );

    return {
      id: pptRows[0].id,
      teamId: team.id,
      teamCode: team.team_code,
      teamName: team.team_name,
      leaderEmail: team.leader_email,
      fileUrl,
      fileAssetId,
      originalFilename,
      fileName: originalFilename,
      mimeType,
      fileSizeBytes: actualFileSizeBytes,
      pageCount: detectedPageCount,
      declaredPageCount: detectedPageCount,
      stageStatus: nextStage,
      isRosterLocked: true,
      submittedAt: pptRows[0].submitted_at,
      updatedAt: pptRows[0].updated_at,
    };
  });

  // Non-blocking confirmation email after DB commit
  const recipients = new Set([saved.leaderEmail, req.user.email].filter(Boolean));
  for (const to of recipients) {
    void sendPptReceivedEmail({
      to,
      teamName: saved.teamName,
      teamCode: saved.teamCode,
      originalFilename: saved.originalFilename,
    });
  }

  const { leaderEmail: _omit, ...responsePayload } = saved;
  sendOk(res, responsePayload, null, 201);
}

/**
 * Register all Participant (USER) Portal routes.
 * @param {ReturnType<import('../../router.js').createRouter>} router
 */

/**
 * PUT /api/v1/user/team/name
 * Allows the team leader to rename the team before the roster is locked.
 */
async function handleRenameTeam(req, res) {
  const body = await readJsonBody(req);
  const nextName = String(body.teamName || body.name || '').trim();

  if (!nextName || nextName.length > 120) {
    throw new AppError('INVALID_TEAM_NAME', 'Team name is required (max 120 characters).', 400);
  }

  await withTransaction(async (conn) => {
    const [uRows] = await conn.execute(
      'SELECT team_id FROM users WHERE id = ? LIMIT 1 FOR UPDATE',
      [req.user.id]
    );
    const teamId = uRows[0]?.team_id;
    if (!teamId) {
      throw new AppError('TEAM_NOT_FOUND', 'You are not part of a team.', 404);
    }

    const [tRows] = await conn.execute(
      'SELECT id, team_name, leader_user_id, is_roster_locked FROM teams WHERE id = ? LIMIT 1 FOR UPDATE',
      [teamId]
    );
    if (!tRows.length) {
      throw new AppError('TEAM_NOT_FOUND', 'Team not found.', 404);
    }
    const team = tRows[0];

    if (Number(team.leader_user_id) !== Number(req.user.id)) {
      throw new AppError('LEADER_ONLY', 'Only the team leader can rename the team.', 403);
    }
    if (team.is_roster_locked) {
      throw new AppError(
        'TEAM_LOCKED',
        'Team name cannot be changed after the team roster is locked.',
        409
      );
    }

    const [dupRows] = await conn.execute(
      'SELECT id FROM teams WHERE LOWER(team_name) = LOWER(?) AND id <> ? LIMIT 1',
      [nextName, team.id]
    );
    if (dupRows.length) {
      throw new AppError('TEAM_NAME_TAKEN', 'Another team already uses that name.', 409);
    }

    await conn.execute('UPDATE teams SET team_name = ? WHERE id = ?', [nextName, team.id]);
  });

  const payload = await buildUserPortalPayload(req.user.id);
  sendOk(res, payload);
}

/**
 * GET /api/v1/user/referrals
 */
async function handleGetUserReferrals(req, res) {
  const payload = await buildUserReferralDashboard(req.user.id);
  sendOk(res, payload);
}

export function registerUserPortalModule(router) {
  const userGuards = [requireAuth, requireRole('USER'), requireVerifiedUser];
  const userMutateGuards = [...userGuards, requireCsrf];
  const paymentLimiter = rateLimit({ key: 'user:payment', windowMs: 15 * 60 * 1000, max: 15 });
  const uploadSignLimiter = rateLimit({ key: 'user:upload_sign', windowMs: 15 * 60 * 1000, max: 30 });

  // Profile & Dynamic Team-Status Dashboard
  router.get('/api/v1/user/me', ...userGuards, handleGetMe);
  router.get('/api/v1/user/dashboard', ...userGuards, handleGetMe);
  router.put('/api/v1/user/profile', ...userMutateGuards, handleUpdateProfile);
  router.put('/api/v1/user/profile/socials', ...userMutateGuards, handleUpdateSocials);

  // Onboarding completion (contract + OnboardingWizard alias)
  router.post('/api/v1/user/onboarding/complete', ...userMutateGuards, handleCompleteOnboarding);
  router.post('/api/v1/user/onboarding', ...userMutateGuards, handleCompleteOnboarding);

  // Team creation, lookup, join, and roster management
  router.post('/api/v1/user/team/create', ...userMutateGuards, handleCreateTeam);
  router.post('/api/v1/teams', ...userMutateGuards, handleCreateTeam);
  router.get('/api/v1/teams/lookup', ...userGuards, handleUserTeamLookup);
  router.post('/api/v1/user/team/join', ...userMutateGuards, handleJoinTeam);
  router.post('/api/v1/teams/join', ...userMutateGuards, handleJoinTeam);
  router.post('/api/v1/user/team/leave', ...userMutateGuards, handleLeaveTeam);
  router.post('/api/v1/teams/leave', ...userMutateGuards, handleLeaveTeam);
  router.post('/api/v1/teams/members/:memberId/remove', ...userMutateGuards, handleRemoveTeamMember);
  router.post('/api/v1/user/team/lock', ...userMutateGuards, handleLockTeam);
  router.post('/api/v1/teams/lock', ...userMutateGuards, handleLockTeam);
  router.put('/api/v1/user/team/name', ...userMutateGuards, handleRenameTeam);
  router.patch('/api/v1/user/team/name', ...userMutateGuards, handleRenameTeam);

  // Signed Cloudinary uploads (profile_image, payment_proof, ppt_submission)
  router.post('/api/v1/user/uploads/sign', ...userMutateGuards, uploadSignLimiter, handleSignUserUpload);

  // Leader Payment QR & Submission (contract + PaymentPage aliases)
  router.get('/api/v1/user/payment/qr', ...userGuards, createPaymentQrHandler({ leaderOnly: true }));
  router.get('/api/v1/payments/checkout-info', ...userGuards, createPaymentQrHandler({ leaderOnly: false }));
  router.post('/api/v1/user/payment', ...userMutateGuards, paymentLimiter, handleSubmitPayment);
  router.post('/api/v1/payments/submit', ...userMutateGuards, paymentLimiter, handleSubmitPayment);

  // Round Progression (Steps 4, 5, 6) & Final Leaderboard
  router.get('/api/v1/user/round-stage', ...userGuards, async (req, res) => {
    const payload = await getUserRoundStagePayload(req.user.id);
    sendOk(res, payload);
  });

  // PPT Submission (contract + SubmitPptPage aliases)
  router.get('/api/v1/user/ppt', ...userGuards, handleGetPpt);
  router.get('/api/v1/submissions/ppt', ...userGuards, handleGetPpt);
  router.post('/api/v1/user/ppt', ...userMutateGuards, handleSubmitPpt);
  router.post('/api/v1/submissions/ppt', ...userMutateGuards, handleSubmitPpt);
}