import { query } from '../../core/db.js';
import { AppError, readJsonBody, sendOk } from '../../core/http.js';
import { requireAuth, requireCsrf, requireRole } from '../../core/middleware.js';

const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;

/**
 * GET /api/v1/judge/references
 * Returns visible reference materials uploaded by Super Admin in advance.
 */
async function handleGetJudgeReferences(_req, res) {
  const rows = await query(
    `SELECT id, title, description, resource_url, sort_order, created_at, updated_at
     FROM judge_references
     WHERE is_visible = 1
     ORDER BY sort_order ASC, id ASC`
  );

  const items = rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    resourceUrl: r.resource_url,
    fileUrl: r.resource_url,
    url: r.resource_url,
    sortOrder: r.sort_order,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  sendOk(res, { items, total: items.length });
}

/**
 * GET /api/v1/judge/submissions  (alias: GET /api/v1/judge/ppts)
 * Paginated list designed for 820+ PPT submissions (25/page default, not grouped by theme).
 * Strictly isolated: never exposes user emails, phones, payments, or CMS fields.
 */
async function handleListSubmissions(req, res) {
  const rawPage = Number(req.query?.page) || 1;
  const rawLimit = Number(req.query?.limit) || DEFAULT_PAGE_SIZE;
  const page = Math.max(1, Math.floor(rawPage));
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(rawLimit)));
  const offset = (page - 1) * limit;

  const searchTerm = String(req.query?.q ?? req.query?.search ?? '').trim();
  const rawFilter = String(req.query?.scored ?? req.query?.status ?? 'all')
    .trim()
    .toLowerCase();

  const whereClauses = [];
  const params = [];

  if (searchTerm) {
    whereClauses.push('(t.team_name LIKE ? OR t.team_code LIKE ?)');
    const likePattern = `%${searchTerm}%`;
    params.push(likePattern, likePattern);
  }

  if (rawFilter === 'mine' || rawFilter === 'scored') {
    whereClauses.push('js.id IS NOT NULL');
  } else if (rawFilter === 'unscored') {
    whereClauses.push('js.id IS NULL');
  }

  const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';

  const countRows = await query(
    `SELECT COUNT(*) AS total
     FROM ppt_submissions p
     INNER JOIN teams t ON t.id = p.team_id
     LEFT JOIN judge_scores js
       ON js.submission_id = p.id AND js.judge_user_id = ?
     ${whereSql}`,
    [req.user.id, ...params]
  );

  const total = Number(countRows[0]?.total || 0);
  const totalPages = Math.max(1, Math.ceil(total / limit));

  // Embed validated integer LIMIT/OFFSET safely (mysql2 prepared statements can reject bound LIMIT in some MySQL 8 modes)
  const rows = await query(
    `SELECT
       p.id AS submission_id,
       t.team_code,
       t.team_name,
       t.track,
       p.file_url,
       p.original_filename,
       p.declared_page_count,
       p.submitted_at,
       js.score AS my_score,
       js.remarks AS my_remarks,
       js.updated_at AS scored_at
     FROM ppt_submissions p
     INNER JOIN teams t ON t.id = p.team_id
     LEFT JOIN judge_scores js
       ON js.submission_id = p.id AND js.judge_user_id = ?
     ${whereSql}
     ORDER BY p.submitted_at ASC, p.id ASC
     LIMIT ${limit} OFFSET ${offset}`,
    [req.user.id, ...params]
  );

  const items = rows.map((r) => ({
    id: r.submission_id,
    submissionId: r.submission_id,
    teamCode: r.team_code,
    teamName: r.team_name,
    track: r.track,
    fileUrl: r.file_url,
    originalFilename: r.original_filename,
    declaredPageCount: r.declared_page_count,
    submittedAt: r.submitted_at,
    myScore: r.my_score !== null && r.my_score !== undefined ? Number(r.my_score) : null,
    myRemarks: r.my_remarks ?? null,
    scoredAt: r.scored_at ?? null,
  }));

  const meta = { page, limit, total, totalPages };
  sendOk(
    res,
    {
      items,
      submissions: items,
      page,
      limit,
      total,
      totalPages,
    },
    meta
  );
}

/**
 * PUT /api/v1/judge/submissions/:submissionId/score
 * (aliases: POST /api/v1/judge/ppts/:submissionId/score, PUT /api/v1/judge/ppts/:submissionId/score)
 *
 * Allows clearing a score (score === null) OR saving ANY finite positive number (> 0) with NO upper cap.
 */
async function handleUpsertScore(req, res) {
  const submissionId = Number(req.params.submissionId);
  if (!Number.isInteger(submissionId) || submissionId <= 0) {
    throw new AppError('INVALID_SUBMISSION_ID', 'Invalid submission ID.', 400);
  }

  const body = await readJsonBody(req);
  const rawScore = body.score;
  const remarks =
    body.remarks !== undefined && body.remarks !== null
      ? String(body.remarks).trim().slice(0, 2000) || null
      : null;

  // Verify target submission exists
  const subRows = await query(
    'SELECT id FROM ppt_submissions WHERE id = ? LIMIT 1',
    [submissionId]
  );
  if (!subRows.length) {
    throw new AppError('SUBMISSION_NOT_FOUND', 'PPT submission not found.', 404);
  }

  // Allow clearing back to blank (null)
  if (rawScore === null) {
    await query(
      'DELETE FROM judge_scores WHERE submission_id = ? AND judge_user_id = ?',
      [submissionId, req.user.id]
    );
    sendOk(res, {
      submissionId,
      myScore: null,
      myRemarks: null,
      cleared: true,
    });
    return;
  }

  // Strict positive-number validation with NO upper cap
  if (typeof rawScore !== 'number' || !Number.isFinite(rawScore) || rawScore <= 0) {
    throw new AppError(
      'INVALID_SCORE',
      'Score must be a positive number greater than 0 (no upper limit), or null to clear.',
      400
    );
  }

  // Match DECIMAL(12, 2) max safely while preserving open-ended scoring
  const roundedScore = Math.round(rawScore * 100) / 100;
  if (roundedScore <= 0) {
    throw new AppError('INVALID_SCORE', 'Score must be greater than 0.', 400);
  }

  await query(
    `INSERT INTO judge_scores (submission_id, judge_user_id, score, remarks)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       score = VALUES(score),
       remarks = VALUES(remarks),
       updated_at = UTC_TIMESTAMP()`,
    [submissionId, req.user.id, roundedScore, remarks]
  );

  sendOk(res, {
    submissionId,
    myScore: roundedScore,
    myRemarks: remarks,
    saved: true,
  });
}

/**
 * Register all strictly isolated Judge Portal routes (role === 'JUDGE' ONLY).
 * @param {ReturnType<import('../../router.js').createRouter>} router
 */
export function registerJudgePortalModule(router) {
  const judgeGuards = [requireAuth, requireRole('JUDGE')];
  const judgeMutateGuards = [...judgeGuards, requireCsrf];

  router.get('/api/v1/judge/references', ...judgeGuards, handleGetJudgeReferences);

  // Paginated PPT submissions (contract + JudgeDashboard alias)
  router.get('/api/v1/judge/submissions', ...judgeGuards, handleListSubmissions);
  router.get('/api/v1/judge/ppts', ...judgeGuards, handleListSubmissions);

  // Open positive scoring (contract PUT + JudgeDashboard POST/PUT aliases)
  router.put(
    '/api/v1/judge/submissions/:submissionId/score',
    ...judgeMutateGuards,
    handleUpsertScore
  );
  router.post(
    '/api/v1/judge/ppts/:submissionId/score',
    ...judgeMutateGuards,
    handleUpsertScore
  );
  router.put(
    '/api/v1/judge/ppts/:submissionId/score',
    ...judgeMutateGuards,
    handleUpsertScore
  );
}
