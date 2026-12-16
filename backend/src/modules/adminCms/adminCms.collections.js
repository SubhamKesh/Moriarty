import { query, withTransaction } from '../../core/db.js';
import { AppError, readJsonBody, sendOk } from '../../core/http.js';
import {
  assertOptionalCloudinaryUrl,
  assertOptionalHttpUrl,
  logAdminAudit,
  parsePositiveInt,
} from './adminCms.helpers.js';

const VALID_NOTICE_TYPES = new Set(['GENERAL', 'PROBLEM_STATEMENT', 'RESULT']);
const VALID_PRIORITIES = new Set(['NORMAL', 'IMPORTANT', 'URGENT']);
const VALID_THEME_TRACKS = new Set(['HARDWARE', 'SOFTWARE', 'BOTH']);
const VALID_SCENE_KEYS = new Set(['ai', 'cyber', 'chain', 'robot', 'fin', 'earth']);
const VALID_TIMELINE_KINDS = new Set(['parchment', 'gazette', 'envelope', 'polaroid', 'telegram', 'certificate']);
const VALID_SPONSOR_TIERS = new Set(['GOLD', 'SILVER', 'BRONZE', 'COMMUNITY_PARTNER']);

/**
 * Generic reorder handler for any table with (id, sort_order).
 * Body: { items: [{ id, sortOrder }] }
 */
function makeReorderHandler(tableName, sectionKey, isStringId = false) {
  return async function handleReorder(req, res) {
    const body = await readJsonBody(req);
    if (!Array.isArray(body.items) || body.items.length === 0) {
      throw new AppError('VALIDATION_ERROR', 'items array is required.', 400);
    }

    await withTransaction(async (conn) => {
      for (const item of body.items) {
        const id = isStringId ? String(item.id || '').trim() : parsePositiveInt(item.id, 'item.id');
        if (!id || !Number.isInteger(item.sortOrder) || item.sortOrder < 0) {
          throw new AppError('VALIDATION_ERROR', 'Each item needs a valid id and non-negative integer sortOrder.', 400);
        }
        await conn.execute(`UPDATE ${tableName} SET sort_order = ? WHERE id = ?`, [item.sortOrder, id]);
      }

      await logAdminAudit(conn, req, {
        sectionKey,
        action: 'REORDER',
        afterSnapshot: { count: body.items.length },
      });
    });

    return sendOk(res, { reordered: body.items.length });
  };
}

function makeDeleteHandler(tableName, sectionKey, isStringId = false) {
  return async function handleDelete(req, res) {
    const id = isStringId ? String(req.params.id || '').trim() : parsePositiveInt(req.params.id, 'id');
    const existing = await query(`SELECT * FROM ${tableName} WHERE id = ? LIMIT 1`, [id]);
    if (!existing.length) throw new AppError('NOT_FOUND', 'Record not found.', 404);

    await withTransaction(async (conn) => {
      await conn.execute(`DELETE FROM ${tableName} WHERE id = ?`, [id]);
      await logAdminAudit(conn, req, {
        sectionKey,
        action: 'DELETE',
        entityId: id,
        beforeSnapshot: existing[0],
      });
    });

    return sendOk(res, { deletedId: id });
  };
}

// --- 1. ORGANISERS (Zero phone numbers enforced) ---

export const organisersHandlers = {
  list: async (req, res) => {
    const rows = await query(`SELECT * FROM organisers ORDER BY sort_order ASC, id ASC`);
    return sendOk(res, rows);
  },
  create: async (req, res) => {
    const b = await readJsonBody(req);
    if (b.phone !== undefined) throw new AppError('VALIDATION_ERROR', 'Phone numbers are not allowed for organisers.', 400);
    if (!b.name?.trim() || !b.role?.trim()) throw new AppError('VALIDATION_ERROR', 'name and role are required.', 400);

    const photoUrl = assertOptionalCloudinaryUrl(b.photoUrl, 'photoUrl');
    const linkedinUrl = assertOptionalHttpUrl(b.linkedinUrl, 'linkedinUrl');
    const instagramUrl = assertOptionalHttpUrl(b.instagramUrl, 'instagramUrl');

    const id = await withTransaction(async (conn) => {
      const [r] = await conn.execute(
        `INSERT INTO organisers (name, role, team_group, photo_url, bio, linkedin_url, instagram_url, email, sort_order, is_visible)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          b.name.trim(), b.role.trim(), b.teamGroup?.trim() || null, photoUrl,
          b.bio || null, linkedinUrl, instagramUrl, b.email?.trim() || null,
          Number.isInteger(b.sortOrder) ? b.sortOrder : 0, b.isVisible === false ? 0 : 1,
        ]
      );
      await logAdminAudit(conn, req, { sectionKey: 'organisers', action: 'CREATE', entityId: r.insertId, afterSnapshot: { name: b.name.trim() } });
      return r.insertId;
    });
    return sendOk(res, { id }, null, 201);
  },
  update: async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    const b = await readJsonBody(req);
    if (b.phone !== undefined) throw new AppError('VALIDATION_ERROR', 'Phone numbers are not allowed for organisers.', 400);

    const existing = await query(`SELECT * FROM organisers WHERE id = ? LIMIT 1`, [id]);
    if (!existing.length) throw new AppError('NOT_FOUND', 'Organiser not found.', 404);
    const prev = existing[0];

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE organisers
         SET name = ?, role = ?, team_group = ?, photo_url = ?, bio = ?,
             linkedin_url = ?, instagram_url = ?, email = ?, sort_order = ?, is_visible = ?
         WHERE id = ?`,
        [
          b.name?.trim() || prev.name,
          b.role?.trim() || prev.role,
          b.teamGroup !== undefined ? (b.teamGroup?.trim() || null) : prev.team_group,
          b.photoUrl !== undefined ? assertOptionalCloudinaryUrl(b.photoUrl, 'photoUrl') : prev.photo_url,
          b.bio !== undefined ? b.bio : prev.bio,
          b.linkedinUrl !== undefined ? assertOptionalHttpUrl(b.linkedinUrl, 'linkedinUrl') : prev.linkedin_url,
          b.instagramUrl !== undefined ? assertOptionalHttpUrl(b.instagramUrl, 'instagramUrl') : prev.instagram_url,
          b.email !== undefined ? (b.email?.trim() || null) : prev.email,
          Number.isInteger(b.sortOrder) ? b.sortOrder : prev.sort_order,
          b.isVisible !== undefined ? (b.isVisible ? 1 : 0) : prev.is_visible,
          id,
        ]
      );
      await logAdminAudit(conn, req, { sectionKey: 'organisers', action: 'UPDATE', entityId: id });
    });
    return sendOk(res, { id });
  },
  remove: makeDeleteHandler('organisers', 'organisers'),
  reorder: makeReorderHandler('organisers', 'organisers'),
};

// --- 2. NOTICES ---

export const noticesHandlers = {
  list: async (req, res) => {
    const rows = await query(`SELECT * FROM notices ORDER BY is_pinned DESC, published_at DESC, id DESC`);
    return sendOk(res, rows);
  },
  create: async (req, res) => {
    const b = await readJsonBody(req);
    const noticeType = (b.noticeType || 'GENERAL').toUpperCase();
    const priority = (b.priority || 'NORMAL').toUpperCase();
    if (!VALID_NOTICE_TYPES.has(noticeType)) throw new AppError('VALIDATION_ERROR', 'Invalid noticeType.', 400);
    if (!VALID_PRIORITIES.has(priority)) throw new AppError('VALIDATION_ERROR', 'Invalid priority.', 400);
    if (!b.title?.trim() || !b.bodyText?.trim()) throw new AppError('VALIDATION_ERROR', 'title and bodyText are required.', 400);

    const themeId = b.themeId ? parsePositiveInt(b.themeId, 'themeId') : null;
    const externalDocUrl = assertOptionalHttpUrl(b.externalDocUrl, 'externalDocUrl');
    const attachmentUrl = assertOptionalCloudinaryUrl(b.attachmentUrl, 'attachmentUrl');

    const id = await withTransaction(async (conn) => {
      const [r] = await conn.execute(
        `INSERT INTO notices (notice_type, theme_id, title, body_text, external_doc_url, external_doc_label,
                              priority, is_pinned, is_published, attachment_url, attachment_label, expires_at, created_by, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          noticeType, themeId, b.title.trim(), b.bodyText.trim(),
          externalDocUrl, b.externalDocLabel?.trim() || null,
          priority, b.isPinned ? 1 : 0, b.isPublished === false ? 0 : 1,
          attachmentUrl, b.attachmentLabel?.trim() || null, b.expiresAt || null,
          req.user.id, req.user.id,
        ]
      );
      await logAdminAudit(conn, req, { sectionKey: 'notices', action: 'CREATE', entityId: r.insertId, afterSnapshot: { title: b.title.trim(), noticeType } });
      return r.insertId;
    });
    return sendOk(res, { id }, null, 201);
  },
  update: async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    const b = await readJsonBody(req);
    const existing = await query(`SELECT * FROM notices WHERE id = ? LIMIT 1`, [id]);
    if (!existing.length) throw new AppError('NOT_FOUND', 'Notice not found.', 404);
    const prev = existing[0];

    const noticeType = b.noticeType ? b.noticeType.toUpperCase() : prev.notice_type;
    const priority = b.priority ? b.priority.toUpperCase() : prev.priority;
    if (!VALID_NOTICE_TYPES.has(noticeType)) throw new AppError('VALIDATION_ERROR', 'Invalid noticeType.', 400);
    if (!VALID_PRIORITIES.has(priority)) throw new AppError('VALIDATION_ERROR', 'Invalid priority.', 400);

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE notices
         SET notice_type = ?, theme_id = ?, title = ?, body_text = ?,
             external_doc_url = ?, external_doc_label = ?, priority = ?,
             is_pinned = ?, is_published = ?, attachment_url = ?, attachment_label = ?,
             expires_at = ?, updated_by = ?
         WHERE id = ?`,
        [
          noticeType,
          b.themeId !== undefined ? (b.themeId ? parsePositiveInt(b.themeId, 'themeId') : null) : prev.theme_id,
          b.title?.trim() || prev.title,
          b.bodyText?.trim() || prev.body_text,
          b.externalDocUrl !== undefined ? assertOptionalHttpUrl(b.externalDocUrl, 'externalDocUrl') : prev.external_doc_url,
          b.externalDocLabel !== undefined ? (b.externalDocLabel?.trim() || null) : prev.external_doc_label,
          priority,
          b.isPinned !== undefined ? (b.isPinned ? 1 : 0) : prev.is_pinned,
          b.isPublished !== undefined ? (b.isPublished ? 1 : 0) : prev.is_published,
          b.attachmentUrl !== undefined ? assertOptionalCloudinaryUrl(b.attachmentUrl, 'attachmentUrl') : prev.attachment_url,
          b.attachmentLabel !== undefined ? (b.attachmentLabel?.trim() || null) : prev.attachment_label,
          b.expiresAt !== undefined ? b.expiresAt : prev.expires_at,
          req.user.id,
          id,
        ]
      );
      await logAdminAudit(conn, req, { sectionKey: 'notices', action: 'UPDATE', entityId: id });
    });
    return sendOk(res, { id });
  },
  remove: makeDeleteHandler('notices', 'notices'),
};

// --- 3. THEMES ---

export const themesHandlers = {
  list: async (req, res) => sendOk(res, await query(`SELECT * FROM themes ORDER BY sort_order ASC, id ASC`)),
  create: async (req, res) => {
    const b = await readJsonBody(req);
    const track = (b.track || 'BOTH').toUpperCase();
    const sceneKey = b.sceneKey || 'ai';
    if (!VALID_THEME_TRACKS.has(track)) throw new AppError('VALIDATION_ERROR', 'Invalid track.', 400);
    if (!VALID_SCENE_KEYS.has(sceneKey)) throw new AppError('VALIDATION_ERROR', 'Invalid sceneKey.', 400);
    if (!b.title?.trim() || !b.subtitle?.trim() || !b.refCode?.trim() || !b.description?.trim()) {
      throw new AppError('VALIDATION_ERROR', 'title, subtitle, refCode, and description are required.', 400);
    }

    const id = await withTransaction(async (conn) => {
      const [r] = await conn.execute(
        `INSERT INTO themes (track, title, subtitle, ref_code, scene_key, photo_url, description, sort_order, is_visible)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          track, b.title.trim(), b.subtitle.trim(), b.refCode.trim(), sceneKey,
          assertOptionalCloudinaryUrl(b.photoUrl, 'photoUrl'), b.description.trim(),
          Number.isInteger(b.sortOrder) ? b.sortOrder : 0, b.isVisible === false ? 0 : 1,
        ]
      );
      await logAdminAudit(conn, req, { sectionKey: 'themes', action: 'CREATE', entityId: r.insertId });
      return r.insertId;
    });
    return sendOk(res, { id }, null, 201);
  },
  update: async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    const b = await readJsonBody(req);
    const existing = await query(`SELECT * FROM themes WHERE id = ? LIMIT 1`, [id]);
    if (!existing.length) throw new AppError('NOT_FOUND', 'Theme not found.', 404);
    const prev = existing[0];

    const track = b.track ? b.track.toUpperCase() : prev.track;
    const sceneKey = b.sceneKey || prev.scene_key;
    if (!VALID_THEME_TRACKS.has(track)) throw new AppError('VALIDATION_ERROR', 'Invalid track.', 400);
    if (!VALID_SCENE_KEYS.has(sceneKey)) throw new AppError('VALIDATION_ERROR', 'Invalid sceneKey.', 400);

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE themes
         SET track = ?, title = ?, subtitle = ?, ref_code = ?, scene_key = ?,
             photo_url = ?, description = ?, sort_order = ?, is_visible = ?
         WHERE id = ?`,
        [
          track, b.title?.trim() || prev.title, b.subtitle?.trim() || prev.subtitle,
          b.refCode?.trim() || prev.ref_code, sceneKey,
          b.photoUrl !== undefined ? assertOptionalCloudinaryUrl(b.photoUrl, 'photoUrl') : prev.photo_url,
          b.description?.trim() || prev.description,
          Number.isInteger(b.sortOrder) ? b.sortOrder : prev.sort_order,
          b.isVisible !== undefined ? (b.isVisible ? 1 : 0) : prev.is_visible,
          id,
        ]
      );
      await logAdminAudit(conn, req, { sectionKey: 'themes', action: 'UPDATE', entityId: id });
    });
    return sendOk(res, { id });
  },
  remove: makeDeleteHandler('themes', 'themes'),
  reorder: makeReorderHandler('themes', 'themes'),
};

// --- 4. PRIZES ---

export const prizesHandlers = {
  list: async (req, res) => sendOk(res, await query(`SELECT * FROM prizes ORDER BY rank_position ASC`)),
  create: async (req, res) => {
    const b = await readJsonBody(req);
    const rankPosition = parsePositiveInt(b.rankPosition, 'rankPosition');
    if (!b.title?.trim() || !b.amount?.trim()) throw new AppError('VALIDATION_ERROR', 'title and amount are required.', 400);

    const id = await withTransaction(async (conn) => {
      const [r] = await conn.execute(
        `INSERT INTO prizes (rank_position, title, amount, tagline, rotate_deg, is_visible)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [rankPosition, b.title.trim(), b.amount.trim(), b.tagline?.trim() || null, Number(b.rotateDeg || 0), b.isVisible === false ? 0 : 1]
      );
      await logAdminAudit(conn, req, { sectionKey: 'prizes', action: 'CREATE', entityId: r.insertId });
      return r.insertId;
    });
    return sendOk(res, { id }, null, 201);
  },
  update: async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    const b = await readJsonBody(req);
    const existing = await query(`SELECT * FROM prizes WHERE id = ? LIMIT 1`, [id]);
    if (!existing.length) throw new AppError('NOT_FOUND', 'Prize not found.', 404);
    const prev = existing[0];

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE prizes SET rank_position = ?, title = ?, amount = ?, tagline = ?, rotate_deg = ?, is_visible = ? WHERE id = ?`,
        [
          b.rankPosition !== undefined ? parsePositiveInt(b.rankPosition, 'rankPosition') : prev.rank_position,
          b.title?.trim() || prev.title,
          b.amount?.trim() || prev.amount,
          b.tagline !== undefined ? (b.tagline?.trim() || null) : prev.tagline,
          b.rotateDeg !== undefined ? Number(b.rotateDeg) : prev.rotate_deg,
          b.isVisible !== undefined ? (b.isVisible ? 1 : 0) : prev.is_visible,
          id,
        ]
      );
      await logAdminAudit(conn, req, { sectionKey: 'prizes', action: 'UPDATE', entityId: id });
    });
    return sendOk(res, { id });
  },
  remove: makeDeleteHandler('prizes', 'prizes'),
};

// --- 5. TIMELINE ---

export const timelineHandlers = {
  list: async (req, res) => sendOk(res, await query(`SELECT * FROM timeline_items ORDER BY sort_order ASC, id ASC`)),
  create: async (req, res) => {
    const b = await readJsonBody(req);
    const kind = b.kind || 'parchment';
    if (!VALID_TIMELINE_KINDS.has(kind)) throw new AppError('VALIDATION_ERROR', 'Invalid timeline kind.', 400);
    if (!b.title?.trim() || !b.dateLabel?.trim() || !b.description?.trim()) {
      throw new AppError('VALIDATION_ERROR', 'title, dateLabel, and description are required.', 400);
    }

    const id = await withTransaction(async (conn) => {
      const [r] = await conn.execute(
        `INSERT INTO timeline_items (title, date_label, description, kind, exhibit_label, image_url, is_placeholder, sort_order, is_visible)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          b.title.trim(), b.dateLabel.trim(), b.description.trim(), kind,
          b.exhibitLabel?.trim() || null, assertOptionalCloudinaryUrl(b.imageUrl, 'imageUrl'),
          b.isPlaceholder ? 1 : 0, Number.isInteger(b.sortOrder) ? b.sortOrder : 0, b.isVisible === false ? 0 : 1,
        ]
      );
      await logAdminAudit(conn, req, { sectionKey: 'timeline', action: 'CREATE', entityId: r.insertId });
      return r.insertId;
    });
    return sendOk(res, { id }, null, 201);
  },
  update: async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    const b = await readJsonBody(req);
    const existing = await query(`SELECT * FROM timeline_items WHERE id = ? LIMIT 1`, [id]);
    if (!existing.length) throw new AppError('NOT_FOUND', 'Timeline item not found.', 404);
    const prev = existing[0];

    const kind = b.kind || prev.kind;
    if (!VALID_TIMELINE_KINDS.has(kind)) throw new AppError('VALIDATION_ERROR', 'Invalid timeline kind.', 400);

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE timeline_items
         SET title = ?, date_label = ?, description = ?, kind = ?, exhibit_label = ?,
             image_url = ?, is_placeholder = ?, sort_order = ?, is_visible = ?
         WHERE id = ?`,
        [
          b.title?.trim() || prev.title, b.dateLabel?.trim() || prev.date_label,
          b.description?.trim() || prev.description, kind,
          b.exhibitLabel !== undefined ? (b.exhibitLabel?.trim() || null) : prev.exhibit_label,
          b.imageUrl !== undefined ? assertOptionalCloudinaryUrl(b.imageUrl, 'imageUrl') : prev.image_url,
          b.isPlaceholder !== undefined ? (b.isPlaceholder ? 1 : 0) : prev.is_placeholder,
          Number.isInteger(b.sortOrder) ? b.sortOrder : prev.sort_order,
          b.isVisible !== undefined ? (b.isVisible ? 1 : 0) : prev.is_visible,
          id,
        ]
      );
      await logAdminAudit(conn, req, { sectionKey: 'timeline', action: 'UPDATE', entityId: id });
    });
    return sendOk(res, { id });
  },
  remove: makeDeleteHandler('timeline_items', 'timeline'),
  reorder: makeReorderHandler('timeline_items', 'timeline'),
};

// --- 6. GALLERY ---

export const galleryHandlers = {
  list: async (req, res) => sendOk(res, await query(`SELECT * FROM gallery_items ORDER BY sort_order ASC, id ASC`)),
  create: async (req, res) => {
    const b = await readJsonBody(req);
    const imageUrl = assertOptionalCloudinaryUrl(b.imageUrl, 'imageUrl');
    if (!imageUrl) throw new AppError('VALIDATION_ERROR', 'imageUrl is required.', 400);

    const id = await withTransaction(async (conn) => {
      const [r] = await conn.execute(
        `INSERT INTO gallery_items (title, caption, image_url, image_asset_id, sort_order, is_visible)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          b.title?.trim() || null, b.caption?.trim() || null, imageUrl,
          b.imageAssetId || null, Number.isInteger(b.sortOrder) ? b.sortOrder : 0, b.isVisible === false ? 0 : 1,
        ]
      );
      await logAdminAudit(conn, req, { sectionKey: 'gallery', action: 'CREATE', entityId: r.insertId });
      return r.insertId;
    });
    return sendOk(res, { id }, null, 201);
  },
  update: async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    const b = await readJsonBody(req);
    const existing = await query(`SELECT * FROM gallery_items WHERE id = ? LIMIT 1`, [id]);
    if (!existing.length) throw new AppError('NOT_FOUND', 'Gallery item not found.', 404);
    const prev = existing[0];

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE gallery_items SET title = ?, caption = ?, image_url = ?, image_asset_id = ?, sort_order = ?, is_visible = ? WHERE id = ?`,
        [
          b.title !== undefined ? (b.title?.trim() || null) : prev.title,
          b.caption !== undefined ? (b.caption?.trim() || null) : prev.caption,
          b.imageUrl !== undefined ? assertOptionalCloudinaryUrl(b.imageUrl, 'imageUrl') : prev.image_url,
          b.imageAssetId !== undefined ? b.imageAssetId : prev.image_asset_id,
          Number.isInteger(b.sortOrder) ? b.sortOrder : prev.sort_order,
          b.isVisible !== undefined ? (b.isVisible ? 1 : 0) : prev.is_visible,
          id,
        ]
      );
      await logAdminAudit(conn, req, { sectionKey: 'gallery', action: 'UPDATE', entityId: id });
    });
    return sendOk(res, { id });
  },
  remove: makeDeleteHandler('gallery_items', 'gallery'),
  reorder: makeReorderHandler('gallery_items', 'gallery'),
};

// --- 7. SPONSORS ---

export const sponsorsHandlers = {
  list: async (req, res) => sendOk(res, await query(`SELECT * FROM sponsors ORDER BY tier ASC, sort_order ASC, id ASC`)),
  create: async (req, res) => {
    const b = await readJsonBody(req);
    const tier = (b.tier || '').toUpperCase();
    if (!VALID_SPONSOR_TIERS.has(tier)) {
      throw new AppError('VALIDATION_ERROR', 'tier must be GOLD, SILVER, BRONZE, or COMMUNITY_PARTNER.', 400);
    }
    if (!b.name?.trim()) throw new AppError('VALIDATION_ERROR', 'name is required.', 400);

    const id = await withTransaction(async (conn) => {
      const [r] = await conn.execute(
        `INSERT INTO sponsors (tier, name, logo_url, website_url, sort_order, is_visible) VALUES (?, ?, ?, ?, ?, ?)`,
        [
          tier, b.name.trim(), assertOptionalCloudinaryUrl(b.logoUrl, 'logoUrl'),
          assertOptionalHttpUrl(b.websiteUrl, 'websiteUrl'),
          Number.isInteger(b.sortOrder) ? b.sortOrder : 0, b.isVisible === false ? 0 : 1,
        ]
      );
      await logAdminAudit(conn, req, { sectionKey: 'sponsors', action: 'CREATE', entityId: r.insertId });
      return r.insertId;
    });
    return sendOk(res, { id }, null, 201);
  },
  update: async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    const b = await readJsonBody(req);
    const existing = await query(`SELECT * FROM sponsors WHERE id = ? LIMIT 1`, [id]);
    if (!existing.length) throw new AppError('NOT_FOUND', 'Sponsor not found.', 404);
    const prev = existing[0];

    const tier = b.tier ? b.tier.toUpperCase() : prev.tier;
    if (!VALID_SPONSOR_TIERS.has(tier)) throw new AppError('VALIDATION_ERROR', 'Invalid sponsor tier.', 400);

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE sponsors SET tier = ?, name = ?, logo_url = ?, website_url = ?, sort_order = ?, is_visible = ? WHERE id = ?`,
        [
          tier, b.name?.trim() || prev.name,
          b.logoUrl !== undefined ? assertOptionalCloudinaryUrl(b.logoUrl, 'logoUrl') : prev.logo_url,
          b.websiteUrl !== undefined ? assertOptionalHttpUrl(b.websiteUrl, 'websiteUrl') : prev.website_url,
          Number.isInteger(b.sortOrder) ? b.sortOrder : prev.sort_order,
          b.isVisible !== undefined ? (b.isVisible ? 1 : 0) : prev.is_visible,
          id,
        ]
      );
      await logAdminAudit(conn, req, { sectionKey: 'sponsors', action: 'UPDATE', entityId: id });
    });
    return sendOk(res, { id });
  },
  remove: makeDeleteHandler('sponsors', 'sponsors'),
  reorder: makeReorderHandler('sponsors', 'sponsors'),
};

// --- 8. FAQ CATEGORIES & FAQS ---

export const faqCategoriesHandlers = {
  list: async (req, res) => sendOk(res, await query(`SELECT * FROM faq_categories ORDER BY sort_order ASC, id ASC`)),
  create: async (req, res) => {
    const b = await readJsonBody(req);
    const id = String(b.id || '').trim().toLowerCase();
    if (!/^[a-z0-9_-]{2,40}$/.test(id) || !b.label?.trim() || !b.title?.trim()) {
      throw new AppError('VALIDATION_ERROR', 'Valid slug id, label, and title are required.', 400);
    }
    await withTransaction(async (conn) => {
      await conn.execute(
        `INSERT INTO faq_categories (id, label, title, sort_order) VALUES (?, ?, ?, ?)`,
        [id, b.label.trim(), b.title.trim(), Number.isInteger(b.sortOrder) ? b.sortOrder : 0]
      );
      await logAdminAudit(conn, req, { sectionKey: 'faqs', action: 'CREATE_CATEGORY', entityId: id });
    });
    return sendOk(res, { id }, null, 201);
  },
  update: async (req, res) => {
    const id = String(req.params.id || '').trim();
    const b = await readJsonBody(req);
    const existing = await query(`SELECT * FROM faq_categories WHERE id = ? LIMIT 1`, [id]);
    if (!existing.length) throw new AppError('NOT_FOUND', 'FAQ category not found.', 404);
    const prev = existing[0];

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE faq_categories SET label = ?, title = ?, sort_order = ? WHERE id = ?`,
        [b.label?.trim() || prev.label, b.title?.trim() || prev.title, Number.isInteger(b.sortOrder) ? b.sortOrder : prev.sort_order, id]
      );
      await logAdminAudit(conn, req, { sectionKey: 'faqs', action: 'UPDATE_CATEGORY', entityId: id });
    });
    return sendOk(res, { id });
  },
  remove: makeDeleteHandler('faq_categories', 'faqs', true),
  reorder: makeReorderHandler('faq_categories', 'faqs', true),
};

export const faqsHandlers = {
  list: async (req, res) => sendOk(res, await query(`SELECT * FROM faqs ORDER BY category_id ASC, sort_order ASC, id ASC`)),
  create: async (req, res) => {
    const b = await readJsonBody(req);
    if (!b.categoryId?.trim() || !b.question?.trim() || !b.answer?.trim()) {
      throw new AppError('VALIDATION_ERROR', 'categoryId, question, and answer are required.', 400);
    }
    const id = await withTransaction(async (conn) => {
      const [r] = await conn.execute(
        `INSERT INTO faqs (category_id, question, answer, sort_order, is_visible) VALUES (?, ?, ?, ?, ?)`,
        [b.categoryId.trim(), b.question.trim(), b.answer.trim(), Number.isInteger(b.sortOrder) ? b.sortOrder : 0, b.isVisible === false ? 0 : 1]
      );
      await logAdminAudit(conn, req, { sectionKey: 'faqs', action: 'CREATE', entityId: r.insertId });
      return r.insertId;
    });
    return sendOk(res, { id }, null, 201);
  },
  update: async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    const b = await readJsonBody(req);
    const existing = await query(`SELECT * FROM faqs WHERE id = ? LIMIT 1`, [id]);
    if (!existing.length) throw new AppError('NOT_FOUND', 'FAQ not found.', 404);
    const prev = existing[0];

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE faqs SET category_id = ?, question = ?, answer = ?, sort_order = ?, is_visible = ? WHERE id = ?`,
        [
          b.categoryId?.trim() || prev.category_id,
          b.question?.trim() || prev.question,
          b.answer?.trim() || prev.answer,
          Number.isInteger(b.sortOrder) ? b.sortOrder : prev.sort_order,
          b.isVisible !== undefined ? (b.isVisible ? 1 : 0) : prev.is_visible,
          id,
        ]
      );
      await logAdminAudit(conn, req, { sectionKey: 'faqs', action: 'UPDATE', entityId: id });
    });
    return sendOk(res, { id });
  },
  remove: makeDeleteHandler('faqs', 'faqs'),
  reorder: makeReorderHandler('faqs', 'faqs'),
};