import crypto from 'node:crypto';
import { AppError, getClientIp, setSessionCookies } from '../../core/http.js';
import { hashSessionToken } from '../../core/middleware.js';

export const OTP_TTL_MINUTES = 10;
export const OTP_COOLDOWN_SECONDS = 60;
export const OTP_MAX_PER_HOUR = 5;
export const OTP_MAX_ATTEMPTS = 5;
export const MFA_CHALLENGE_TTL_MINUTES = 5;
export const MFA_MAX_ATTEMPTS = 5;

const ALL_MODULAR_SECTIONS = [
  'registrations',
  'inquiries',
  'organisers',
  'notices',
  'themes',
  'prizes',
  'timeline',
  'gallery',
  'sponsors',
  'faqs',
  'terms',
  'how_to_reach',
  'site_settings',
];

export function normalizeEmail(rawEmail) {
  return String(rawEmail || '').trim().toLowerCase();
}

export function isValidEmail(email) {
  return (
    typeof email === 'string' &&
    email.length >= 5 &&
    email.length <= 255 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

export function computeDashboardRoute(user) {
  if (user.mustChangePassword && user.role !== 'USER') {
    return '/change-password';
  }
  switch (user.role) {
    case 'SUPER_ADMIN':
      return '/superadmin/dashboard';
    case 'ADMIN':
      return '/admin/dashboard';
    case 'JUDGE':
      return '/judge/dashboard';
    case 'USER':
    default:
      return user.onboardingStep === 'DASHBOARD' ? '/dashboard' : '/register/onboarding';
  }
}

export function getSessionTtlSeconds(role) {
  if (role === 'USER') {
    const days = Number(process.env.USER_SESSION_TTL_DAYS) || 7;
    return Math.max(3600, Math.floor(days * 24 * 60 * 60));
  }
  const hours = Number(process.env.ADMIN_SESSION_TTL_HOURS) || 8;
  return Math.max(900, Math.floor(hours * 60 * 60));
}

/**
 * Fetch granted section keys for a user.
 * SUPER_ADMIN receives all 13 section keys; ADMIN receives rows from admin_permissions.
 * @param {import('mysql2/promise').Pool | import('mysql2/promise').PoolConnection} dbOrConn
 * @param {{ id: number, role: string }} user
 * @returns {Promise<string[]>}
 */
export async function getUserPermissions(dbOrConn, user) {
  if (user.role === 'SUPER_ADMIN') {
    return [...ALL_MODULAR_SECTIONS];
  }
  if (user.role !== 'ADMIN') {
    return [];
  }
  const [rows] = await dbOrConn.execute(
    'SELECT section_key FROM admin_permissions WHERE admin_id = ? ORDER BY section_key ASC',
    [user.id]
  );
  return rows.map((r) => r.section_key);
}

/**
 * Shape a safe user object for API responses (compatible with AuthContext & backend contract).
 */
export function formatAuthUser(row, permissions = []) {
  const onboardingStep = row.onboarding_step || row.onboardingStep || 'PROFILE_AND_TEAM';
  const mustChangePassword = Boolean(row.must_change_password ?? row.mustChangePassword);
  const role = row.role;
  const userObj = {
    id: row.id,
    email: row.email,
    role,
    fullName: row.full_name ?? row.fullName ?? '',
    teamId: row.team_id ?? row.teamId ?? null,
    isLeader: Boolean(row.is_leader ?? row.isLeader),
    onboardingStep,
    onboardingCompleted: role !== 'USER' || onboardingStep === 'DASHBOARD',
    emailVerified: Boolean(row.email_verified_at ?? row.emailVerifiedAt),
    totpEnabled: Boolean(row.totp_enabled ?? row.totpEnabled),
    mustChangePassword,
    permissions,
    phone: row.phone ?? null,
    collegeName: row.college_name ?? row.collegeName ?? null,
    college: row.college_name ?? row.collegeName ?? null,
    profileImageUrl: row.profile_image_url ?? row.profileImageUrl ?? null,
    profilePhotoUrl: row.profile_image_url ?? row.profileImageUrl ?? null,
    selectedTrack: row.selected_track ?? row.selectedTrack ?? null,
    track: row.team_track ?? row.teamTrack ?? row.selected_track ?? row.selectedTrack ?? null,
    teamName: row.team_name ?? row.teamName ?? null,
    teamCode: row.team_code ?? row.teamCode ?? null,
  };
  userObj.dashboardRoute = computeDashboardRoute(userObj);
  return userObj;
}

/**
 * Create a DB session row and set HttpOnly + CSRF cookies on the response.
 * @param {import('mysql2/promise').Pool | import('mysql2/promise').PoolConnection} dbOrConn
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {{ id: number, role: string }} user
 */
export async function createSessionAndSetCookies(dbOrConn, req, res, user) {
  const rawSid = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawSid);
  const csrfToken = crypto.randomBytes(32).toString('hex');
  const ttlSeconds = getSessionTtlSeconds(user.role);
  const ip = getClientIp(req);
  const userAgent = String(req.headers['user-agent'] || '').slice(0, 255);

  await dbOrConn.execute(
    `INSERT INTO sessions (user_id, token_hash, csrf_token, ip_address, user_agent, expires_at)
     VALUES (?, ?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? SECOND))`,
    [user.id, tokenHash, csrfToken, ip, userAgent, ttlSeconds]
  );

  setSessionCookies(res, { sid: rawSid, csrfToken, maxAgeSeconds: ttlSeconds });
  return { csrfToken, ttlSeconds };
}

/**
 * Hash a 6-digit OTP with its per-OTP salt.
 */
export function hashOtp(salt, otp) {
  return crypto.createHash('sha256').update(`${salt}:${otp}`).digest('hex');
}

/**
 * Enforce 60s cooldown and max 5 OTPs/hour, invalidate previous unused OTPs, and insert a fresh 6-digit OTP.
 *
 * @param {import('mysql2/promise').Pool | import('mysql2/promise').PoolConnection} dbOrConn
 * @param {{ userId: number, email: string, purpose: 'EMAIL_VERIFY' | 'PASSWORD_RESET', ipAddress: string, enforceLimits?: boolean }} params
 * @returns {Promise<{ otp: string, expiresInSeconds: number }>}
 */
export async function issueEmailOtp(
  dbOrConn,
  { userId, email, purpose, ipAddress, enforceLimits = true }
) {
  if (enforceLimits) {
    const [recentRows] = await dbOrConn.execute(
      `SELECT TIMESTAMPDIFF(SECOND, created_at, UTC_TIMESTAMP()) AS elapsed_sec
       FROM email_otps
       WHERE email = ? AND purpose = ?
       ORDER BY created_at DESC
       LIMIT 1`,
      [email, purpose]
    );
    if (recentRows.length > 0) {
      const elapsed = Number(recentRows[0].elapsed_sec ?? 0);
      if (elapsed < OTP_COOLDOWN_SECONDS) {
        const retryAfterSeconds = Math.max(1, OTP_COOLDOWN_SECONDS - elapsed);
        throw new AppError(
          'OTP_COOLDOWN',
          `Please wait ${retryAfterSeconds} seconds before requesting another OTP.`,
          429,
          { retryAfterSeconds }
        );
      }
    }

    const [hourRows] = await dbOrConn.execute(
      `SELECT COUNT(*) AS cnt
       FROM email_otps
       WHERE email = ? AND purpose = ? AND created_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 HOUR)`,
      [email, purpose]
    );
    if (Number(hourRows[0]?.cnt || 0) >= OTP_MAX_PER_HOUR) {
      throw new AppError(
        'OTP_HOURLY_LIMIT',
        'Maximum OTP requests reached for this hour. Please try again later.',
        429
      );
    }
  }

  // Invalidate previous unused OTPs for this email & purpose
  await dbOrConn.execute(
    `UPDATE email_otps
     SET is_used = 1
     WHERE email = ? AND purpose = ? AND is_used = 0`,
    [email, purpose]
  );

  const otp = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  const otpSalt = crypto.randomBytes(8).toString('hex'); // 16 hex chars (CHAR(16))
  const otpHash = hashOtp(otpSalt, otp);

  await dbOrConn.execute(
    `INSERT INTO email_otps (user_id, email, purpose, otp_salt, otp_hash, ip_address, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? MINUTE))`,
    [userId, email, purpose, otpSalt, otpHash, ipAddress, OTP_TTL_MINUTES]
  );

  return { otp, expiresInSeconds: OTP_TTL_MINUTES * 60 };
}

/**
 * Verify a submitted 6-digit OTP against the latest unused non-expired row.
 * Increments attempt_count on mismatch and marks is_used = 1 on success or max attempts.
 *
 * @param {import('mysql2/promise').PoolConnection} conn
 * @param {{ email: string, purpose: 'EMAIL_VERIFY' | 'PASSWORD_RESET', otp: string }} params
 */
export async function verifyEmailOtpRow(conn, { email, purpose, otp }) {
  const normalizedOtp = String(otp || '').trim();
  if (!/^\d{6}$/.test(normalizedOtp)) {
    throw new AppError('INVALID_OTP', 'OTP must be a 6-digit number.', 400);
  }

  const [rows] = await conn.execute(
    `SELECT id, user_id, otp_salt, otp_hash, attempt_count, expires_at
     FROM email_otps
     WHERE email = ? AND purpose = ? AND is_used = 0 AND expires_at > UTC_TIMESTAMP()
     ORDER BY created_at DESC
     LIMIT 1
     FOR UPDATE`,
    [email, purpose]
  );

  if (!rows.length) {
    throw new AppError('OTP_EXPIRED_OR_INVALID', 'OTP is invalid or has expired.', 400);
  }

  const row = rows[0];
  if (Number(row.attempt_count) >= OTP_MAX_ATTEMPTS) {
    await conn.execute('UPDATE email_otps SET is_used = 1 WHERE id = ?', [row.id]);
    throw new AppError(
      'OTP_MAX_ATTEMPTS',
      'Too many invalid OTP attempts. Please request a new code.',
      429
    );
  }

  const expectedHash = hashOtp(row.otp_salt, normalizedOtp);
  const match = crypto.timingSafeEqual(
    Buffer.from(expectedHash, 'hex'),
    Buffer.from(row.otp_hash, 'hex')
  );

  if (!match) {
    const newAttempts = Number(row.attempt_count) + 1;
    const exhausted = newAttempts >= OTP_MAX_ATTEMPTS;
    await conn.execute(
      'UPDATE email_otps SET attempt_count = ?, is_used = ? WHERE id = ?',
      [newAttempts, exhausted ? 1 : 0, row.id]
    );
    const remainingAttempts = Math.max(0, OTP_MAX_ATTEMPTS - newAttempts);
    throw new AppError(
      exhausted ? 'OTP_MAX_ATTEMPTS' : 'INVALID_OTP',
      exhausted
        ? 'Too many invalid OTP attempts. Please request a new code.'
        : 'Invalid OTP code.',
      exhausted ? 429 : 400,
      { remainingAttempts }
    );
  }

  await conn.execute('UPDATE email_otps SET is_used = 1 WHERE id = ?', [row.id]);
  return row;
}
