import { query } from './db.js';
import { SESSION_COOKIE_NAME, parseCookies } from './http.js';
import { hashSessionToken } from './middleware.js';
import {
  buildMaintenanceError,
  computeRetryAfterSeconds,
  getMaintenanceState,
} from './maintenanceService.js';

// Always reachable regardless of maintenance state.
// Login & MFA endpoints perform their own SUPER_ADMIN-only check once credentials are verified.
const ALWAYS_ALLOWED_ROUTES = new Set([
  'GET /api/v1/health',
  'GET /api/v1/public/bootstrap',
  'GET /api/v1/public/maintenance',
  'GET /api/v1/auth/me',
  'POST /api/v1/auth/logout',
  'POST /api/v1/auth/login',
  'POST /api/v1/auth/mfa/verify',
  'POST /api/v1/auth/mfa/confirm-setup',
  'POST /api/v1/auth/admin/2fa/verify',
  'POST /api/v1/auth/admin/2fa/confirm-setup',
]);

// Read-only public CMS subpage endpoints allowed when allowPublicSubpages is enabled.
const PUBLIC_SUBPAGE_ROUTES = new Set([
  'GET /api/v1/public/gallery',
  'GET /api/v1/public/faqs',
  'GET /api/v1/public/terms',
  'GET /api/v1/public/notices',
]);

/**
 * Lightweight session check to see whether the incoming cookie belongs to an active SUPER_ADMIN.
 */
async function isSuperAdminSession(req) {
  const cookies = req.cookies || parseCookies(req);
  req.cookies = cookies;
  const rawSid = cookies[SESSION_COOKIE_NAME];
  if (!rawSid) return false;

  const tokenHash = hashSessionToken(rawSid);
  const rows = await query(
    `SELECT u.role, u.is_active
     FROM sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP()
     LIMIT 1`,
    [tokenHash]
  );

  if (!rows.length) return false;
  return Boolean(rows[0].is_active) && rows[0].role === 'SUPER_ADMIN';
}

/**
 * Global maintenance mode gate executed by router.js before route handlers.
 * Allows SUPER_ADMIN full access and blocks USER, JUDGE, ADMIN, and unauthenticated visitors
 * on all non-whitelisted endpoints with HTTP 503 MAINTENANCE_MODE.
 */
export async function enforceMaintenanceMode(req, res) {
  const method = (req.method || 'GET').toUpperCase();
  const routeKey = `${method} ${req.pathname}`;

  if (ALWAYS_ALLOWED_ROUTES.has(routeKey)) {
    return;
  }

  const maintenance = await getMaintenanceState();
  if (!maintenance.isEnabled) {
    return;
  }

  if (maintenance.allowPublicSubpages && PUBLIC_SUBPAGE_ROUTES.has(routeKey)) {
    return;
  }

  if (await isSuperAdminSession(req)) {
    return;
  }

  const retryAfter = computeRetryAfterSeconds(maintenance);
  if (retryAfter !== null) {
    res.setHeader('Retry-After', String(retryAfter));
  }
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('X-LiteSpeed-Cache-Control', 'no-cache');

  throw buildMaintenanceError(maintenance);
}
