import { query, withTransaction } from '../../core/db.js';
import { AppError, readJsonBody, sendOk } from '../../core/http.js';
import { logAdminAudit, parseJsonField, parsePagination } from '../adminCms/adminCms.helpers.js';

export async function handleListSections(req, res) {
  const rows = await query(`SELECT * FROM site_sections ORDER BY sort_order ASC, section_key ASC`);
  return sendOk(
    res,
    rows.map((r) => ({
      sectionKey: r.section_key,
      key: r.section_key,
      displayName: r.display_name,
      label: r.display_name,
      isVisible: Boolean(r.is_visible),
      visible: Boolean(r.is_visible),
      sortOrder: r.sort_order,
      order: r.sort_order,
      updatedAt: r.updated_at,
    }))
  );
}

export async function handleUpdateSections(req, res) {
  const b = await readJsonBody(req);
  const list = Array.isArray(b.sections) ? b.sections : Array.isArray(b.items) ? b.items : [];
  if (list.length === 0) {
    throw new AppError('VALIDATION_ERROR', 'sections array is required.', 400);
  }

  await withTransaction(async (conn) => {
    for (let i = 0; i < list.length; i += 1) {
      const s = list[i];
      const key = String(s.sectionKey ?? s.section_key ?? s.key ?? '').trim();
      const rawVis = s.isVisible ?? s.is_visible ?? s.visible;
      const isVisible = rawVis === undefined ? true : Boolean(rawVis);
      const sortOrder = Number.isInteger(s.sortOrder)
        ? s.sortOrder
        : Number.isInteger(s.sort_order)
          ? s.sort_order
          : Number.isInteger(s.order)
            ? s.order
            : i + 1;

      if (!key) {
        throw new AppError('VALIDATION_ERROR', 'Each section requires sectionKey.', 400);
      }
      await conn.execute(
        `UPDATE site_sections SET is_visible = ?, sort_order = ?, updated_by = ? WHERE section_key = ?`,
        [isVisible ? 1 : 0, sortOrder, req.user.id, key]
      );
    }

    await logAdminAudit(conn, req, {
      sectionKey: 'site_settings',
      action: 'UPDATE_SECTIONS',
      afterSnapshot: { count: list.length },
    });
  });

  return sendOk(res, { updated: list.length });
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
  const safeLimit = Math.max(1, Math.floor(limit));
  const safeOffset = Math.max(0, Math.floor(offset));
  const [countRows, rows] = await Promise.all([
    query(`SELECT COUNT(*) AS total FROM audit_logs ${whereSql}`, params),
    query(
      `SELECT * FROM audit_logs ${whereSql} ORDER BY created_at DESC, id DESC LIMIT ${safeLimit} OFFSET ${safeOffset}`,
      params
    ),
  ]);

  const mapped = rows.map((r) => ({
    id: r.id,
    actorId: r.actor_id,
    actorEmail: r.actor_email,
    actorRole: r.actor_role,
    sectionKey: r.section_key,
    action: r.action,
    entityId: r.entity_id,
    target: r.entity_id ? `${r.section_key} #${r.entity_id}` : r.section_key,
    beforeSnapshot: parseJsonField(r.before_snapshot, null),
    afterSnapshot: parseJsonField(r.after_snapshot, null),
    ipAddress: r.ip_address,
    createdAt: r.created_at,
  }));

  const total = Number(countRows[0]?.total || 0);
  return sendOk(res, mapped, { page, limit, total, totalPages: Math.ceil(total / limit) });
}