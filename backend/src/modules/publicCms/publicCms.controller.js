import { AppError, getClientIp, readJsonBody, sendOk } from '../../core/http.js';
import { formatMaintenancePublic, getMaintenanceState } from '../../core/maintenanceService.js';
import {
  createContactInquiry,
  getPublicBootstrap,
  getPublicFaqs,
  getPublicGallery,
  getPublicNotices,
  getPublicTerms,
  lookupTeamByCode,
} from './publicCms.service.js';

const VALID_NOTICE_TYPES = new Set(['GENERAL', 'PROBLEM_STATEMENT', 'RESULT']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TEAM_CODE_REGEX = /^[A-Z0-9]{8}$/;

export async function handleBootstrap(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('X-LiteSpeed-Cache-Control', 'no-cache');
  const data = await getPublicBootstrap();
  return sendOk(res, data);
}

export async function handleGetMaintenance(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('X-LiteSpeed-Cache-Control', 'no-cache');
  const state = await getMaintenanceState();
  return sendOk(res, formatMaintenancePublic(state));
}

export async function handleGetGallery(req, res) {
  const data = await getPublicGallery();
  return sendOk(res, data);
}

export async function handleGetFaqs(req, res) {
  const rawPage = Number.parseInt(req.query.page ?? '1', 10);
  const rawLimit = Number.parseInt(req.query.limit ?? '10', 10);

  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 50) : 10;
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const rawSearch = req.query.q ?? req.query.search;
  const search = typeof rawSearch === 'string' ? rawSearch.trim() : '';

  const { data, meta } = await getPublicFaqs({ page, limit, category, search });
  return sendOk(res, data, meta);
}

export async function handleGetTerms(req, res) {
  const data = await getPublicTerms();
  return sendOk(res, data);
}

export async function handleGetNotices(req, res) {
  const rawType = typeof req.query.type === 'string' ? req.query.type.trim().toUpperCase() : '';
  const rawThemeId = typeof req.query.themeId === 'string' ? req.query.themeId.trim() : '';

  if (rawType && !VALID_NOTICE_TYPES.has(rawType)) {
    throw new AppError(
      'VALIDATION_ERROR',
      'Invalid notice type. Allowed values: GENERAL, PROBLEM_STATEMENT, RESULT.',
      400
    );
  }

  let themeId = null;
  if (rawThemeId) {
    const parsedThemeId = Number.parseInt(rawThemeId, 10);
    if (!Number.isInteger(parsedThemeId) || parsedThemeId <= 0 || String(parsedThemeId) !== rawThemeId) {
      throw new AppError('VALIDATION_ERROR', 'themeId must be a positive integer.', 400);
    }
    themeId = parsedThemeId;
  }

  const data = await getPublicNotices({ type: rawType || null, themeId });
  return sendOk(res, data);
}

export async function handleCreateInquiry(req, res) {
  const body = await readJsonBody(req);

  const senderName = typeof body.senderName === 'string' ? body.senderName.trim() : '';
  const senderEmail = typeof body.senderEmail === 'string' ? body.senderEmail.trim().toLowerCase() : '';
  const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  const details = {};
  if (!senderName || senderName.length < 2 || senderName.length > 120) {
    details.senderName = 'Name must be between 2 and 120 characters.';
  }
  if (!senderEmail || senderEmail.length > 255 || !EMAIL_REGEX.test(senderEmail)) {
    details.senderEmail = 'A valid email address is required.';
  }
  if (!subject || subject.length < 3 || subject.length > 200) {
    details.subject = 'Subject must be between 3 and 200 characters.';
  }
  if (!message || message.length < 10 || message.length > 5000) {
    details.message = 'Message must be between 10 and 5000 characters.';
  }

  if (Object.keys(details).length > 0) {
    throw new AppError('VALIDATION_ERROR', 'Please fix the highlighted contact form fields.', 400, details);
  }

  const data = await createContactInquiry({
    senderName,
    senderEmail,
    subject,
    message,
    ipAddress: getClientIp(req),
  });

  return sendOk(res, data, null, 201);
}

export async function handleTeamLookup(req, res) {
  const code = typeof req.query.code === 'string' ? req.query.code.trim().toUpperCase() : '';

  if (!TEAM_CODE_REGEX.test(code)) {
    throw new AppError(
      'INVALID_TEAM_CODE',
      'Team code must be an 8-character alphanumeric code.',
      400
    );
  }

  const data = await lookupTeamByCode(code);
  return sendOk(res, data);
}