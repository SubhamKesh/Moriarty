import { AppError, readJsonBody, sendOk } from '../../core/http.js';
import {
  buildSuperAdminReferralsOverview,
  getReferralSettings,
  moderateReferralStatus,
  setReferrerBanStatus,
  updateReferralSettings,
} from '../referrals/referralService.js';

function parsePositiveInt(val, name) {
  const n = Number(val);
  if (!Number.isInteger(n) || n <= 0) {
    throw new AppError('VALIDATION_ERROR', `${name} must be a positive integer.`, 400);
  }
  return n;
}

export async function handleGetReferralSettings(_req, res) {
  const settings = await getReferralSettings();
  return sendOk(res, settings);
}

export async function handleUpdateReferralSettings(req, res) {
  const body = await readJsonBody(req);
  const updated = await updateReferralSettings(body || {}, req.user.id, req);
  return sendOk(res, updated);
}

export async function handleGetSuperAdminReferrals(req, res) {
  const filter = String(req.query?.filter || 'ALL').trim().toUpperCase();
  const allowed = new Set(['ALL', 'FLAGGED', 'CREDITED', 'PENDING', 'DISQUALIFIED']);
  const overview = await buildSuperAdminReferralsOverview({
    filter: allowed.has(filter) ? filter : 'ALL',
  });
  return sendOk(res, overview);
}

export async function handleModerateReferral(req, res) {
  const referralId = parsePositiveInt(req.params.id, 'id');
  const body = await readJsonBody(req);
  const result = await moderateReferralStatus(
    referralId,
    {
      status: body?.status,
      reason: body?.reason,
      adminNote: body?.adminNote,
    },
    req
  );
  return sendOk(res, result);
}

export async function handleToggleReferrerBan(req, res) {
  const userId = parsePositiveInt(req.params.userId, 'userId');
  const body = await readJsonBody(req);
  const result = await setReferrerBanStatus(
    userId,
    {
      isBanned: Boolean(body?.isBanned),
      reason: body?.reason,
    },
    req
  );
  return sendOk(res, result);
}
