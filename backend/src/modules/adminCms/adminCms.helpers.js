import { AppError, getClientIp } from '../../core/http.js';
import { isValidCloudinaryUrl } from '../../core/cloudinarySign.js';
import { writeAuditLog } from '../../core/auditService.js';

export const ADMIN_UPLOAD_PURPOSE_TO_SECTION = {
  organiser_photo: 'organisers',
  developer_photo: 'developers',
  gallery_photo: 'gallery',
  theme_photo: 'themes',
  timeline_image: 'timeline',
  sponsor_logo: 'sponsors',
  campus_map: 'how_to_reach',
  site_document: 'site_settings',
  notice_attachment: 'notices',
};

export function parsePositiveInt(raw, fieldName = 'id') {
  const num = Number.parseInt(String(raw ?? ''), 10);
  if (!Number.isInteger(num) || num <= 0 || String(num) !== String(raw).trim()) {
    throw new AppError('VALIDATION_ERROR', `${fieldName} must be a positive integer.`, 400);
  }
  return num;
}

export function parsePagination(queryObj, defaultLimit = 20, maxLimit = 100) {
  const rawPage = Number.parseInt(queryObj.page ?? '1', 10);
  const rawLimit = Number.parseInt(queryObj.limit ?? String(defaultLimit), 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, maxLimit) : defaultLimit;
  return { page, limit, offset: (page - 1) * limit };
}

export function parseJsonField(value, fallback) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function assertOptionalCloudinaryUrl(url, fieldName) {
  if (url === null || url === undefined || url === '') return null;
  if (typeof url !== 'string' || !isValidCloudinaryUrl(url.trim())) {
    throw new AppError(
      'INVALID_MEDIA_URL',
      `${fieldName} must be a valid Cloudinary URL.`,
      400
    );
  }
  return url.trim();
}

export function assertOptionalHttpUrl(url, fieldName) {
  if (url === null || url === undefined || url === '') return null;
  if (typeof url !== 'string') {
    throw new AppError('VALIDATION_ERROR', `${fieldName} must be a valid URL.`, 400);
  }
  const trimmed = url.trim();
  if (!/^https?:\/\/.+/i.test(trimmed)) {
    throw new AppError('VALIDATION_ERROR', `${fieldName} must start with http:// or https://.`, 400);
  }
  return trimmed;
}

/**
 * Prevents Excel/Sheets CSV formula injection (=, +, -, @, tab, CR).
 */
export function sanitizeCsvCell(value) {
  if (value === null || value === undefined) return '""';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export async function logAdminAudit(dbOrConn, req, { sectionKey, action, entityId = null, beforeSnapshot = null, afterSnapshot = null }) {
  await writeAuditLog(dbOrConn, {
    actorId: req.user.id,
    actorEmail: req.user.email,
    actorRole: req.user.role,
    sectionKey,
    action,
    entityId: entityId !== null ? String(entityId) : null,
    beforeSnapshot,
    afterSnapshot,
    ipAddress: getClientIp(req),
  });
}