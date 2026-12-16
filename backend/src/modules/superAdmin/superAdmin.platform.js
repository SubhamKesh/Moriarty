import { query, withTransaction } from '../../core/db.js';
import { AppError, readJsonBody, sendOk } from '../../core/http.js';
import { logAdminAudit, parsePagination } from '../adminCms/adminCms.helpers.js';

export async function handleListSections(req, res) {
  const rows = await query(`SELECT * FROM site_sections ORDER BY sort_order ASC, section_key ASC`);
  return sendOk(res, rows);
}

export async function handleUpdateSections(req, res) {
  const b = await readJsonBody(req);
  if (!Array.isArray(b.sections) || b.sections.length === 0) {
    throw new AppError('VALIDATION_ERROR', 'sections array is required.', 400);
  }

  await withTransaction(async (conn) => {
    for (const s of b.sections) {
      const key = typeof s.sectionKey === 'string' ? s.sectionKey.trim() : '';
      if (!key || typeof s.isVisible !== 'boolean' || !Number.isInteger(s.sortOrder) || s.sortOrder < 0) {
        throw new AppError('VALIDATION_ERROR', 'Each section requires sectionKey, boolean isVisible, and non-negative sortOrder.', 400);
      }
      await conn.execute(
        `UPDATE site_sections SET is_visible = ?, sort_order = ?, updated_by = ? WHERE section_key = ?`,
        [s.isVisible ? 1 : 0, s.sortOrder, req.user.id, key]
      );
    }

    await logAdminAudit(conn, req, {
      sectionKey: 'site_settings',
      action: 'UPDATE_SECTIONS',
      afterSnapshot: { count: b.sections.length },
    });
  });

  return sendOk(res, { updated: b.sections.length });
}

export async function handleListAuditLogs(req, res) {
  const { page, limit, offset } = parsePagination(req.query, 30, 100);
  const where = [];
  const params = [];

  if (req.query.actorEmail?.trim()) {
    where.push('actor_email LIKE ?');
    params.push(`%${req.query.actorEmail.trim()}%`);
  }
  if (req.query.action?.trim()) {
    where.push('action = ?');
    params.push(req.query.action.trim().toUpperCase());
  }
  if (req.query.sectionKey?.trim()) {
    where.push('section_key = ?');
    params.push(req.query.sectionKey.trim());
  }
  if (req.query.from?.trim()) {
    where.push('created_at >= ?');
    params.push(req.query.from.trim());
  }
  if (req.query.to?.trim()) {
    where.push('created_at <= ?');
    params.push(req.query.to.trim());
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [countRows, rows] = await Promise.all([
    query(`SELECT COUNT(*) AS total FROM audit_logs ${whereSql}`, params),
    query(
      `SELECT * FROM audit_logs ${whereSql} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    ),
  ]);

  const total = Number(countRows[0]?.total || 0);
  return sendOk(res, rows, { page, limit, total, totalPages: Math.ceil(total / limit) });
}