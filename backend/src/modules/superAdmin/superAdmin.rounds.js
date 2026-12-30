import { query, withTransaction } from '../../core/db.js';
import { AppError, readJsonBody, sendOk } from '../../core/http.js';
import { sendFinalResultEmail } from '../../core/emailService.js';
import {
  assertOptionalHttpUrl,
  logAdminAudit,
  sanitizeCsvCell,
} from '../adminCms/adminCms.helpers.js';
import { getRoundProgressionSettings } from '../userPortal/userPortalService.js';

/**
 * Minimal RFC-4180 CSV parser supporting quoted fields and escaped double quotes.
 */
function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  const normalized = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((v) => v !== '')) rows.push(row);
  }
  return rows;
}

/**
 * Dispatches automated Step 6 Final Result emails in the background to all ranked teams.
 */
async function dispatchFinalResultEmailsAsync(settings) {
  try {
    const rankedTeams = await query(
      `SELECT fl.team_id, fl.track, fl.final_rank, fl.final_score,
              t.team_code, t.team_name
       FROM final_leaderboard fl
       INNER JOIN teams t ON t.id = fl.team_id
       ORDER BY fl.track ASC, fl.final_rank ASC`
    );

    for (const row of rankedTeams) {
      const members = await query('SELECT email FROM users WHERE team_id = ?', [row.team_id]);
      const recipients = members.map((m) => m.email).filter(Boolean);
      if (!recipients.length) continue;

      const rank = Number(row.final_rank);
      let customTitle = `Final Results Published — Rank #${rank} (${row.track})`;
      let customMessage = settings.finalNotSelectedMessage;

      if (rank === 1) {
        customTitle = settings.finalRank1CongratsTitle;
        customMessage = settings.finalRank1CongratsMessage;
      } else if (rank === 2) {
        customTitle = settings.finalRank2CongratsTitle;
        customMessage = settings.finalRank2CongratsMessage;
      } else if (rank === 3) {
        customTitle = settings.finalRank3CongratsTitle;
        customMessage = settings.finalRank3CongratsMessage;
      }

      await sendFinalResultEmail({
        to: recipients.join(', '),
        teamName: row.team_name,
        teamCode: row.team_code,
        track: row.track,
        rank,
        score: Number(row.final_score),
        customTitle,
        customMessage,
      });
    }
  } catch (err) {
    console.error('[superAdmin.rounds] Failed dispatching final result emails:', err?.message || err);
  }
}

/**
 * GET /api/v1/superadmin/round-progression
 */
export async function handleGetRoundProgression(_req, res) {
  const [settings, leaderboardRows, roundTeams] = await Promise.all([
    getRoundProgressionSettings(),
    query(
      `SELECT fl.id, fl.team_id, fl.track, fl.final_rank, fl.final_score, fl.remarks, fl.updated_at,
              t.team_code, t.team_name, t.stage_status
       FROM final_leaderboard fl
       INNER JOIN teams t ON t.id = fl.team_id
       ORDER BY fl.track ASC, fl.final_rank ASC, fl.final_score DESC, t.id ASC`
    ),
    query(
      `SELECT t.id, t.team_code, t.team_name, t.track, t.stage_status,
              (SELECT COUNT(*) FROM users u WHERE u.team_id = t.id) AS member_count
       FROM teams t
       WHERE t.stage_status IN (
         'SECOND_ROUND_SELECTED',
         'OFFLINE_ROUND_SELECTED',
         'OFFLINE_ROUND_NOT_SELECTED'
       )
       ORDER BY FIELD(t.stage_status, 'OFFLINE_ROUND_SELECTED', 'SECOND_ROUND_SELECTED', 'OFFLINE_ROUND_NOT_SELECTED'), t.track ASC, t.team_name ASC`
    ),
  ]);

  return sendOk(res, {
    settings,
    leaderboard: leaderboardRows.map((r) => ({
      id: r.id,
      teamId: r.team_id,
      teamCode: r.team_code,
      teamName: r.team_name,
      track: r.track,
      stageStatus: r.stage_status,
      finalRank: Number(r.final_rank),
      finalScore: Number(r.final_score),
      remarks: r.remarks || null,
      updatedAt: r.updated_at,
    })),
    roundTeams: roundTeams.map((t) => ({
      id: t.id,
      teamCode: t.team_code,
      teamName: t.team_name,
      track: t.track,
      stageStatus: t.stage_status,
      memberCount: Number(t.member_count || 0),
    })),
  });
}

/**
 * PUT /api/v1/superadmin/round-progression
 */
export async function handleUpdateRoundProgression(req, res) {
  const b = await readJsonBody(req);
  const current = await getRoundProgressionSettings();

  const cleanText = (val, fallback, maxLen = 4000) => {
    if (val === undefined) return fallback;
    const trimmed = String(val ?? '').trim();
    if (!trimmed) throw new AppError('VALIDATION_ERROR', 'Message text cannot be empty.', 400);
    return trimmed.slice(0, maxLen);
  };

  const round2SelectedMessage = cleanText(b.round2SelectedMessage, current.round2SelectedMessage);
  const round2EvalLinkLabel = cleanText(b.round2EvalLinkLabel, current.round2EvalLinkLabel, 120);
  const round2HardwareEvalLinkUrl =
    b.round2HardwareEvalLinkUrl !== undefined
      ? assertOptionalHttpUrl(b.round2HardwareEvalLinkUrl, 'round2HardwareEvalLinkUrl')
      : current.round2HardwareEvalLinkUrl;
  const round2SoftwareEvalLinkUrl =
    b.round2SoftwareEvalLinkUrl !== undefined
      ? assertOptionalHttpUrl(b.round2SoftwareEvalLinkUrl, 'round2SoftwareEvalLinkUrl')
      : current.round2SoftwareEvalLinkUrl;
  const round2DemoVideoTitle = cleanText(b.round2DemoVideoTitle, current.round2DemoVideoTitle, 160);
  const round2DemoVideoUrl =
    b.round2DemoVideoUrl !== undefined
      ? assertOptionalHttpUrl(b.round2DemoVideoUrl, 'round2DemoVideoUrl')
      : current.round2DemoVideoUrl;
  const round2NotSelectedMessage = cleanText(b.round2NotSelectedMessage, current.round2NotSelectedMessage);

  const offlineSelectedMessage = cleanText(b.offlineSelectedMessage, current.offlineSelectedMessage);
  const offlineNotSelectedMessage = cleanText(b.offlineNotSelectedMessage, current.offlineNotSelectedMessage);

  const finalResultsPublished =
    b.finalResultsPublished !== undefined
      ? Boolean(b.finalResultsPublished)
      : current.finalResultsPublished;

  const finalRank1CongratsTitle = cleanText(b.finalRank1CongratsTitle, current.finalRank1CongratsTitle, 160);
  const finalRank1CongratsMessage = cleanText(b.finalRank1CongratsMessage, current.finalRank1CongratsMessage);
  const finalRank2CongratsTitle = cleanText(b.finalRank2CongratsTitle, current.finalRank2CongratsTitle, 160);
  const finalRank2CongratsMessage = cleanText(b.finalRank2CongratsMessage, current.finalRank2CongratsMessage);
  const finalRank3CongratsTitle = cleanText(b.finalRank3CongratsTitle, current.finalRank3CongratsTitle, 160);
  const finalRank3CongratsMessage = cleanText(b.finalRank3CongratsMessage, current.finalRank3CongratsMessage);
  const finalNotSelectedMessage = cleanText(b.finalNotSelectedMessage, current.finalNotSelectedMessage);

  await withTransaction(async (conn) => {
    await conn.execute(
      `INSERT INTO round_progression_settings (
         id,
         round2_selected_message,
         round2_eval_link_label,
         round2_hardware_eval_link_url,
         round2_software_eval_link_url,
         round2_demo_video_title,
         round2_demo_video_url,
         round2_not_selected_message,
         offline_selected_message,
         offline_not_selected_message,
         final_results_published,
         final_rank1_congrats_title,
         final_rank1_congrats_message,
         final_rank2_congrats_title,
         final_rank2_congrats_message,
         final_rank3_congrats_title,
         final_rank3_congrats_message,
         final_not_selected_message,
         version,
         updated_by
       ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
       ON DUPLICATE KEY UPDATE
         round2_selected_message = VALUES(round2_selected_message),
         round2_eval_link_label = VALUES(round2_eval_link_label),
         round2_hardware_eval_link_url = VALUES(round2_hardware_eval_link_url),
         round2_software_eval_link_url = VALUES(round2_software_eval_link_url),
         round2_demo_video_title = VALUES(round2_demo_video_title),
         round2_demo_video_url = VALUES(round2_demo_video_url),
         round2_not_selected_message = VALUES(round2_not_selected_message),
         offline_selected_message = VALUES(offline_selected_message),
         offline_not_selected_message = VALUES(offline_not_selected_message),
         final_results_published = VALUES(final_results_published),
         final_rank1_congrats_title = VALUES(final_rank1_congrats_title),
         final_rank1_congrats_message = VALUES(final_rank1_congrats_message),
         final_rank2_congrats_title = VALUES(final_rank2_congrats_title),
         final_rank2_congrats_message = VALUES(final_rank2_congrats_message),
         final_rank3_congrats_title = VALUES(final_rank3_congrats_title),
         final_rank3_congrats_message = VALUES(final_rank3_congrats_message),
         final_not_selected_message = VALUES(final_not_selected_message),
         version = version + 1,
         updated_by = VALUES(updated_by)`,
      [
        round2SelectedMessage,
        round2EvalLinkLabel,
        round2HardwareEvalLinkUrl,
        round2SoftwareEvalLinkUrl,
        round2DemoVideoTitle,
        round2DemoVideoUrl,
        round2NotSelectedMessage,
        offlineSelectedMessage,
        offlineNotSelectedMessage,
        finalResultsPublished ? 1 : 0,
        finalRank1CongratsTitle,
        finalRank1CongratsMessage,
        finalRank2CongratsTitle,
        finalRank2CongratsMessage,
        finalRank3CongratsTitle,
        finalRank3CongratsMessage,
        finalNotSelectedMessage,
        req.user.id,
      ]
    );

    await logAdminAudit(conn, req, {
      sectionKey: 'site_settings',
      action: 'UPDATE_ROUND_PROGRESSION',
      entityId: '1',
      beforeSnapshot: {
        finalResultsPublished: current.finalResultsPublished,
        round2HardwareEvalLinkUrl: current.round2HardwareEvalLinkUrl,
        round2SoftwareEvalLinkUrl: current.round2SoftwareEvalLinkUrl,
        round2DemoVideoUrl: current.round2DemoVideoUrl,
      },
      afterSnapshot: {
        finalResultsPublished,
        round2HardwareEvalLinkUrl,
        round2SoftwareEvalLinkUrl,
        round2DemoVideoUrl,
      },
    });
  });

  const updated = await getRoundProgressionSettings();

  // Trigger automated Step 6 result emails when transitioning from unpublished -> published
  const shouldEmail =
    (!current.finalResultsPublished && finalResultsPublished && b.notifyByEmail !== false) ||
    (finalResultsPublished && b.resendFinalEmails === true);

  if (shouldEmail) {
    void dispatchFinalResultEmailsAsync(updated);
  }

  return sendOk(res, { ...updated, emailsQueued: shouldEmail });
}

/**
 * GET /api/v1/superadmin/leaderboard/template
 * Downloads a pre-filled CSV template grouped by track (HARDWARE & SOFTWARE).
 */
export async function handleDownloadLeaderboardTemplate(_req, res) {
  let rows = await query(
    `SELECT t.team_code, t.team_name, t.track, fl.final_rank, fl.final_score, fl.remarks
     FROM teams t
     LEFT JOIN final_leaderboard fl ON fl.team_id = t.id
     WHERE t.stage_status = 'OFFLINE_ROUND_SELECTED' AND t.payment_status = 'APPROVED'
     ORDER BY t.track ASC, COALESCE(fl.final_rank, 999999) ASC, t.team_name ASC`
  );

  if (rows.length === 0) {
    rows = await query(
      `SELECT t.team_code, t.team_name, t.track, fl.final_rank, fl.final_score, fl.remarks
       FROM teams t
       LEFT JOIN final_leaderboard fl ON fl.team_id = t.id
       WHERE t.stage_status = 'OFFLINE_ROUND_SELECTED'
       ORDER BY t.track ASC, COALESCE(fl.final_rank, 999999) ASC, t.team_name ASC`
    );
  }

  if (rows.length === 0) {
    rows = await query(
      `SELECT t.team_code, t.team_name, t.track, fl.final_rank, fl.final_score, fl.remarks
       FROM teams t
       LEFT JOIN final_leaderboard fl ON fl.team_id = t.id
       WHERE t.payment_status = 'APPROVED'
       ORDER BY t.track ASC, COALESCE(fl.final_rank, 999999) ASC, t.team_name ASC
       LIMIT 100`
    );
  }

  const headers = ['team_code', 'team_name', 'track', 'final_rank', 'final_score', 'remarks'];
  const lines = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((r) =>
      [
        r.team_code,
        r.team_name,
        r.track,
        r.final_rank ?? '',
        r.final_score ?? '',
        r.remarks ?? '',
      ]
        .map(sanitizeCsvCell)
        .join(',')
    ),
  ];

  res.writeHead(200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': 'attachment; filename="moriarty_final_leaderboard_template.csv"',
  });
  res.end(lines.join('\n'));
}

/**
 * POST /api/v1/superadmin/leaderboard/import
 * Ranks HARDWARE and SOFTWARE teams independently per track when final_rank is omitted.
 */
export async function handleImportLeaderboardCsv(req, res) {
  const b = await readJsonBody(req, 256 * 1024);
  const csvText = typeof b.csvText === 'string' ? b.csvText : '';
  if (!csvText.trim()) {
    throw new AppError('VALIDATION_ERROR', 'CSV content is empty.', 400);
  }

  const parsedRows = parseCsvRows(csvText);
  if (parsedRows.length < 2) {
    throw new AppError('VALIDATION_ERROR', 'CSV must include a header row and at least one team row.', 400);
  }

  const headerMap = {};
  parsedRows[0].forEach((col, idx) => {
    headerMap[col.toLowerCase().replace(/\s+/g, '_')] = idx;
  });

  const codeIdx = headerMap.team_code;
  const scoreIdx = headerMap.final_score;
  const rankIdx = headerMap.final_rank;
  const remarksIdx = headerMap.remarks;

  if (codeIdx === undefined || scoreIdx === undefined) {
    throw new AppError(
      'VALIDATION_ERROR',
      'CSV header must include at least "team_code" and "final_score" columns.',
      400
    );
  }

  const rawEntries = [];
  const seenCodes = new Set();

  for (let i = 1; i < parsedRows.length; i += 1) {
    const r = parsedRows[i];
    const teamCode = String(r[codeIdx] || '').trim().toUpperCase();
    const rawScore = String(r[scoreIdx] || '').trim();
    const rawRank = rankIdx !== undefined ? String(r[rankIdx] || '').trim() : '';
    const remarks = remarksIdx !== undefined ? String(r[remarksIdx] || '').trim().slice(0, 255) || null : null;

    if (!teamCode || rawScore === '') continue;

    if (seenCodes.has(teamCode)) {
      throw new AppError('VALIDATION_ERROR', `Duplicate team_code "${teamCode}" on CSV row ${i + 1}.`, 400);
    }
    seenCodes.add(teamCode);

    const scoreNum = Number(rawScore);
    if (!Number.isFinite(scoreNum) || scoreNum < 0) {
      throw new AppError('VALIDATION_ERROR', `Invalid final_score "${rawScore}" for team ${teamCode} (row ${i + 1}).`, 400);
    }

    let rankNum = null;
    if (rawRank !== '') {
      const parsedRank = Number.parseInt(rawRank, 10);
      if (!Number.isInteger(parsedRank) || parsedRank <= 0) {
        throw new AppError('VALIDATION_ERROR', `Invalid final_rank "${rawRank}" for team ${teamCode} (row ${i + 1}).`, 400);
      }
      rankNum = parsedRank;
    }

    rawEntries.push({
      teamCode,
      finalScore: Math.round(scoreNum * 100) / 100,
      finalRank: rankNum,
      remarks,
    });
  }

  if (rawEntries.length === 0) {
    throw new AppError('VALIDATION_ERROR', 'No rows with a valid team_code and final_score were found.', 400);
  }

  const summary = await withTransaction(async (conn) => {
    const placeholders = rawEntries.map(() => '?').join(',');
    const [teamRows] = await conn.execute(
      `SELECT id, team_code, track FROM teams WHERE team_code IN (${placeholders})`,
      rawEntries.map((e) => e.teamCode)
    );
    const teamByCode = new Map(
      teamRows.map((t) => [String(t.team_code).toUpperCase(), { id: t.id, track: t.track }])
    );

    const missingCodes = rawEntries.filter((e) => !teamByCode.has(e.teamCode)).map((e) => e.teamCode);
    if (missingCodes.length > 0) {
      throw new AppError(
        'VALIDATION_ERROR',
        `Unknown team_code(s) in CSV: ${missingCodes.slice(0, 10).join(', ')}`,
        400,
        { missingCodes }
      );
    }

    // Group and rank independently per track (HARDWARE 1..N, SOFTWARE 1..N)
    const byTrack = { HARDWARE: [], SOFTWARE: [] };
    for (const entry of rawEntries) {
      const info = teamByCode.get(entry.teamCode);
      byTrack[info.track].push({ ...entry, teamId: info.id, track: info.track });
    }

    const finalEntries = [];
    for (const trackName of ['HARDWARE', 'SOFTWARE']) {
      const list = byTrack[trackName];
      list.sort((a, bItem) => {
        if (a.finalRank !== null && bItem.finalRank !== null && a.finalRank !== bItem.finalRank) {
          return a.finalRank - bItem.finalRank;
        }
        return bItem.finalScore - a.finalScore;
      });
      list.forEach((item, idx) => {
        if (item.finalRank === null) item.finalRank = idx + 1;
        finalEntries.push(item);
      });
    }

    await conn.execute('DELETE FROM final_leaderboard');

    for (const entry of finalEntries) {
      await conn.execute(
        `INSERT INTO final_leaderboard (team_id, track, final_rank, final_score, remarks, uploaded_by)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [entry.teamId, entry.track, entry.finalRank, entry.finalScore, entry.remarks, req.user.id]
      );
    }

    await logAdminAudit(conn, req, {
      sectionKey: 'site_settings',
      action: 'IMPORT_FINAL_LEADERBOARD',
      afterSnapshot: {
        importedCount: finalEntries.length,
        hardwareCount: byTrack.HARDWARE.length,
        softwareCount: byTrack.SOFTWARE.length,
      },
    });

    return {
      importedCount: finalEntries.length,
      hardwareCount: byTrack.HARDWARE.length,
      softwareCount: byTrack.SOFTWARE.length,
    };
  });

  return sendOk(res, summary);
}


/**
 * DELETE /api/v1/superadmin/leaderboard/:teamId
 */
export async function handleDeleteLeaderboardEntry(req, res) {
  const teamId = parsePositiveInt(req.params.teamId, 'teamId');

  const deleted = await withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      `SELECT fl.id, fl.team_id, fl.track, fl.final_rank, fl.final_score, t.team_code, t.team_name
       FROM final_leaderboard fl
       INNER JOIN teams t ON t.id = fl.team_id
       WHERE fl.team_id = ?
       LIMIT 1 FOR UPDATE`,
      [teamId]
    );
    if (!rows.length) {
      throw new AppError('NOT_FOUND', 'Leaderboard entry not found.', 404);
    }
    const entry = rows[0];
    await conn.execute(`DELETE FROM final_leaderboard WHERE team_id = ?`, [teamId]);

    await logAdminAudit(conn, req, {
      sectionKey: 'site_settings',
      action: 'DELETE_LEADERBOARD_ENTRY',
      entityId: entry.id,
      beforeSnapshot: {
        teamId: entry.team_id,
        teamCode: entry.team_code,
        teamName: entry.team_name,
        track: entry.track,
        finalRank: entry.final_rank,
        finalScore: entry.final_score,
      },
    });

    return { deletedTeamId: teamId, teamCode: entry.team_code };
  });

  return sendOk(res, deleted);
}

/**
 * DELETE /api/v1/superadmin/leaderboard
 */
export async function handleClearLeaderboard(req, res) {
  const result = await withTransaction(async (conn) => {
    const [countRows] = await conn.execute(`SELECT COUNT(*) AS total FROM final_leaderboard`);
    const total = Number(countRows[0]?.total || 0);
    await conn.execute(`DELETE FROM final_leaderboard`);

    await logAdminAudit(conn, req, {
      sectionKey: 'site_settings',
      action: 'CLEAR_FINAL_LEADERBOARD',
      beforeSnapshot: { deletedCount: total },
    });

    return { deletedCount: total };
  });

  return sendOk(res, result);
}
