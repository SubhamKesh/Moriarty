import { query, withTransaction } from '../../core/db.js';
import { AppError, readJsonBody, sendOk } from '../../core/http.js';
import { sendRoundStageEmail } from '../../core/emailService.js';
import {
  assertOptionalHttpUrl,
  logAdminAudit,
  parsePagination,
  parsePositiveInt,
  sanitizeCsvCell,
} from '../adminCms/adminCms.helpers.js';
import { getRoundProgressionSettings } from '../userPortal/userPortalService.js';

const ROUND_STAGE_TARGETS = new Set([
  'SECOND_ROUND_SELECTED',
  'SECOND_ROUND_NOT_SELECTED',
  'OFFLINE_ROUND_SELECTED',
  'OFFLINE_ROUND_NOT_SELECTED',
]);

function normalizeStageStatus(raw) {
  const value = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (value === 'NOT_SELECTED') return 'SECOND_ROUND_NOT_SELECTED';
  return value;
}

function resolveStageCustomMessage(settings, stageStatus) {
  if (!settings) return null;
  switch (stageStatus) {
    case 'SECOND_ROUND_SELECTED':
      return settings.round2SelectedMessage;
    case 'SECOND_ROUND_NOT_SELECTED':
      return settings.round2NotSelectedMessage;
    case 'OFFLINE_ROUND_SELECTED':
      return settings.offlineSelectedMessage;
    case 'OFFLINE_ROUND_NOT_SELECTED':
      return settings.offlineNotSelectedMessage;
    default:
      return null;
  }
}

function mapJudgeRef(r) {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    resourceUrl: r.resource_url,
    fileUrl: r.resource_url,
    resourceAssetId: r.resource_asset_id,
    sortOrder: r.sort_order,
    isVisible: Boolean(r.is_visible),
    createdAt: r.created_at,
  };
}

function mapPptScore(r) {
  return {
    id: r.submission_id,
    submissionId: r.submission_id,
    teamId: r.team_id,
    fileUrl: r.file_url,
    originalFilename: r.original_filename,
    declaredPageCount: r.declared_page_count,
    submittedAt: r.submitted_at,
    teamCode: r.team_code,
    teamName: r.team_name,
    track: r.track,
    stageStatus: r.stage_status,
    roundStage: r.stage_status,
    judgesCount: Number(r.judge_count || 0),
    judgeCount: Number(r.judge_count || 0),
    avgScore: r.avg_score !== null && r.avg_score !== undefined ? Number(r.avg_score) : null,
    totalScore: r.total_score !== null && r.total_score !== undefined ? Number(r.total_score) : null,
  };
}

function dispatchStageEmailAsync(teamId, { recipients, teamName, teamCode, stageStatus, customMessage = null }) {
  if (!recipients.length) return;
  Promise.resolve()
    .then(() =>
      sendRoundStageEmail({
        to: recipients.join(', '),
        teamName,
        teamCode,
        stageStatus,
        customMessage,
      })
    )
    .then((result) =>
      query(
        `UPDATE teams SET last_status_email_status = ?, last_status_email_sent_at = IF(? = 'SENT', UTC_TIMESTAMP(), last_status_email_sent_at) WHERE id = ?`,
        [result.sent ? 'SENT' : 'FAILED', result.sent ? 'SENT' : 'FAILED', teamId]
      )
    )
    .catch(() => query(`UPDATE teams SET last_status_email_status = 'FAILED' WHERE id = ?`, [teamId]));
}

export async function handleListJudgeReferences(req, res) {
  const rows = await query(`SELECT * FROM judge_references ORDER BY sort_order ASC, id ASC`);
  return sendOk(res, rows.map(mapJudgeRef));
}

export async function handleCreateJudgeReference(req, res) {
  const b = await readJsonBody(req);
  const resourceUrl = assertOptionalHttpUrl(b.resourceUrl ?? b.fileUrl, 'resourceUrl');
  if (!b.title?.trim() || !resourceUrl) {
    throw new AppError('VALIDATION_ERROR', 'title and resourceUrl are required.', 400);
  }

  const id = await withTransaction(async (conn) => {
    const [r] = await conn.execute(
      `INSERT INTO judge_references (title, description, resource_url, resource_asset_id, sort_order, is_visible, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        b.title.trim(), b.description || null, resourceUrl, b.resourceAssetId || null,
        Number.isInteger(b.sortOrder) ? b.sortOrder : 0, b.isVisible === false ? 0 : 1, req.user.id,
      ]
    );
    await logAdminAudit(conn, req, { sectionKey: 'site_settings', action: 'CREATE_JUDGE_REF', entityId: r.insertId });
    return r.insertId;
  });

  return sendOk(res, { id }, null, 201);
}

export async function handleUpdateJudgeReference(req, res) {
  const id = parsePositiveInt(req.params.id, 'id');
  const b = await readJsonBody(req);
  const existing = await query(`SELECT * FROM judge_references WHERE id = ? LIMIT 1`, [id]);
  if (!existing.length) throw new AppError('NOT_FOUND', 'Judge reference not found.', 404);
  const prev = existing[0];

  const rawUrl = b.resourceUrl !== undefined ? b.resourceUrl : b.fileUrl;

  await withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE judge_references
       SET title = ?, description = ?, resource_url = ?, resource_asset_id = ?, sort_order = ?, is_visible = ?
       WHERE id = ?`,
      [
        b.title?.trim() || prev.title,
        b.description !== undefined ? b.description : prev.description,
        rawUrl !== undefined ? assertOptionalHttpUrl(rawUrl, 'resourceUrl') : prev.resource_url,
        b.resourceAssetId !== undefined ? b.resourceAssetId : prev.resource_asset_id,
        Number.isInteger(b.sortOrder) ? b.sortOrder : prev.sort_order,
        b.isVisible !== undefined ? (b.isVisible ? 1 : 0) : prev.is_visible,
        id,
      ]
    );
    await logAdminAudit(conn, req, { sectionKey: 'site_settings', action: 'UPDATE_JUDGE_REF', entityId: id });
  });

  return sendOk(res, { id });
}

export async function handleDeleteJudgeReference(req, res) {
  const id = parsePositiveInt(req.params.id, 'id');
  const existing = await query(`SELECT * FROM judge_references WHERE id = ? LIMIT 1`, [id]);
  if (!existing.length) throw new AppError('NOT_FOUND', 'Judge reference not found.', 404);

  await withTransaction(async (conn) => {
    await conn.execute(`DELETE FROM judge_references WHERE id = ?`, [id]);
    await logAdminAudit(conn, req, { sectionKey: 'site_settings', action: 'DELETE_JUDGE_REF', entityId: id });
  });

  return sendOk(res, { deletedId: id });
}

export async function handleGetPptScores(req, res) {
  const format = typeof req.query.format === 'string' ? req.query.format.trim().toLowerCase() : 'json';
  const baseSql = `
    SELECT p.id AS submission_id, p.team_id, p.file_url, p.original_filename, p.declared_page_count, p.submitted_at,
           t.team_code, t.team_name, t.track, t.stage_status,
           COUNT(js.id) AS judge_count,
           ROUND(AVG(js.score), 2) AS avg_score,
           SUM(js.score) AS total_score
    FROM ppt_submissions p
    INNER JOIN teams t ON t.id = p.team_id
    LEFT JOIN judge_scores js ON js.submission_id = p.id
    GROUP BY p.id, t.id
    ORDER BY avg_score DESC, p.submitted_at ASC
  `;

  if (format === 'csv') {
    const rows = await query(baseSql);
    const headers = ['Submission ID', 'Team Code', 'Team Name', 'Track', 'Stage', 'Pages', 'Judges Scored', 'Avg Score', 'Total Score', 'File URL'];
    const lines = [
      headers.map(sanitizeCsvCell).join(','),
      ...rows.map((r) =>
        [r.submission_id, r.team_code, r.team_name, r.track, r.stage_status, r.declared_page_count, r.judge_count, r.avg_score, r.total_score, r.file_url]
          .map(sanitizeCsvCell)
          .join(',')
      ),
    ];
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="moriarty_ppt_scores.csv"',
    });
    res.end(lines.join('\n'));
    return;
  }

  const { page, limit, offset } = parsePagination(req.query, 25, 100);
  const safeLimit = Math.max(1, Math.floor(limit));
  const safeOffset = Math.max(0, Math.floor(offset));
  const [countRows, rows] = await Promise.all([
    query(`SELECT COUNT(*) AS total FROM ppt_submissions`),
    query(`${baseSql} LIMIT ${safeLimit} OFFSET ${safeOffset}`),
  ]);

  const total = Number(countRows[0]?.total || 0);
  return sendOk(res, rows.map(mapPptScore), { page, limit, total, totalPages: Math.ceil(total / limit) });
}

export async function handleUpdateTeamStage(req, res) {
  const teamId = parsePositiveInt(req.params.teamId, 'teamId');
  const b = await readJsonBody(req);
  const stageStatus = normalizeStageStatus(b.stageStatus ?? b.roundStage);

  if (!ROUND_STAGE_TARGETS.has(stageStatus)) {
    throw new AppError('VALIDATION_ERROR', 'stageStatus must be SECOND_ROUND_SELECTED, SECOND_ROUND_NOT_SELECTED, OFFLINE_ROUND_SELECTED, or OFFLINE_ROUND_NOT_SELECTED.', 400);
  }

  const emailContext = await withTransaction(async (conn) => {
    const [rows] = await conn.execute(`SELECT * FROM teams WHERE id = ? FOR UPDATE`, [teamId]);
    if (!rows.length) throw new AppError('NOT_FOUND', 'Team not found.', 404);
    const team = rows[0];

    await conn.execute(`UPDATE teams SET stage_status = ? WHERE id = ?`, [stageStatus, teamId]);
    await logAdminAudit(conn, req, {
      sectionKey: 'registrations',
      action: 'UPDATE_TEAM_STAGE',
      entityId: teamId,
      beforeSnapshot: { stageStatus: team.stage_status },
      afterSnapshot: { stageStatus },
    });

    const [members] = await conn.execute(`SELECT email FROM users WHERE team_id = ?`, [teamId]);
    return {
      recipients: members.map((m) => m.email),
      teamName: team.team_name,
      teamCode: team.team_code,
      stageStatus,
    };
  });

  if (b.notifyByEmail !== false) {
    const roundSettings = await getRoundProgressionSettings();
    dispatchStageEmailAsync(teamId, {
      ...emailContext,
      customMessage: resolveStageCustomMessage(roundSettings, stageStatus),
    });
  }

  return sendOk(res, { teamId, stageStatus });
}

export async function handleBulkAdvanceRounds(req, res) {
  const b = await readJsonBody(req);
  const stageStatus = normalizeStageStatus(b.stageStatus ?? b.roundStage);
  if (!ROUND_STAGE_TARGETS.has(stageStatus)) {
    throw new AppError('VALIDATION_ERROR', 'stageStatus must be SECOND_ROUND_SELECTED, SECOND_ROUND_NOT_SELECTED, OFFLINE_ROUND_SELECTED, or OFFLINE_ROUND_NOT_SELECTED.', 400);
  }
  if (!Array.isArray(b.teamIds) || b.teamIds.length === 0) {
    throw new AppError('VALIDATION_ERROR', 'teamIds must be a non-empty array of team IDs.', 400);
  }

  const uniqueTeamIds = [...new Set(b.teamIds.map((id) => parsePositiveInt(id, 'teamIds[]')))];
  const notifyByEmail = b.notifyByEmail !== false;

  const emailBatch = await withTransaction(async (conn) => {
    const contexts = [];
    for (const teamId of uniqueTeamIds) {
      const [rows] = await conn.execute(`SELECT * FROM teams WHERE id = ? FOR UPDATE`, [teamId]);
      if (!rows.length) {
        throw new AppError('NOT_FOUND', `Team #${teamId} not found.`, 404);
      }
      const team = rows[0];
      await conn.execute(`UPDATE teams SET stage_status = ? WHERE id = ?`, [stageStatus, teamId]);
      await logAdminAudit(conn, req, {
        sectionKey: 'registrations',
        action: 'UPDATE_TEAM_STAGE',
        entityId: teamId,
        beforeSnapshot: { stageStatus: team.stage_status },
        afterSnapshot: { stageStatus },
      });

      const [members] = await conn.execute(`SELECT email FROM users WHERE team_id = ?`, [teamId]);
      contexts.push({
        teamId,
        recipients: members.map((m) => m.email),
        teamName: team.team_name,
        teamCode: team.team_code,
        stageStatus,
      });
    }
    return contexts;
  });

  if (notifyByEmail) {
    const roundSettings = await getRoundProgressionSettings();
    const customMessage = resolveStageCustomMessage(roundSettings, stageStatus);
    for (const ctx of emailBatch) {
      dispatchStageEmailAsync(ctx.teamId, { ...ctx, customMessage });
    }
  }

  return sendOk(res, {
    updatedCount: uniqueTeamIds.length,
    teamIds: uniqueTeamIds,
    stageStatus,
    emailsQueued: notifyByEmail ? emailBatch.filter((c) => c.recipients.length > 0).length : 0,
  });
}

export async function handleDeletePptSubmission(req, res) {
  const teamId = parsePositiveInt(req.params.teamId, 'teamId');

  const deleted = await withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      `SELECT p.id, p.team_id, p.original_filename, t.team_code, t.team_name, t.stage_status
       FROM ppt_submissions p
       INNER JOIN teams t ON t.id = p.team_id
       WHERE p.team_id = ?
       LIMIT 1 FOR UPDATE`,
      [teamId]
    );
    if (!rows.length) {
      throw new AppError('NOT_FOUND', 'PPT submission not found for this team.', 404);
    }
    const sub = rows[0];

    await conn.execute(`DELETE FROM ppt_submissions WHERE id = ?`, [sub.id]);
    await conn.execute(
      `UPDATE teams
       SET stage_status = 'REGISTERED'
       WHERE id = ? AND stage_status IN ('FIRST_ROUND', 'SECOND_ROUND_SELECTED', 'SECOND_ROUND_NOT_SELECTED')`,
      [teamId]
    );

    await logAdminAudit(conn, req, {
      sectionKey: 'site_settings',
      action: 'DELETE_PPT_SUBMISSION',
      entityId: sub.id,
      beforeSnapshot: {
        teamId: sub.team_id,
        teamCode: sub.team_code,
        teamName: sub.team_name,
        filename: sub.original_filename,
        previousStage: sub.stage_status,
      },
    });

    return { deletedSubmissionId: sub.id, teamId: sub.team_id, teamCode: sub.team_code };
  });

  return sendOk(res, deleted);
}
