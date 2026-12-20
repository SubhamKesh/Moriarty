import { query, withTransaction } from '../../core/db.js';
import { AppError, readJsonBody, sendOk } from '../../core/http.js';
import {
  assertOptionalCloudinaryUrl,
  assertOptionalHttpUrl,
  logAdminAudit,
  parsePositiveInt,
} from '../adminCms/adminCms.helpers.js';

function mapSwag(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category || '',
    description: row.description || '',
    imageUrl: row.image_url,
    sortOrder: row.sort_order,
    isVisible: Boolean(row.is_visible),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCollaborator(row) {
  return {
    id: row.id,
    name: row.name,
    roleLabel: row.role_label || 'Collaborator',
    logoUrl: row.logo_url || null,
    websiteUrl: row.website_url || null,
    description: row.description || '',
    sortOrder: row.sort_order,
    isVisible: Boolean(row.is_visible),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// =========================================================================
// SWAGS CRUD (Super Admin)
// =========================================================================

export async function handleListSwags(req, res) {
  const rows = await query(
    `SELECT id, name, category, description, image_url, sort_order, is_visible, created_at, updated_at
     FROM swags
     ORDER BY sort_order ASC, id DESC`
  );
  return sendOk(res, { items: rows.map(mapSwag) });
}

export async function handleCreateSwag(req, res) {
  const body = await readJsonBody(req);
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 120) {
    throw new AppError('VALIDATION_ERROR', 'Swag name is required (max 120 characters).', 400);
  }
  const imageUrl = assertOptionalCloudinaryUrl(body.imageUrl, 'imageUrl');
  if (!imageUrl) {
    throw new AppError('VALIDATION_ERROR', 'Swag image URL is required.', 400);
  }
  const category =
    typeof body.category === 'string' && body.category.trim()
      ? body.category.trim().slice(0, 64)
      : null;
  const description =
    typeof body.description === 'string' && body.description.trim()
      ? body.description.trim().slice(0, 280)
      : null;
  const sortOrder = Number.isInteger(body.sortOrder) ? body.sortOrder : 0;
  const isVisible = body.isVisible === undefined ? 1 : body.isVisible ? 1 : 0;

  const created = await withTransaction(async (conn) => {
    const [result] = await conn.execute(
      `INSERT INTO swags (name, category, description, image_url, sort_order, is_visible)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [name, category, description, imageUrl, sortOrder, isVisible]
    );
    const id = result.insertId;
    await logAdminAudit(conn, req, {
      sectionKey: 'swags',
      action: 'CREATE',
      entityId: id,
      afterSnapshot: { name, category, imageUrl, isVisible: Boolean(isVisible) },
    });
    const [rows] = await conn.execute(`SELECT * FROM swags WHERE id = ? LIMIT 1`, [id]);
    return mapSwag(rows[0]);
  });

  return sendOk(res, created, null, 201);
}

export async function handleUpdateSwag(req, res) {
  const id = parsePositiveInt(req.params.id, 'id');
  const body = await readJsonBody(req);

  const updated = await withTransaction(async (conn) => {
    const [existing] = await conn.execute(`SELECT * FROM swags WHERE id = ? FOR UPDATE`, [id]);
    if (!existing.length) throw new AppError('NOT_FOUND', 'Swag item not found.', 404);
    const before = existing[0];

    const name =
      body.name !== undefined
        ? String(body.name || '').trim()
        : before.name;
    if (!name || name.length > 120) {
      throw new AppError('VALIDATION_ERROR', 'Swag name is required (max 120 characters).', 400);
    }

    const imageUrl =
      body.imageUrl !== undefined
        ? assertOptionalCloudinaryUrl(body.imageUrl, 'imageUrl')
        : before.image_url;
    if (!imageUrl) {
      throw new AppError('VALIDATION_ERROR', 'Swag image URL is required.', 400);
    }

    const category =
      body.category !== undefined
        ? String(body.category || '').trim().slice(0, 64) || null
        : before.category;
    const description =
      body.description !== undefined
        ? String(body.description || '').trim().slice(0, 280) || null
        : before.description;
    const sortOrder = Number.isInteger(body.sortOrder) ? body.sortOrder : before.sort_order;
    const isVisible = body.isVisible !== undefined ? (body.isVisible ? 1 : 0) : before.is_visible;

    await conn.execute(
      `UPDATE swags
       SET name = ?, category = ?, description = ?, image_url = ?, sort_order = ?, is_visible = ?
       WHERE id = ?`,
      [name, category, description, imageUrl, sortOrder, isVisible, id]
    );

    await logAdminAudit(conn, req, {
      sectionKey: 'swags',
      action: 'UPDATE',
      entityId: id,
      beforeSnapshot: { name: before.name, isVisible: Boolean(before.is_visible) },
      afterSnapshot: { name, category, isVisible: Boolean(isVisible) },
    });

    const [rows] = await conn.execute(`SELECT * FROM swags WHERE id = ? LIMIT 1`, [id]);
    return mapSwag(rows[0]);
  });

  return sendOk(res, updated);
}

export async function handleDeleteSwag(req, res) {
  const id = parsePositiveInt(req.params.id, 'id');

  await withTransaction(async (conn) => {
    const [existing] = await conn.execute(`SELECT * FROM swags WHERE id = ? FOR UPDATE`, [id]);
    if (!existing.length) throw new AppError('NOT_FOUND', 'Swag item not found.', 404);
    const before = existing[0];
    await conn.execute(`DELETE FROM swags WHERE id = ?`, [id]);
    await logAdminAudit(conn, req, {
      sectionKey: 'swags',
      action: 'DELETE',
      entityId: id,
      beforeSnapshot: { name: before.name, imageUrl: before.image_url },
    });
  });

  return sendOk(res, { deleted: true, id });
}

// =========================================================================
// COLLABORATORS CRUD (Super Admin)
// =========================================================================

export async function handleListCollaborators(req, res) {
  const rows = await query(
    `SELECT id, name, role_label, logo_url, website_url, description, sort_order, is_visible, created_at, updated_at
     FROM collaborators
     ORDER BY sort_order ASC, id DESC`
  );
  return sendOk(res, { items: rows.map(mapCollaborator) });
}

export async function handleCreateCollaborator(req, res) {
  const body = await readJsonBody(req);
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 150) {
    throw new AppError('VALIDATION_ERROR', 'Collaborator name is required (max 150 characters).', 400);
  }
  const roleLabel =
    typeof body.roleLabel === 'string' && body.roleLabel.trim()
      ? body.roleLabel.trim().slice(0, 80)
      : 'Collaborator';
  const logoUrl = assertOptionalCloudinaryUrl(body.logoUrl, 'logoUrl');
  const websiteUrl = assertOptionalHttpUrl(body.websiteUrl, 'websiteUrl');
  const description =
    typeof body.description === 'string' && body.description.trim()
      ? body.description.trim().slice(0, 280)
      : null;
  const sortOrder = Number.isInteger(body.sortOrder) ? body.sortOrder : 0;
  const isVisible = body.isVisible === undefined ? 1 : body.isVisible ? 1 : 0;

  const created = await withTransaction(async (conn) => {
    const [result] = await conn.execute(
      `INSERT INTO collaborators (name, role_label, logo_url, website_url, description, sort_order, is_visible)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [name, roleLabel, logoUrl, websiteUrl, description, sortOrder, isVisible]
    );
    const id = result.insertId;
    await logAdminAudit(conn, req, {
      sectionKey: 'collaborators',
      action: 'CREATE',
      entityId: id,
      afterSnapshot: { name, roleLabel, logoUrl, websiteUrl, isVisible: Boolean(isVisible) },
    });
    const [rows] = await conn.execute(`SELECT * FROM collaborators WHERE id = ? LIMIT 1`, [id]);
    return mapCollaborator(rows[0]);
  });

  return sendOk(res, created, null, 201);
}

export async function handleUpdateCollaborator(req, res) {
  const id = parsePositiveInt(req.params.id, 'id');
  const body = await readJsonBody(req);

  const updated = await withTransaction(async (conn) => {
    const [existing] = await conn.execute(`SELECT * FROM collaborators WHERE id = ? FOR UPDATE`, [id]);
    if (!existing.length) throw new AppError('NOT_FOUND', 'Collaborator not found.', 404);
    const before = existing[0];

    const name = body.name !== undefined ? String(body.name || '').trim() : before.name;
    if (!name || name.length > 150) {
      throw new AppError('VALIDATION_ERROR', 'Collaborator name is required (max 150 characters).', 400);
    }

    const roleLabel =
      body.roleLabel !== undefined
        ? String(body.roleLabel || '').trim().slice(0, 80) || 'Collaborator'
        : before.role_label;
    const logoUrl =
      body.logoUrl !== undefined
        ? assertOptionalCloudinaryUrl(body.logoUrl, 'logoUrl')
        : before.logo_url;
    const websiteUrl =
      body.websiteUrl !== undefined
        ? assertOptionalHttpUrl(body.websiteUrl, 'websiteUrl')
        : before.website_url;
    const description =
      body.description !== undefined
        ? String(body.description || '').trim().slice(0, 280) || null
        : before.description;
    const sortOrder = Number.isInteger(body.sortOrder) ? body.sortOrder : before.sort_order;
    const isVisible = body.isVisible !== undefined ? (body.isVisible ? 1 : 0) : before.is_visible;

    await conn.execute(
      `UPDATE collaborators
       SET name = ?, role_label = ?, logo_url = ?, website_url = ?, description = ?, sort_order = ?, is_visible = ?
       WHERE id = ?`,
      [name, roleLabel, logoUrl, websiteUrl, description, sortOrder, isVisible, id]
    );

    await logAdminAudit(conn, req, {
      sectionKey: 'collaborators',
      action: 'UPDATE',
      entityId: id,
      beforeSnapshot: { name: before.name, roleLabel: before.role_label, isVisible: Boolean(before.is_visible) },
      afterSnapshot: { name, roleLabel, isVisible: Boolean(isVisible) },
    });

    const [rows] = await conn.execute(`SELECT * FROM collaborators WHERE id = ? LIMIT 1`, [id]);
    return mapCollaborator(rows[0]);
  });

  return sendOk(res, updated);
}

export async function handleDeleteCollaborator(req, res) {
  const id = parsePositiveInt(req.params.id, 'id');

  await withTransaction(async (conn) => {
    const [existing] = await conn.execute(`SELECT * FROM collaborators WHERE id = ? FOR UPDATE`, [id]);
    if (!existing.length) throw new AppError('NOT_FOUND', 'Collaborator not found.', 404);
    const before = existing[0];
    await conn.execute(`DELETE FROM collaborators WHERE id = ?`, [id]);
    await logAdminAudit(conn, req, {
      sectionKey: 'collaborators',
      action: 'DELETE',
      entityId: id,
      beforeSnapshot: { name: before.name, roleLabel: before.role_label },
    });
  });

  return sendOk(res, { deleted: true, id });
}
