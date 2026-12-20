import crypto from 'node:crypto';
import { query } from './db.js';
import { getOrSetCache } from './cache.js';
import {
  AppError,
  CSRF_COMPAT_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  getClientIp,
  parseCookies,
  sendError,
} from './http.js';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function getAllowedOrigins() {
  const raw = process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:5173';
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
}

/**
 * Strict CORS handler with credentials support and OPTIONS preflight.
 * Returns true if the request was fully handled (OPTIONS or rejected origin).
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @returns {boolean}
 */
export function applyCors(req, res) {
  const origin = req.headers.origin;
  const allowedOrigins = getAllowedOrigins();

  if (origin) {
    if (!allowedOrigins.has(origin)) {
      if (req.method === 'OPTIONS') {
        sendError(res, 'CORS_FORBIDDEN', 'Origin not allowed by CORS policy.', 403);
        return true;
      }
      return false;
    }
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, X-CSRF-Token, Idempotency-Key'
    );
    res.setHeader('Access-Control-Max-Age', '600');
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return true;
  }

  return false;
}

/**
 * Constant-time string comparison.
 * @param {string} a
 * @param {string} b
 */
function timingSafeStringEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Double-submit CSRF guard for mutating routes.
 * Validates X-CSRF-Token header against moriarty_csrf (or csrf_token) cookie
 * and req.session.csrfToken if present.
 */
export async function requireCsrf(req) {
  if (!MUTATING_METHODS.has(req.method)) return;

  const cookies = req.cookies || parseCookies(req);
  req.cookies = cookies;

  const cookieToken = cookies[CSRF_COOKIE_NAME] || cookies[CSRF_COMPAT_COOKIE_NAME];
  const headerToken = req.headers['x-csrf-token'];

  if (typeof headerToken !== 'string' || !headerToken) {
    throw new AppError('CSRF_INVALID', 'Missing CSRF token.', 403);
  }

  // Authoritative check: the token bound to the server-side session. The frontend
  // obtains it from the cookie or from the authenticated /auth/me response, so this
  // keeps working even when the JS-readable CSRF cookie is not visible
  // (shared-hosting proxies, cookie-domain mismatches, stale duplicate cookies).
  if (req.session?.csrfToken) {
    if (!timingSafeStringEqual(req.session.csrfToken, headerToken)) {
      throw new AppError('CSRF_INVALID', 'CSRF token does not match active session.', 403);
    }
    return;
  }

  // No session attached: fall back to classic double-submit cookie check.
  if (typeof cookieToken !== 'string' || !cookieToken) {
    throw new AppError('CSRF_INVALID', 'Missing CSRF token.', 403);
  }
  if (!timingSafeStringEqual(cookieToken, headerToken)) {
    throw new AppError('CSRF_INVALID', 'Invalid CSRF token.', 403);
  }
}

// In-memory rate limit store: key -> { count, resetAt }
const rateLimitStore = new Map();

const cleanupInterval = setInterval(() => {
  const now = Date.now();
  for (const [k, entry] of rateLimitStore.entries()) {
    if (entry.resetAt <= now) {
      rateLimitStore.delete(k);
    }
  }
}, 60_000);
cleanupInterval.unref();

/**
 * Simple IP + route-key rate limiter middleware factory.
 * @param {{ key: string, windowMs: number, max: number }} options
 */
export function rateLimit({ key, windowMs, max }) {
  return async (req, res) => {
    const ip = getClientIp(req);
    const bucketKey = `${key}:${ip}`;
    const now = Date.now();

    let entry = rateLimitStore.get(bucketKey);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      rateLimitStore.set(bucketKey, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);

    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (entry.count > max) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      throw new AppError(
        'RATE_LIMITED',
        'Too many requests. Please try again later.',
        429,
        { retryAfterSeconds: retryAfterSec }
      );
    }
  };
}

/**
 * Hash a raw session token using SHA-256 hex (matches sessions.token_hash CHAR(64)).
 * @param {string} rawToken
 * @returns {string}
 */
export function hashSessionToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

/**
 * Require a valid, non-expired session cookie and an active user account.
 * Attaches req.user and req.session.
 */
export async function requireAuth(req) {
  const cookies = req.cookies || parseCookies(req);
  req.cookies = cookies;

  const rawSid = cookies[SESSION_COOKIE_NAME];
  if (!rawSid) {
    throw new AppError('UNAUTHORIZED', 'Authentication required.', 401);
  }

  const tokenHash = hashSessionToken(rawSid);
  const rows = await query(
    `SELECT
       s.id AS session_id,
       s.csrf_token,
       s.expires_at,
       u.id AS user_id,
       u.email,
       u.role,
       u.full_name,
       u.team_id,
       u.is_leader,
       u.is_active,
       u.must_change_password,
       u.email_verified_at,
       u.totp_enabled,
       u.onboarding_step,
       u.phone,
       u.college_name,
       u.profile_image_url,
       u.selected_track,
       t.team_name,
       t.team_code,
       t.track AS team_track
     FROM sessions s
     INNER JOIN users u ON u.id = s.user_id
     LEFT JOIN teams t ON t.id = u.team_id
     WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP()
     LIMIT 1`,
    [tokenHash]
  );

  if (!rows.length) {
    throw new AppError('UNAUTHORIZED', 'Session is invalid or has expired.', 401);
  }

  const row = rows[0];
  if (!row.is_active) {
    throw new AppError('ACCOUNT_SUSPENDED', 'This account has been suspended.', 403);
  }

  req.session = {
    id: row.session_id,
    csrfToken: row.csrf_token,
    expiresAt: row.expires_at,
  };

  req.user = {
    id: row.user_id,
    email: row.email,
    role: row.role,
    fullName: row.full_name,
    teamId: row.team_id,
    isLeader: Boolean(row.is_leader),
    isActive: Boolean(row.is_active),
    mustChangePassword: Boolean(row.must_change_password),
    emailVerifiedAt: row.email_verified_at,
    totpEnabled: Boolean(row.totp_enabled),
    onboardingStep: row.onboarding_step,
    phone: row.phone || null,
    collegeName: row.college_name || null,
    profileImageUrl: row.profile_image_url || null,
    selectedTrack: row.selected_track || null,
    teamName: row.team_name || null,
    teamCode: row.team_code || null,
    teamTrack: row.team_track || null,
  };
}

/**
 * Restrict a route to one or more allowed roles (USER, JUDGE, ADMIN, SUPER_ADMIN).
 * Must run after requireAuth.
 * @param {...('USER'|'JUDGE'|'ADMIN'|'SUPER_ADMIN')} roles
 */
export function requireRole(...roles) {
  const allowed = new Set(roles);
  return async (req) => {
    if (!req.user) {
      throw new AppError('UNAUTHORIZED', 'Authentication required.', 401);
    }
    if (!allowed.has(req.user.role)) {
      throw new AppError(
        'FORBIDDEN',
        'You do not have permission to access this resource.',
        403
      );
    }
  };
}

/**
 * Modular Admin section permission guard.
 * Automatically allows SUPER_ADMIN, checks admin_permissions for ADMIN, and blocks USER/JUDGE.
 * Must run after requireAuth.
 * @param {string} sectionKey
 */
export function requireSection(sectionKey) {
  return async (req) => {
    if (!req.user) {
      throw new AppError('UNAUTHORIZED', 'Authentication required.', 401);
    }
    if (req.user.role === 'SUPER_ADMIN') {
      return;
    }
    if (req.user.role !== 'ADMIN') {
      throw new AppError(
        'FORBIDDEN',
        'You do not have permission to access this section.',
        403
      );
    }

    const allowedSections = await getOrSetCache(
      `auth:admin_perms:${req.user.id}`,
      60_000,
      async () => {
        const rows = await query(
          `SELECT section_key FROM admin_permissions WHERE admin_id = ?`,
          [req.user.id]
        );
        return new Set(rows.map((r) => r.section_key));
      }
    );

    if (!allowedSections.has(sectionKey)) {
      throw new AppError(
        'SECTION_FORBIDDEN',
        `Access to section "${sectionKey}" has not been granted.`,
        403
      );
    }
  };
}
