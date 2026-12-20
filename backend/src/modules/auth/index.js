import crypto from 'node:crypto';
import { writeAuditLog } from '../../core/auditService.js';
import { isValidCloudinaryUrl, signCloudinaryUpload } from '../../core/cloudinarySign.js';
import { buildMaintenanceError, getMaintenanceState } from '../../core/maintenanceService.js';
import { pool, query, withTransaction } from '../../core/db.js';
import { sendOtpEmail } from '../../core/emailService.js';
import {
  AppError,
  SESSION_COOKIE_NAME,
  clearSessionCookies,
  getClientIp,
  parseCookies,
  readJsonBody,
  sendOk,
} from '../../core/http.js';
import {
  hashSessionToken,
  rateLimit,
  requireAuth,
  requireCsrf,
} from '../../core/middleware.js';
import {
  buildOtpauthUri,
  decryptTotpSecret,
  encryptTotpSecret,
  generateQrDataUri,
  generateTotpSecret,
  verifyTotpCode,
} from '../../core/totpService.js';
import {
  MFA_CHALLENGE_TTL_MINUTES,
  MFA_MAX_ATTEMPTS,
  OTP_TTL_MINUTES,
  createSessionAndSetCookies,
  formatAuthUser,
  getUserPermissions,
  isValidEmail,
  issueEmailOtp,
  normalizeEmail,
  verifyEmailOtpRow,
} from './authService.js';
import { hashPassword, verifyPassword } from './password.js';
import { attachReferralAtSignup, canonicalizeEmail, ensureUserReferralCode } from '../referrals/referralService.js';

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

function sha256Hex(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function validatePasswordStrength(password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new AppError(
      'INVALID_PASSWORD',
      'Password must be between 8 and 128 characters long.',
      400
    );
  }
}

/**
 * POST /api/v1/auth/signup  (alias: POST /api/v1/auth/register)
 * Strictly creates USER accounts (email_verified_at = NULL) and emails a 6-digit EMAIL_VERIFY OTP.
 */
async function handleSignup(req, res) {
  const body = await readJsonBody(req);
  const email = normalizeEmail(body.email);
  const password = body.password;

  if (!isValidEmail(email)) {
    throw new AppError('INVALID_EMAIL', 'Please enter a valid email address.', 400);
  }
  validatePasswordStrength(password);

  const ipAddress = getClientIp(req);
  const passwordHash = await hashPassword(password);

  const { otp, expiresInSeconds } = await withTransaction(async (conn) => {
    const [existing] = await conn.execute(
      'SELECT id, role, email_verified_at FROM users WHERE email = ? LIMIT 1 FOR UPDATE',
      [email]
    );

    let userId;
    if (existing.length > 0) {
      const user = existing[0];
      if (user.role !== 'USER' || user.email_verified_at !== null) {
        throw new AppError(
          'EMAIL_ALREADY_EXISTS',
          'An account with this email already exists. Please log in instead.',
          409
        );
      }
      // Unverified USER re-registering: update password hash and re-issue OTP
      userId = user.id;
      await conn.execute('UPDATE users SET password_hash = ? WHERE id = ?', [
        passwordHash,
        userId,
      ]);
    } else {
      const canonical = canonicalizeEmail(email);
      const [insertRes] = await conn.execute(
        `INSERT INTO users (email, canonical_email, password_hash, role, onboarding_step, is_active)
         VALUES (?, ?, ?, 'USER', 'PROFILE_AND_TEAM', 1)`,
        [email, canonical, passwordHash]
      );
      userId = insertRes.insertId;
    }

    await ensureUserReferralCode(conn, userId);
    if (body.referralCode || body.ref) {
      await attachReferralAtSignup(conn, {
        referredUserId: userId,
        referredEmail: email,
        referralCode: body.referralCode || body.ref,
      });
    }

    return issueEmailOtp(conn, {
      userId,
      email,
      purpose: 'EMAIL_VERIFY',
      ipAddress,
      enforceLimits: true,
    });
  });

  // Non-blocking email dispatch after DB commit
  void sendOtpEmail({
    to: email,
    otp,
    purpose: 'EMAIL_VERIFY',
    expiresMinutes: OTP_TTL_MINUTES,
  });

  sendOk(
    res,
    {
      email,
      otpSent: true,
      expiresInSeconds,
    },
    null,
    201
  );
}

/**
 * POST /api/v1/auth/verify-email-otp
 */
async function handleVerifyEmailOtp(req, res) {
  const body = await readJsonBody(req);
  const email = normalizeEmail(body.email);
  const otp = body.otp;

  if (!isValidEmail(email)) {
    throw new AppError('INVALID_EMAIL', 'Please enter a valid email address.', 400);
  }

  const user = await withTransaction(async (conn) => {
    const otpRow = await verifyEmailOtpRow(conn, {
      email,
      purpose: 'EMAIL_VERIFY',
      otp,
    });

    const [users] = await conn.execute(
      `SELECT id, email, role, full_name, team_id, is_leader, onboarding_step,
              email_verified_at, totp_enabled, is_active, must_change_password
       FROM users
       WHERE id = ?
       LIMIT 1
       FOR UPDATE`,
      [otpRow.user_id]
    );

    if (!users.length) {
      throw new AppError('USER_NOT_FOUND', 'Account not found.', 404);
    }

    const row = users[0];
    if (!row.is_active) {
      throw new AppError('ACCOUNT_SUSPENDED', 'This account has been suspended.', 403);
    }

    await conn.execute(
      `UPDATE users
       SET email_verified_at = COALESCE(email_verified_at, UTC_TIMESTAMP()),
           last_login_at = UTC_TIMESTAMP()
       WHERE id = ?`,
      [row.id]
    );

    row.email_verified_at = row.email_verified_at || new Date();
    await createSessionAndSetCookies(conn, req, res, row);
    return row;
  });

  const formattedUser = formatAuthUser(user, []);
  sendOk(res, {
    user: formattedUser,
    permissions: [],
    mustChangePassword: formattedUser.mustChangePassword,
    dashboardRoute: formattedUser.dashboardRoute,
  });
}

/**
 * POST /api/v1/auth/resend-otp
 */
async function handleResendOtp(req, res) {
  const body = await readJsonBody(req);
  const email = normalizeEmail(body.email);
  const purpose = body.purpose === 'PASSWORD_RESET' ? 'PASSWORD_RESET' : 'EMAIL_VERIFY';

  if (!isValidEmail(email)) {
    throw new AppError('INVALID_EMAIL', 'Please enter a valid email address.', 400);
  }

  const ipAddress = getClientIp(req);

  const users = await query(
    'SELECT id, role, email_verified_at, is_active FROM users WHERE email = ? LIMIT 1',
    [email]
  );

  if (!users.length) {
    // Avoid user enumeration
    sendOk(res, { otpSent: true, expiresInSeconds: OTP_TTL_MINUTES * 60 });
    return;
  }

  const user = users[0];
  if (!user.is_active) {
    throw new AppError('ACCOUNT_SUSPENDED', 'This account has been suspended.', 403);
  }

  if (user.role !== 'SUPER_ADMIN') {
    const maintenance = await getMaintenanceState();
    if (maintenance.isEnabled) {
      throw buildMaintenanceError(maintenance);
    }
  }

  if (purpose === 'PASSWORD_RESET' && user.role !== 'USER') {
    throw new AppError(
      'PASSWORD_RESET_FORBIDDEN',
      'Staff and judge passwords must be reset by a Super Admin.',
      403
    );
  }

  if (purpose === 'EMAIL_VERIFY' && user.email_verified_at !== null) {
    throw new AppError('EMAIL_ALREADY_VERIFIED', 'This email is already verified.', 400);
  }

  const { otp, expiresInSeconds } = await withTransaction((conn) =>
    issueEmailOtp(conn, {
      userId: user.id,
      email,
      purpose,
      ipAddress,
      enforceLimits: true,
    })
  );

  void sendOtpEmail({
    to: email,
    otp,
    purpose,
    expiresMinutes: OTP_TTL_MINUTES,
  });

  sendOk(res, { otpSent: true, expiresInSeconds });
}

/**
 * POST /api/v1/auth/login
 * Unified 4-role login: USER, JUDGE, ADMIN, SUPER_ADMIN.
 */
async function handleLogin(req, res) {
  const body = await readJsonBody(req);
  const email = normalizeEmail(body.email);
  const password = body.password;
  const maintenance = await getMaintenanceState();

  if (!isValidEmail(email) || typeof password !== 'string' || !password) {
    if (maintenance.isEnabled) {
      throw buildMaintenanceError(maintenance);
    }
    throw new AppError('INVALID_CREDENTIALS', 'Invalid email or password.', 401);
  }

  const rows = await query(
    `SELECT id, email, password_hash, role, full_name, team_id, is_leader,
            onboarding_step, email_verified_at, totp_secret_enc, totp_enabled,
            is_active, must_change_password
     FROM users
     WHERE email = ?
     LIMIT 1`,
    [email]
  );

  if (!rows.length) {
    if (maintenance.isEnabled) {
      throw buildMaintenanceError(maintenance);
    }
    throw new AppError('INVALID_CREDENTIALS', 'Invalid email or password.', 401);
  }

  const user = rows[0];
  const validPassword = await verifyPassword(password, user.password_hash);
  if (!validPassword) {
    if (maintenance.isEnabled) {
      throw buildMaintenanceError(maintenance);
    }
    throw new AppError('INVALID_CREDENTIALS', 'Invalid email or password.', 401);
  }

  if (!user.is_active) {
    if (maintenance.isEnabled) {
      throw buildMaintenanceError(maintenance);
    }
    throw new AppError('ACCOUNT_SUSPENDED', 'This account has been suspended.', 403);
  }

  if (maintenance.isEnabled && user.role !== 'SUPER_ADMIN') {
    throw buildMaintenanceError(maintenance);
  }

  const ipAddress = getClientIp(req);

  // 1. Participant (USER)
  if (user.role === 'USER') {
    if (!user.email_verified_at) {
      // Ensure the participant has a fresh OTP if none active (respecting cooldown silently)
      try {
        const { otp } = await withTransaction((conn) =>
          issueEmailOtp(conn, {
            userId: user.id,
            email: user.email,
            purpose: 'EMAIL_VERIFY',
            ipAddress,
            enforceLimits: true,
          })
        );
        void sendOtpEmail({
          to: user.email,
          otp,
          purpose: 'EMAIL_VERIFY',
          expiresMinutes: OTP_TTL_MINUTES,
        });
      } catch {
        // Ignore cooldown if OTP was just sent
      }
      throw new AppError(
        'EMAIL_NOT_VERIFIED',
        'Please verify your email address with the 6-digit OTP before logging in.',
        403
      );
    }

    await withTransaction(async (conn) => {
      await conn.execute('UPDATE users SET last_login_at = UTC_TIMESTAMP() WHERE id = ?', [
        user.id,
      ]);
      await createSessionAndSetCookies(conn, req, res, user);
    });

    const formattedUser = formatAuthUser(user, []);
    sendOk(res, {
      user: formattedUser,
      permissions: [],
      mustChangePassword: formattedUser.mustChangePassword,
      dashboardRoute: formattedUser.dashboardRoute,
    });
    return;
  }

  // 2. Judge (JUDGE) — no 2FA, direct session
  if (user.role === 'JUDGE') {
    await withTransaction(async (conn) => {
      await conn.execute('UPDATE users SET last_login_at = UTC_TIMESTAMP() WHERE id = ?', [
        user.id,
      ]);
      await createSessionAndSetCookies(conn, req, res, user);
    });

    const formattedUser = formatAuthUser(user, []);
    sendOk(res, {
      user: formattedUser,
      permissions: [],
      mustChangePassword: formattedUser.mustChangePassword,
      dashboardRoute: formattedUser.dashboardRoute,
    });
    return;
  }

  // 3. ADMIN & SUPER_ADMIN — Mandatory Authenticator App 2FA (TOTP)
  // Never set moriarty_sid yet; issue a 5-minute MFA challenge instead.
  const rawMfaToken = crypto.randomBytes(32).toString('hex');
  const challengeTokenHash = sha256Hex(rawMfaToken);
  const needsSetup = !user.totp_enabled || !user.totp_secret_enc;

  if (needsSetup) {
    const secret = generateTotpSecret(20);
    const pendingSecretEnc = encryptTotpSecret(secret);
    const otpauthUri = buildOtpauthUri({ email: user.email, secret });
    const qrSvg = generateQrDataUri(otpauthUri);

    await withTransaction(async (conn) => {
      await conn.execute(
        'DELETE FROM admin_mfa_challenges WHERE user_id = ? AND expires_at <= UTC_TIMESTAMP()',
        [user.id]
      );
      await conn.execute(
        `INSERT INTO admin_mfa_challenges
           (user_id, challenge_token_hash, mode, pending_secret_enc, attempt_count, ip_address, expires_at)
         VALUES (?, ?, 'SETUP', ?, 0, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? MINUTE))`,
        [user.id, challengeTokenHash, pendingSecretEnc, ipAddress, MFA_CHALLENGE_TTL_MINUTES]
      );
    });

    sendOk(res, {
      mfaStatus: 'SETUP_REQUIRED',
      mfaToken: rawMfaToken,
      challengeToken: rawMfaToken,
      otpauthUri,
      manualSecretKey: secret,
      qrSvg,
      remainingAttempts: MFA_MAX_ATTEMPTS,
    });
    return;
  }

  await withTransaction(async (conn) => {
    await conn.execute(
      'DELETE FROM admin_mfa_challenges WHERE user_id = ? AND expires_at <= UTC_TIMESTAMP()',
      [user.id]
    );
    await conn.execute(
      `INSERT INTO admin_mfa_challenges
         (user_id, challenge_token_hash, mode, pending_secret_enc, attempt_count, ip_address, expires_at)
       VALUES (?, ?, 'VERIFY', NULL, 0, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? MINUTE))`,
      [user.id, challengeTokenHash, ipAddress, MFA_CHALLENGE_TTL_MINUTES]
    );
  });

  sendOk(res, {
    mfaStatus: 'VERIFY_REQUIRED',
    mfaToken: rawMfaToken,
    challengeToken: rawMfaToken,
    remainingAttempts: MFA_MAX_ATTEMPTS,
  });
}

/**
 * Shared handler for Admin/Super Admin 2FA Step 2:
 * - mode === 'SETUP': POST /api/v1/auth/admin/2fa/confirm-setup (alias: /api/v1/auth/mfa/confirm-setup)
 * - mode === 'VERIFY': POST /api/v1/auth/admin/2fa/verify (alias: /api/v1/auth/mfa/verify)
 */
function createMfaStep2Handler(expectedMode) {
  return async (req, res) => {
    const body = await readJsonBody(req);
    const rawToken = String(body.mfaToken || body.challengeToken || '').trim();
    const totpCode = String(body.totpCode || body.code || '').trim();

    if (!rawToken) {
      throw new AppError('MFA_TOKEN_REQUIRED', 'MFA challenge token is required.', 400);
    }
    if (!/^\d{6}$/.test(totpCode)) {
      throw new AppError('INVALID_TOTP', 'Authenticator code must be 6 digits.', 400);
    }

    const tokenHash = sha256Hex(rawToken);
    const ipAddress = getClientIp(req);

    // Fetch challenge + user (outside transaction first or locked inside transaction)
    const outcome = await withTransaction(async (conn) => {
      const [rows] = await conn.execute(
        `SELECT
           c.id AS challenge_id,
           c.user_id,
           c.mode,
           c.pending_secret_enc,
           c.attempt_count,
           u.email,
           u.role,
           u.full_name,
           u.team_id,
           u.is_leader,
           u.onboarding_step,
           u.email_verified_at,
           u.totp_secret_enc,
           u.totp_enabled,
           u.totp_last_used_step,
           u.is_active,
           u.must_change_password
         FROM admin_mfa_challenges c
         INNER JOIN users u ON u.id = c.user_id
         WHERE c.challenge_token_hash = ?
           AND c.mode = ?
           AND c.expires_at > UTC_TIMESTAMP()
         LIMIT 1
         FOR UPDATE`,
        [tokenHash, expectedMode]
      );

      if (!rows.length) {
        return { error: new AppError('MFA_CHALLENGE_EXPIRED', 'MFA challenge is invalid or has expired. Please log in again.', 401) };
      }

      const row = rows[0];
      if (!row.is_active) {
        await conn.execute('DELETE FROM admin_mfa_challenges WHERE id = ?', [row.challenge_id]);
        return { error: new AppError('ACCOUNT_SUSPENDED', 'This account has been suspended.', 403) };
      }

      if (row.role !== 'ADMIN' && row.role !== 'SUPER_ADMIN') {
        await conn.execute('DELETE FROM admin_mfa_challenges WHERE id = ?', [row.challenge_id]);
        return { error: new AppError('FORBIDDEN', 'MFA endpoint is restricted to staff accounts.', 403) };
      }

      if (row.role !== 'SUPER_ADMIN') {
        const maintenance = await getMaintenanceState();
        if (maintenance.isEnabled) {
          await conn.execute('DELETE FROM admin_mfa_challenges WHERE id = ?', [row.challenge_id]);
          return { error: buildMaintenanceError(maintenance) };
        }
      }

      if (Number(row.attempt_count) >= MFA_MAX_ATTEMPTS) {
        await conn.execute('DELETE FROM admin_mfa_challenges WHERE id = ?', [row.challenge_id]);
        return {
          error: new AppError(
            'MFA_MAX_ATTEMPTS',
            'Maximum 2FA verification attempts exceeded. Please log in again.',
            429,
            { remainingAttempts: 0 }
          ),
        };
      }

      const encryptedSecret =
        expectedMode === 'SETUP' ? row.pending_secret_enc : row.totp_secret_enc;
      if (!encryptedSecret) {
        return {
          error: new AppError('MFA_STATE_INVALID', '2FA secret is missing. Please restart login.', 400),
        };
      }

      const plainSecret = decryptTotpSecret(encryptedSecret);
      const verification = verifyTotpCode(plainSecret, totpCode, {
        lastUsedStep: expectedMode === 'VERIFY' ? row.totp_last_used_step : null,
        window: 1,
      });

      if (!verification.valid) {
        const nextAttempts = Number(row.attempt_count) + 1;
        const remainingAttempts = Math.max(0, MFA_MAX_ATTEMPTS - nextAttempts);

        if (remainingAttempts === 0) {
          await conn.execute('DELETE FROM admin_mfa_challenges WHERE id = ?', [row.challenge_id]);
        } else {
          await conn.execute(
            'UPDATE admin_mfa_challenges SET attempt_count = ? WHERE id = ?',
            [nextAttempts, row.challenge_id]
          );
        }

        const isReplay = verification.reason === 'REPLAY_DETECTED';
        return {
          error: new AppError(
            remainingAttempts === 0
              ? 'MFA_MAX_ATTEMPTS'
              : isReplay
                ? 'TOTP_REPLAYED'
                : 'INVALID_TOTP',
            remainingAttempts === 0
              ? 'Maximum 2FA verification attempts exceeded. Please log in again.'
              : isReplay
                ? 'This 6-digit code was already used. Wait for the next code in your authenticator app.'
                : 'Invalid 6-digit authenticator code.',
            remainingAttempts === 0 ? 429 : 401,
            { remainingAttempts }
          ),
        };
      }

      // Valid TOTP — activate (for SETUP) or record last used step (for VERIFY)
      if (expectedMode === 'SETUP') {
        await conn.execute(
          `UPDATE users
           SET totp_secret_enc = ?,
               totp_enabled = 1,
               totp_verified_at = UTC_TIMESTAMP(),
               totp_last_used_step = ?,
               last_login_at = UTC_TIMESTAMP()
           WHERE id = ?`,
          [row.pending_secret_enc, verification.step, row.user_id]
        );
      } else {
        await conn.execute(
          `UPDATE users
           SET totp_last_used_step = ?,
               last_login_at = UTC_TIMESTAMP()
           WHERE id = ?`,
          [verification.step, row.user_id]
        );
      }

      await conn.execute('DELETE FROM admin_mfa_challenges WHERE id = ?', [row.challenge_id]);

      const userRecord = {
        id: row.user_id,
        email: row.email,
        role: row.role,
        full_name: row.full_name,
        team_id: row.team_id,
        is_leader: row.is_leader,
        onboarding_step: row.onboarding_step,
        email_verified_at: row.email_verified_at,
        totp_enabled: 1,
        must_change_password: row.must_change_password,
      };

      const permissions = await getUserPermissions(conn, userRecord);
      await createSessionAndSetCookies(conn, req, res, userRecord);

      await writeAuditLog(conn, {
        actorId: userRecord.id,
        actorEmail: userRecord.email,
        actorRole: userRecord.role,
        sectionKey: 'auth',
        action: expectedMode === 'SETUP' ? 'MFA_SETUP_CONFIRMED' : 'MFA_LOGIN_VERIFIED',
        entityId: String(userRecord.id),
        afterSnapshot: { totpEnabled: true, role: userRecord.role },
        ipAddress,
      });

      return { userRecord, permissions };
    });

    if (outcome.error) {
      throw outcome.error;
    }

    const formattedUser = formatAuthUser(outcome.userRecord, outcome.permissions);
    sendOk(res, {
      user: formattedUser,
      permissions: outcome.permissions,
      mustChangePassword: formattedUser.mustChangePassword,
      dashboardRoute: formattedUser.dashboardRoute,
    });
  };
}

/**
 * POST /api/v1/auth/forgot-password (USER role only)
 */
async function handleForgotPassword(req, res) {
  const body = await readJsonBody(req);
  const email = normalizeEmail(body.email);

  if (!isValidEmail(email)) {
    throw new AppError('INVALID_EMAIL', 'Please enter a valid email address.', 400);
  }

  const users = await query(
    'SELECT id, email, role, is_active FROM users WHERE email = ? LIMIT 1',
    [email]
  );

  if (!users.length) {
    // Avoid email enumeration
    sendOk(res, { otpSent: true, expiresInSeconds: OTP_TTL_MINUTES * 60 });
    return;
  }

  const user = users[0];
  if (user.role !== 'USER') {
    throw new AppError(
      'PASSWORD_RESET_FORBIDDEN',
      'Staff and judge passwords cannot be reset here. Contact a Super Admin.',
      403
    );
  }
  if (!user.is_active) {
    throw new AppError('ACCOUNT_SUSPENDED', 'This account has been suspended.', 403);
  }

  const ipAddress = getClientIp(req);
  const { otp, expiresInSeconds } = await withTransaction((conn) =>
    issueEmailOtp(conn, {
      userId: user.id,
      email: user.email,
      purpose: 'PASSWORD_RESET',
      ipAddress,
      enforceLimits: true,
    })
  );

  void sendOtpEmail({
    to: user.email,
    otp,
    purpose: 'PASSWORD_RESET',
    expiresMinutes: OTP_TTL_MINUTES,
  });

  sendOk(res, { otpSent: true, expiresInSeconds });
}

/**
 * POST /api/v1/auth/reset-password (USER role only)
 */
async function handleResetPassword(req, res) {
  const body = await readJsonBody(req);
  const email = normalizeEmail(body.email);
  const otp = body.otp;
  const newPassword = body.newPassword;

  if (!isValidEmail(email)) {
    throw new AppError('INVALID_EMAIL', 'Please enter a valid email address.', 400);
  }
  validatePasswordStrength(newPassword);

  const newHash = await hashPassword(newPassword);

  await withTransaction(async (conn) => {
    const [users] = await conn.execute(
      'SELECT id, role, is_active FROM users WHERE email = ? LIMIT 1 FOR UPDATE',
      [email]
    );

    if (!users.length) {
      throw new AppError('OTP_EXPIRED_OR_INVALID', 'OTP is invalid or has expired.', 400);
    }

    const user = users[0];
    if (user.role !== 'USER') {
      throw new AppError(
        'PASSWORD_RESET_FORBIDDEN',
        'Staff and judge passwords cannot be reset here. Contact a Super Admin.',
        403
      );
    }
    if (!user.is_active) {
      throw new AppError('ACCOUNT_SUSPENDED', 'This account has been suspended.', 403);
    }

    await verifyEmailOtpRow(conn, {
      email,
      purpose: 'PASSWORD_RESET',
      otp,
    });

    await conn.execute(
      `UPDATE users
       SET password_hash = ?,
           must_change_password = 0,
           email_verified_at = COALESCE(email_verified_at, UTC_TIMESTAMP())
       WHERE id = ?`,
      [newHash, user.id]
    );

    // Revoke all prior sessions on password reset
    await conn.execute('DELETE FROM sessions WHERE user_id = ?', [user.id]);
  });

  clearSessionCookies(res);
  sendOk(res, { reset: true });
}

/**
 * GET /api/v1/auth/me
 */
async function handleMe(req, res) {
  const permissions = await getUserPermissions(pool, req.user);
  const formattedUser = formatAuthUser(req.user, permissions);

  sendOk(res, {
    user: formattedUser,
    permissions,
    csrfToken: req.session?.csrfToken || null,
    mustChangePassword: formattedUser.mustChangePassword,
    dashboardRoute: formattedUser.dashboardRoute,
  });
}

/**
 * POST /api/v1/auth/logout
 */
async function handleLogout(req, res) {
  const cookies = req.cookies || parseCookies(req);
  const rawSid = cookies[SESSION_COOKIE_NAME];

  if (rawSid) {
    const tokenHash = hashSessionToken(rawSid);
    await query('DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);
  }

  clearSessionCookies(res);
  sendOk(res, { loggedOut: true });
}

/**
 * POST /api/v1/auth/change-password
 */
async function handleChangePassword(req, res) {
  const body = await readJsonBody(req);
  const currentPassword = body.currentPassword;
  const newPassword = body.newPassword;

  if (typeof currentPassword !== 'string' || !currentPassword) {
    throw new AppError('INVALID_INPUT', 'Current password is required.', 400);
  }
  validatePasswordStrength(newPassword);

  if (currentPassword === newPassword) {
    throw new AppError(
      'PASSWORD_UNCHANGED',
      'New password must be different from your current password.',
      400
    );
  }

  const ipAddress = getClientIp(req);
  const newHash = await hashPassword(newPassword);

  const permissions = await withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      'SELECT id, email, role, password_hash FROM users WHERE id = ? LIMIT 1 FOR UPDATE',
      [req.user.id]
    );
    if (!rows.length) {
      throw new AppError('USER_NOT_FOUND', 'Account not found.', 404);
    }

    const valid = await verifyPassword(currentPassword, rows[0].password_hash);
    if (!valid) {
      throw new AppError('INVALID_CURRENT_PASSWORD', 'Current password is incorrect.', 400);
    }

    await conn.execute(
      'UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?',
      [newHash, req.user.id]
    );

    // Revoke all OTHER active sessions for this user
    await conn.execute('DELETE FROM sessions WHERE user_id = ? AND id <> ?', [
      req.user.id,
      req.session.id,
    ]);

    if (req.user.role !== 'USER') {
      await writeAuditLog(conn, {
        actorId: req.user.id,
        actorEmail: req.user.email,
        actorRole: req.user.role,
        sectionKey: 'auth',
        action: 'PASSWORD_CHANGED',
        entityId: String(req.user.id),
        ipAddress,
      });
    }

    return getUserPermissions(conn, req.user);
  });

  const updatedUser = formatAuthUser({ ...req.user, mustChangePassword: false }, permissions);
  sendOk(res, {
    changed: true,
    user: updatedUser,
    dashboardRoute: updatedUser.dashboardRoute,
  });
}

/**
 * POST /api/v1/auth/me/profile-photo/sign
 * Signs a Cloudinary profile_image upload for ANY authenticated role (USER, JUDGE, ADMIN, SUPER_ADMIN).
 */
async function handleSignMyProfilePhoto(req, res) {
  const body = await readJsonBody(req);
  const mimeType = String(body.mimeType || body.contentType || '').trim().toLowerCase();
  const fileSizeBytes = Number(body.fileSizeBytes ?? body.sizeBytes);

  let signed;
  try {
    signed = signCloudinaryUpload({
      purpose: 'profile_image',
      mimeType,
      fileSizeBytes,
    });
  } catch (err) {
    throw new AppError(
      err.code || 'UPLOAD_SIGN_FAILED',
      err.message || 'Could not sign profile photo upload.',
      err.status || 400
    );
  }

  const baseUrl = (
    process.env.CLOUDINARY_PUBLIC_BASE_URL ||
    `https://res.cloudinary.com/${signed.cloudName}/`
  ).replace(/\/+$/, '');
  const fullPublicId = `${signed.params.folder}/${signed.params.public_id}`;
  const placeholderUrl = `${baseUrl}/${signed.resourceType}/upload/${fullPublicId}`;

  await query(
    `INSERT INTO media_assets (id, purpose, cloudinary_public_id, public_url, resource_type, mime_type, file_size_bytes, status, uploaded_by)
     VALUES (?, 'profile_image', ?, ?, ?, ?, ?, 'PENDING', ?)`,
    [
      signed.assetId,
      fullPublicId,
      placeholderUrl,
      signed.resourceType,
      mimeType,
      Math.max(1, Math.round(fileSizeBytes)),
      req.user.id,
    ]
  );

  sendOk(res, signed);
}

/**
 * PUT /api/v1/auth/me/profile-photo
 * Updates profile_image_url for ANY authenticated role (upload/replace only).
 */
async function handleUpdateMyProfilePhoto(req, res) {
  const body = await readJsonBody(req);
  const profilePhotoUrl = String(body.profilePhotoUrl || body.profileImageUrl || '').trim();
  const profileImageAssetId = body.profileImageAssetId
    ? String(body.profileImageAssetId).trim().slice(0, 64)
    : null;

  if (!profilePhotoUrl || !isValidCloudinaryUrl(profilePhotoUrl)) {
    throw new AppError(
      'INVALID_MEDIA_URL',
      'Profile photo URL must be a valid Cloudinary URL.',
      400
    );
  }

  const permissions = await withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE users
       SET profile_image_url = ?,
           profile_image_asset_id = COALESCE(?, profile_image_asset_id)
       WHERE id = ?`,
      [profilePhotoUrl, profileImageAssetId, req.user.id]
    );

    if (profileImageAssetId) {
      await conn.execute(
        `UPDATE media_assets
         SET status = 'ATTACHED', public_url = ?
         WHERE id = ? AND uploaded_by = ?`,
        [profilePhotoUrl, profileImageAssetId, req.user.id]
      );
    }

    return getUserPermissions(conn, req.user);
  });

  const updatedUser = formatAuthUser(
    { ...req.user, profile_image_url: profilePhotoUrl, profilePhotoUrl },
    permissions
  );
  sendOk(res, { user: updatedUser });
}

/**
 * Register all Auth, Email OTP, and Admin 2FA routes.
 * @param {ReturnType<import('../../router.js').createRouter>} router
 */
export function registerAuthModule(router) {
  const signupLimiter = rateLimit({ key: 'auth:signup', windowMs: FIFTEEN_MINUTES_MS, max: 10 });
  const otpLimiter = rateLimit({ key: 'auth:otp', windowMs: FIFTEEN_MINUTES_MS, max: 15 });
  const loginLimiter = rateLimit({ key: 'auth:login', windowMs: FIFTEEN_MINUTES_MS, max: 20 });
  const mfaLimiter = rateLimit({ key: 'auth:mfa', windowMs: FIFTEEN_MINUTES_MS, max: 20 });
  const forgotLimiter = rateLimit({ key: 'auth:forgot', windowMs: FIFTEEN_MINUTES_MS, max: 10 });

  // Signup (backend contract + frontend RegisterPage alias)
  router.post('/api/v1/auth/signup', signupLimiter, handleSignup);
  router.post('/api/v1/auth/register', signupLimiter, handleSignup);

  // Email OTP verification & resend
  router.post('/api/v1/auth/verify-email-otp', otpLimiter, handleVerifyEmailOtp);
  router.post('/api/v1/auth/resend-otp', otpLimiter, handleResendOtp);

  // Unified 4-role login
  router.post('/api/v1/auth/login', loginLimiter, handleLogin);

  // Mandatory Admin & Super Admin 2FA (backend contract + frontend LoginPage aliases)
  const confirmSetupHandler = createMfaStep2Handler('SETUP');
  const verifyMfaHandler = createMfaStep2Handler('VERIFY');

  router.post('/api/v1/auth/admin/2fa/confirm-setup', mfaLimiter, confirmSetupHandler);
  router.post('/api/v1/auth/mfa/confirm-setup', mfaLimiter, confirmSetupHandler);

  router.post('/api/v1/auth/admin/2fa/verify', mfaLimiter, verifyMfaHandler);
  router.post('/api/v1/auth/mfa/verify', mfaLimiter, verifyMfaHandler);

  // Participant password recovery (USER only)
  router.post('/api/v1/auth/forgot-password', forgotLimiter, handleForgotPassword);
  router.post('/api/v1/auth/reset-password', otpLimiter, handleResetPassword);

  // Session inspection, logout, and authenticated password change
  router.get('/api/v1/auth/me', requireAuth, handleMe);
  router.post('/api/v1/auth/logout', handleLogout);
  router.post('/api/v1/auth/change-password', requireAuth, requireCsrf, handleChangePassword);
  router.post('/api/v1/auth/me/profile-photo/sign', requireAuth, requireCsrf, handleSignMyProfilePhoto);
  router.put('/api/v1/auth/me/profile-photo', requireAuth, requireCsrf, handleUpdateMyProfilePhoto);
}