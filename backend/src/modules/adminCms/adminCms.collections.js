import { query, withTransaction } from '../../core/db.js';
import { AppError, readJsonBody, sendOk } from '../../core/http.js';
import {
  assertOptionalCloudinaryUrl,
  assertOptionalHttpUrl,
  logAdminAudit,
  parsePositiveInt,
} from './adminCms.helpers.js';

const CUSTOM_TYPE_RE = /^[A-Z0-9_]{1,64}$/;

function normalizeCustomType(raw, fieldName) {
  const normalized = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!normalized || !CUSTOM_TYPE_RE.test(normalized)) {
    throw new AppError('VALIDATION_ERROR', `${fieldName} must be 1–64 alphanumeric characters.`, 400);
  }
  return normalized;
}

const VALID_NOTICE_TYPES = new Set(['GENERAL', 'PROBLEM_STATEMENT', 'RESULT']);
const VALID_PRIORITIES = new Set(['NORMAL', 'IMPORTANT', 'URGENT']);
const VALID_THEME_TRACKS = new Set(['HARDWARE', 'SOFTWARE', 'BOTH']);
const VALID_SCENE_KEYS = new Set(['ai', 'cyber', 'chain', 'robot', 'fin', 'earth']);
const VALID_TIMELINE_KINDS = new Set(['parchment', 'gazette', 'envelope', 'polaroid', 'telegram', 'certificate']);
function normalizeSponsorTier(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
}
const VALID_PRIZE_MODES = new Set(['SINGLE_SUMMARY', 'SPLIT_RANKED']);
const VALID_GALLERY_TYPES = new Set(['PHOTO', 'VIDEO']);

function isValidYouTubeUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    return host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be' || host === 'youtube-nocookie.com';
  } catch {
    return false;
  }
}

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

function mapOrganiser(r) {
  return {
    id: r.id,
    name: r.name,
    role: r.role,
    teamGroup: r.team_group,
    chapter: r.team_group,
    photoUrl: r.photo_url,
    bio: r.bio,
    linkedinUrl: r.linkedin_url,
    linkedin: r.linkedin_url,
    instagramUrl: r.instagram_url,
    instagram: r.instagram_url,
    email: r.email,
    sortOrder: r.sort_order,
    isVisible: Boolean(r.is_visible),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export const organisersHandlers = {
  list: async (req, res) => {
    const rows = await query(`SELECT * FROM organisers ORDER BY sort_order ASC, id ASC`);
    return sendOk(res, rows.map(mapOrganiser));
  },
  create: async (req, res) => {
    const b = await readJsonBody(req);
    if (b.phone !== undefined) throw new AppError('VALIDATION_ERROR', 'Phone numbers are not allowed for organisers.', 400);
    if (!b.name?.trim() || !b.role?.trim()) throw new AppError('VALIDATION_ERROR', 'name and role are required.', 400);

    const photoUrl = assertOptionalCloudinaryUrl(b.photoUrl, 'photoUrl');
    const linkedinUrl = assertOptionalHttpUrl(b.linkedinUrl ?? b.linkedin, 'linkedinUrl');
    const instagramUrl = assertOptionalHttpUrl(b.instagramUrl ?? b.instagram, 'instagramUrl');
    const teamGroup = (b.teamGroup ?? b.chapter ?? b.club ?? '').trim() || null;

    const id = await withTransaction(async (conn) => {
      const [r] = await conn.execute(
        `INSERT INTO organisers (name, role, team_group, photo_url, bio, linkedin_url, instagram_url, email, sort_order, is_visible)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          b.name.trim(), b.role.trim(), teamGroup, photoUrl,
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

    const rawTeamGroup = b.teamGroup !== undefined ? b.teamGroup : (b.chapter !== undefined ? b.chapter : b.club);
    const rawLinkedin = b.linkedinUrl !== undefined ? b.linkedinUrl : b.linkedin;
    const rawInstagram = b.instagramUrl !== undefined ? b.instagramUrl : b.instagram;

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE organisers
         SET name = ?, role = ?, team_group = ?, photo_url = ?, bio = ?,
             linkedin_url = ?, instagram_url = ?, email = ?, sort_order = ?, is_visible = ?
         WHERE id = ?`,
        [
          b.name?.trim() || prev.name,
          b.role?.trim() || prev.role,
          rawTeamGroup !== undefined ? (rawTeamGroup?.trim() || null) : prev.team_group,
          b.photoUrl !== undefined ? assertOptionalCloudinaryUrl(b.photoUrl, 'photoUrl') : prev.photo_url,
          b.bio !== undefined ? b.bio : prev.bio,
          rawLinkedin !== undefined ? assertOptionalHttpUrl(rawLinkedin, 'linkedinUrl') : prev.linkedin_url,
          rawInstagram !== undefined ? assertOptionalHttpUrl(rawInstagram, 'instagramUrl') : prev.instagram_url,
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

function mapNotice(r) {
  return {
    id: r.id,
    noticeType: r.notice_type,
    type: r.notice_type,
    themeId: r.theme_id,
    title: r.title,
    bodyText: r.body_text,
    summary: r.body_text,
    externalDocUrl: r.external_doc_url,
    externalUrl: r.external_doc_url,
    externalDocLabel: r.external_doc_label,
    priority: r.priority,
    isPinned: Boolean(r.is_pinned),
    isPublished: Boolean(r.is_published),
    attachmentUrl: r.attachment_url,
    attachmentLabel: r.attachment_label,
    publishedAt: r.published_at,
    expiresAt: r.expires_at,
  };
}

export const noticesHandlers = {
  list: async (req, res) => {
    const rows = await query(`SELECT * FROM notices ORDER BY is_pinned DESC, published_at DESC, id DESC`);
    return sendOk(res, rows.map(mapNotice));
  },
  create: async (req, res) => {
    const b = await readJsonBody(req);
    const noticeType = (b.noticeType || b.type || 'GENERAL').toUpperCase();
    const priority = (b.priority || 'NORMAL').toUpperCase();
    const bodyText = String(b.bodyText ?? b.summary ?? '').trim();
    if (!VALID_NOTICE_TYPES.has(noticeType)) throw new AppError('VALIDATION_ERROR', 'Invalid noticeType.', 400);
    if (!VALID_PRIORITIES.has(priority)) throw new AppError('VALIDATION_ERROR', 'Invalid priority.', 400);
    if (!b.title?.trim() || !bodyText) throw new AppError('VALIDATION_ERROR', 'title and bodyText are required.', 400);

    const themeId = b.themeId ? parsePositiveInt(b.themeId, 'themeId') : null;
    const externalDocUrl = assertOptionalHttpUrl(b.externalDocUrl ?? b.externalUrl, 'externalDocUrl');
    const attachmentUrl = assertOptionalCloudinaryUrl(b.attachmentUrl, 'attachmentUrl');

    const id = await withTransaction(async (conn) => {
      const [r] = await conn.execute(
        `INSERT INTO notices (notice_type, theme_id, title, body_text, external_doc_url, external_doc_label,
                              priority, is_pinned, is_published, attachment_url, attachment_label, expires_at, created_by, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          noticeType, themeId, b.title.trim(), bodyText,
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

    const noticeType = (b.noticeType || b.type) ? String(b.noticeType || b.type).toUpperCase() : prev.notice_type;
    const priority = b.priority ? b.priority.toUpperCase() : prev.priority;
    if (!VALID_NOTICE_TYPES.has(noticeType)) throw new AppError('VALIDATION_ERROR', 'Invalid noticeType.', 400);
    if (!VALID_PRIORITIES.has(priority)) throw new AppError('VALIDATION_ERROR', 'Invalid priority.', 400);

    const rawBodyText = b.bodyText !== undefined ? b.bodyText : b.summary;
    const rawExternalUrl = b.externalDocUrl !== undefined ? b.externalDocUrl : b.externalUrl;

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
          rawBodyText !== undefined ? String(rawBodyText).trim() || prev.body_text : prev.body_text,
          rawExternalUrl !== undefined ? assertOptionalHttpUrl(rawExternalUrl, 'externalDocUrl') : prev.external_doc_url,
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

function mapTheme(r) {
  return {
    id: r.id,
    track: r.track,
    title: r.title,
    subtitle: r.subtitle,
    refCode: r.ref_code,
    sceneKey: r.scene_key,
    photoUrl: r.photo_url,
    description: r.description,
    sortOrder: r.sort_order,
    isVisible: Boolean(r.is_visible),
  };
}

export const themesHandlers = {
  list: async (req, res) => {
    const rows = await query(`SELECT * FROM themes ORDER BY sort_order ASC, id ASC`);
    return sendOk(res, rows.map(mapTheme));
  },
  create: async (req, res) => {
    const b = await readJsonBody(req);
    const track = (b.track || 'BOTH').toUpperCase();
    const sceneKey = b.sceneKey || 'ai';
    if (!VALID_THEME_TRACKS.has(track)) throw new AppError('VALIDATION_ERROR', 'Invalid track.', 400);
    if (!VALID_SCENE_KEYS.has(sceneKey)) throw new AppError('VALIDATION_ERROR', 'Invalid sceneKey.', 400);
    if (!b.title?.trim() || !b.refCode?.trim() || !b.description?.trim()) {
      throw new AppError('VALIDATION_ERROR', 'title, refCode, and description are required.', 400);
    }

    const subtitle = typeof b.subtitle === 'string' ? b.subtitle.trim() : '';

    const id = await withTransaction(async (conn) => {
      const [r] = await conn.execute(
        `INSERT INTO themes (track, title, subtitle, ref_code, scene_key, photo_url, description, sort_order, is_visible)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          track, b.title.trim(), subtitle, b.refCode.trim(), sceneKey,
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
          track, b.title?.trim() || prev.title,
          b.subtitle !== undefined ? String(b.subtitle || '').trim() : prev.subtitle,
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

function mapPrize(r) {
  return {
    id: r.id,
    rankPosition: r.rank_position,
    rank: r.rank_position,
    title: r.title,
    amount: r.amount,
    tagline: r.tagline,
    rotateDeg: r.rotate_deg,
    isVisible: Boolean(r.is_visible),
  };
}

export async function handleUpdatePrizeMode(req, res) {
  const b = await readJsonBody(req);
  const mode = typeof b.prizeDisplayMode === 'string' ? b.prizeDisplayMode.trim().toUpperCase() : '';
  if (!VALID_PRIZE_MODES.has(mode)) {
    throw new AppError('VALIDATION_ERROR', 'prizeDisplayMode must be SINGLE_SUMMARY or SPLIT_RANKED.', 400);
  }

  const rawHeadline = b.prizeSummaryHeadline ?? b.prizeSummaryText;
  const rawSubtext = b.prizeSummarySubtext ?? b.prizeSummarySubtitle;

  const result = await withTransaction(async (conn) => {
    const [rows] = await conn.execute(`SELECT * FROM site_settings WHERE id = 1 FOR UPDATE`);
    if (!rows.length) throw new AppError('NOT_FOUND', 'Site settings not initialized.', 404);
    const prev = rows[0];

    const nextHeadline = typeof rawHeadline === 'string' && rawHeadline.trim()
      ? rawHeadline.trim()
      : prev.prize_summary_headline;
    const nextSubtext = rawSubtext !== undefined ? rawSubtext : prev.prize_summary_subtext;

    await conn.execute(
      `UPDATE site_settings
       SET prize_display_mode = ?, prize_summary_headline = ?, prize_summary_subtext = ?,
           version = version + 1, updated_by = ?
       WHERE id = 1`,
      [mode, nextHeadline, nextSubtext, req.user.id]
    );

    await logAdminAudit(conn, req, {
      sectionKey: 'prizes',
      action: 'UPDATE_PRIZE_MODE',
      entityId: 1,
      beforeSnapshot: { prizeDisplayMode: prev.prize_display_mode, headline: prev.prize_summary_headline },
      afterSnapshot: { prizeDisplayMode: mode, headline: nextHeadline },
    });

    return {
      prizeDisplayMode: mode,
      prizeSummaryHeadline: nextHeadline,
      prizeSummaryText: nextHeadline,
      prizeSummarySubtext: nextSubtext,
    };
  });

  return sendOk(res, result);
}

export const prizesHandlers = {
  list: async (req, res) => {
    const [rows, settingsRows] = await Promise.all([
      query(`SELECT * FROM prizes ORDER BY rank_position ASC`),
      query(`SELECT prize_display_mode, prize_summary_headline, prize_summary_subtext FROM site_settings WHERE id = 1 LIMIT 1`),
    ]);
    const ss = settingsRows[0] || {};
    return sendOk(res, {
      items: rows.map(mapPrize),
      prizeDisplayMode: ss.prize_display_mode || 'SINGLE_SUMMARY',
      prizeSummaryHeadline: ss.prize_summary_headline || '₹1 Lakh+',
      prizeSummaryText: ss.prize_summary_headline || '₹1 Lakh+',
      prizeSummarySubtext: ss.prize_summary_subtext || '',
    });
  },
  create: async (req, res) => {
    const b = await readJsonBody(req);
    const rankPosition = parsePositiveInt(b.rankPosition ?? b.rank, 'rankPosition');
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

    const rawRank = b.rankPosition !== undefined ? b.rankPosition : b.rank;

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE prizes SET rank_position = ?, title = ?, amount = ?, tagline = ?, rotate_deg = ?, is_visible = ? WHERE id = ?`,
        [
          rawRank !== undefined ? parsePositiveInt(rawRank, 'rankPosition') : prev.rank_position,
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

function mapTimeline(r) {
  return {
    id: r.id,
    title: r.title,
    dateLabel: r.date_label,
    date: r.date_label,
    description: r.description,
    kind: r.kind,
    exhibitLabel: r.exhibit_label,
    imageUrl: r.image_url,
    isPlaceholder: Boolean(r.is_placeholder),
    sortOrder: r.sort_order,
    isVisible: Boolean(r.is_visible),
  };
}

export const timelineHandlers = {
  list: async (req, res) => {
    const rows = await query(`SELECT * FROM timeline_items ORDER BY sort_order ASC, id ASC`);
    return sendOk(res, rows.map(mapTimeline));
  },
  create: async (req, res) => {
    const b = await readJsonBody(req);
    const kind = b.kind || 'parchment';
    const dateLabel = String(b.dateLabel ?? b.date ?? '').trim();
    const description = typeof b.description === 'string' ? b.description.trim() : '';
    if (!VALID_TIMELINE_KINDS.has(kind)) throw new AppError('VALIDATION_ERROR', 'Invalid timeline kind.', 400);
    if (!b.title?.trim() || !dateLabel) {
      throw new AppError('VALIDATION_ERROR', 'title and dateLabel are required.', 400);
    }

    const id = await withTransaction(async (conn) => {
      const [r] = await conn.execute(
        `INSERT INTO timeline_items (title, date_label, description, kind, exhibit_label, image_url, is_placeholder, sort_order, is_visible)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          b.title.trim(), dateLabel, description, kind,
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
    const rawDate = b.dateLabel !== undefined ? b.dateLabel : b.date;

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE timeline_items
         SET title = ?, date_label = ?, description = ?, kind = ?, exhibit_label = ?,
             image_url = ?, is_placeholder = ?, sort_order = ?, is_visible = ?
         WHERE id = ?`,
        [
          b.title?.trim() || prev.title,
          rawDate !== undefined ? (String(rawDate).trim() || prev.date_label) : prev.date_label,
          b.description !== undefined ? String(b.description || '').trim() : prev.description,
          kind,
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

// --- 6. GALLERY (Photos & YouTube Videos) ---

function mapGalleryItem(r) {
  return {
    id: r.id,
    mediaType: r.media_type || (r.youtube_url ? 'VIDEO' : 'PHOTO'),
    title: r.title,
    caption: r.caption,
    imageUrl: r.image_url,
    youtubeUrl: r.youtube_url || null,
    thumbnailUrl: r.thumbnail_url || r.image_url || null,
    imageAssetId: r.image_asset_id,
    sortOrder: r.sort_order,
    isVisible: Boolean(r.is_visible),
  };
}

export const galleryHandlers = {
  list: async (req, res) => {
    const rows = await query(`SELECT * FROM gallery_items ORDER BY sort_order ASC, id ASC`);
    return sendOk(res, rows.map(mapGalleryItem));
  },
  create: async (req, res) => {
    const b = await readJsonBody(req);
    const mediaType = String(b.mediaType || (b.youtubeUrl ? 'VIDEO' : 'PHOTO')).trim().toUpperCase();
    if (!VALID_GALLERY_TYPES.has(mediaType)) {
      throw new AppError('VALIDATION_ERROR', 'mediaType must be PHOTO or VIDEO.', 400);
    }

    const imageUrl = assertOptionalCloudinaryUrl(b.imageUrl, 'imageUrl');
    const thumbnailUrl = assertOptionalCloudinaryUrl(b.thumbnailUrl, 'thumbnailUrl');
    const youtubeUrl = b.youtubeUrl ? String(b.youtubeUrl).trim() : null;

    if (mediaType === 'PHOTO' && !imageUrl) {
      throw new AppError('VALIDATION_ERROR', 'imageUrl is required for PHOTO posts.', 400);
    }
    if (mediaType === 'VIDEO' && !isValidYouTubeUrl(youtubeUrl)) {
      throw new AppError('VALIDATION_ERROR', 'A valid YouTube URL is required for VIDEO posts.', 400);
    }

    const id = await withTransaction(async (conn) => {
      const [r] = await conn.execute(
        `INSERT INTO gallery_items (media_type, title, caption, image_url, youtube_url, thumbnail_url, image_asset_id, sort_order, is_visible)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          mediaType,
          b.title?.trim() || null,
          b.caption?.trim() || null,
          mediaType === 'PHOTO' ? imageUrl : (imageUrl || thumbnailUrl || null),
          mediaType === 'VIDEO' ? youtubeUrl : null,
          mediaType === 'VIDEO' ? (thumbnailUrl || imageUrl || null) : null,
          b.imageAssetId || null,
          Number.isInteger(b.sortOrder) ? b.sortOrder : 0,
          b.isVisible === false ? 0 : 1,
        ]
      );
      await logAdminAudit(conn, req, { sectionKey: 'gallery', action: 'CREATE', entityId: r.insertId, afterSnapshot: { mediaType, title: b.title?.trim() || null } });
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

    const mediaType = b.mediaType ? String(b.mediaType).trim().toUpperCase() : (prev.media_type || 'PHOTO');
    if (!VALID_GALLERY_TYPES.has(mediaType)) {
      throw new AppError('VALIDATION_ERROR', 'mediaType must be PHOTO or VIDEO.', 400);
    }

    const nextImageUrl = b.imageUrl !== undefined ? assertOptionalCloudinaryUrl(b.imageUrl, 'imageUrl') : prev.image_url;
    const nextThumbUrl = b.thumbnailUrl !== undefined ? assertOptionalCloudinaryUrl(b.thumbnailUrl, 'thumbnailUrl') : prev.thumbnail_url;
    const nextYoutubeUrl = b.youtubeUrl !== undefined ? (b.youtubeUrl?.trim() || null) : prev.youtube_url;

    if (mediaType === 'PHOTO' && !nextImageUrl) {
      throw new AppError('VALIDATION_ERROR', 'imageUrl is required for PHOTO posts.', 400);
    }
    if (mediaType === 'VIDEO' && !isValidYouTubeUrl(nextYoutubeUrl)) {
      throw new AppError('VALIDATION_ERROR', 'A valid YouTube URL is required for VIDEO posts.', 400);
    }

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE gallery_items
         SET media_type = ?, title = ?, caption = ?, image_url = ?, youtube_url = ?, thumbnail_url = ?,
             image_asset_id = ?, sort_order = ?, is_visible = ?
         WHERE id = ?`,
        [
          mediaType,
          b.title !== undefined ? (b.title?.trim() || null) : prev.title,
          b.caption !== undefined ? (b.caption?.trim() || null) : prev.caption,
          nextImageUrl,
          mediaType === 'VIDEO' ? nextYoutubeUrl : null,
          mediaType === 'VIDEO' ? nextThumbUrl : null,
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

function mapSponsor(r) {
  return {
    id: r.id,
    tier: r.tier,
    name: r.name,
    logoUrl: r.logo_url,
    websiteUrl: r.website_url,
    sortOrder: r.sort_order,
    isVisible: Boolean(r.is_visible),
  };
}

export const sponsorsHandlers = {
  list: async (req, res) => {
    const rows = await query(`SELECT * FROM sponsors ORDER BY tier ASC, sort_order ASC, id ASC`);
    return sendOk(res, rows.map(mapSponsor));
  },
  create: async (req, res) => {
    const b = await readJsonBody(req);
    const tier = normalizeSponsorTier(b.tier);
    if (!tier || tier.length < 2) {
      throw new AppError('VALIDATION_ERROR', 'A valid sponsor tier or section is required.', 400);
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

    const tier = b.tier ? normalizeSponsorTier(b.tier) : prev.tier;
    if (!tier || tier.length < 2) throw new AppError('VALIDATION_ERROR', 'Invalid sponsor tier.', 400);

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
  list: async (req, res) => {
    const rows = await query(`SELECT * FROM faq_categories ORDER BY sort_order ASC, id ASC`);
    return sendOk(
      res,
      rows.map((r) => ({
        id: r.id,
        label: r.label,
        title: r.title,
        sortOrder: r.sort_order,
      }))
    );
  },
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
  list: async (req, res) => {
    const rows = await query(
      `SELECT f.*, c.label AS category_label, c.title AS category_title
       FROM faqs f
       LEFT JOIN faq_categories c ON c.id = f.category_id
       ORDER BY f.category_id ASC, f.sort_order ASC, f.id ASC`
    );
    return sendOk(
      res,
      rows.map((r) => ({
        id: r.id,
        categoryId: r.category_id,
        category: r.category_label || r.category_id,
        categoryLabel: r.category_label || r.category_id,
        categoryTitle: r.category_title || r.category_label || r.category_id,
        question: r.question,
        answer: r.answer,
        sortOrder: r.sort_order,
        isVisible: Boolean(r.is_visible),
      }))
    );
  },
  create: async (req, res) => {
    const b = await readJsonBody(req);
    const categoryId = String(b.categoryId || '').trim().toLowerCase();
    if (!categoryId || !b.question?.trim() || !b.answer?.trim()) {
      throw new AppError('VALIDATION_ERROR', 'categoryId, question, and answer are required.', 400);
    }
    const id = await withTransaction(async (conn) => {
      const [r] = await conn.execute(
        `INSERT INTO faqs (category_id, question, answer, sort_order, is_visible) VALUES (?, ?, ?, ?, ?)`,
        [categoryId, b.question.trim(), b.answer.trim(), Number.isInteger(b.sortOrder) ? b.sortOrder : 0, b.isVisible === false ? 0 : 1]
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
          b.categoryId?.trim().toLowerCase() || prev.category_id,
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