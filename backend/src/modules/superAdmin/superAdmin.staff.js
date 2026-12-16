import { query, withTransaction } from '../../core/db.js';
import { AppError, readJsonBody, sendOk } from '../../core/http.js';
import { hashPassword } from '../auth/password.js';
import { logAdminAudit, parsePositiveInt } from '../adminCms/adminCms.helpers.js';

const STAFF_ROLES = new Set(['ADMIN', 'SUPER_ADMIN', 'JUDGE']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function assertNotLastActiveSuperAdmin(conn, targetUser) {
  if (targetUser.role !== 'SUPER_ADMIN' || !targetUser.is_active) return;
  const [rows] = await conn.execute(
    `SELECT id FROM users WHERE role = 'SUPER_ADMIN' AND is_active = 1 FOR UPDATE`
  );
  if (rows.length <= 1) {
    throw new AppError('LAST_SUPER_ADMIN', 'Cannot modify or remove the last active SUPER_ADMIN.', 409);
  }
}

export async function handleListStaff(req, res) {
  const [staffRows, permRows] = await Promise.all([
    query(
      `SELECT id, email, role, full_name, is_active, totp_enabled, must_change_password, last_login_at, created_at
       FROM users
       WHERE role IN ('ADMIN', 'SUPER_ADMIN', 'JUDGE')
       ORDER BY FIELD(role, 'SUPER_ADMIN', 'ADMIN', 'JUDGE'), id ASC`
    ),
    query(`SELECT admin_id, section_key FROM admin_permissions`),
  ]);

  const permsByAdmin = new Map();
  for (const p of permRows) {
    if (!permsByAdmin.has(p.admin_id)) permsByAdmin.set(p.admin_id, []);
    permsByAdmin.get(p.admin_id).push(p.section_key);
  }

  return sendOk(
    res,
    staffRows.map((u) => ({
      id: u.id,
      email: u.email,
      role: u.role,
      fullName: u.full_name,
      isActive: Boolean(u.is_active),
      totpEnabled: Boolean(u.totp_enabled),
      mustChangePassword: Boolean(u.must_change_password),
      lastLoginAt: u.last_login_at,
      createdAt: u.created_at,
      permissions: u.role === 'ADMIN' ? permsByAdmin.get(u.id) || [] : [],
    }))
  );
}

export async function handleCreateStaff(req, res) {
  const b = await readJsonBody(req);
  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
  const fullName = typeof b.fullName === 'string' ? b.fullName.trim() : '';
  const role = typeof b.role === 'string' ? b.role.trim().toUpperCase() : '';
  const password = typeof b.password === 'string' ? b.password : '';

  if (!EMAIL_REGEX.test(email)) throw new AppError('VALIDATION_ERROR', 'Valid email is required.', 400);
  if (!fullName || fullName.length < 2) throw new AppError('VALIDATION_ERROR', 'fullName is required.', 400);
  if (!STAFF_ROLES.has(role)) throw new AppError('VALIDATION_ERROR', 'role must be ADMIN, SUPER_ADMIN, or JUDGE.', 400);
  if (password.length < 8) throw new AppError('VALIDATION_ERROR', 'Initial password must be at least 8 characters.', 400);

  const passwordHash = await hashPassword(password);

  const id = await withTransaction(async (conn) => {
    const [existing] = await conn.execute(`SELECT id FROM users WHERE email = ? LIMIT 1`, [email]);
    if (existing.length) throw new AppError('EMAIL_TAKEN', 'An account with this email already exists.', 409);

    let result;
    try {
      [result] = await conn.execute(
        `INSERT INTO users (email, password_hash, role, full_name, email_verified_at, is_active, must_change_password, created_by)
         VALUES (?, ?, ?, ?, UTC_TIMESTAMP(), 1, 1, ?)`,
        [email, passwordHash, role, fullName, req.user.id]
      );
    } catch (err) {
      if (err?.code === 'ER_DUP_ENTRY') {
        throw new AppError('EMAIL_TAKEN', 'An account with this email already exists.', 409);
      }
      throw err;
    }

    const staffId = result.insertId;

    if (role === 'ADMIN' && Array.isArray(b.permissions) && b.permissions.length > 0) {
      const [validSections] = await conn.execute(`SELECT section_key FROM site_sections`);
      const validSet = new Set(validSections.map((s) => s.section_key));
      for (const key of b.permissions) {
        if (!validSet.has(key)) throw new AppError('VALIDATION_ERROR', `Invalid section_key: ${key}`, 400);
        await conn.execute(
          `INSERT INTO admin_permissions (admin_id, section_key, granted_by) VALUES (?, ?, ?)`,
          [staffId, key, req.user.id]
        );
      }
    }

    await logAdminAudit(conn, req, {
      sectionKey: 'site_settings',
      action: 'CREATE_STAFF',
      entityId: staffId,
      afterSnapshot: { email, role, fullName },
    });

    return staffId;
  });

  return sendOk(res, { id, email, role, fullName }, null, 201);
}

export async function handleUpdateStaffPermissions(req, res) {
  const staffId = parsePositiveInt(req.params.id, 'id');
  const b = await readJsonBody(req);
  if (!Array.isArray(b.permissions)) {
    throw new AppError('VALIDATION_ERROR', 'permissions must be an array of section_key strings.', 400);
  }

  const uniqueKeys = [...new Set(b.permissions.map((k) => String(k).trim()).filter(Boolean))];

  await withTransaction(async (conn) => {
    const [rows] = await conn.execute(`SELECT id, role FROM users WHERE id = ? FOR UPDATE`, [staffId]);
    if (!rows.length) throw new AppError('NOT_FOUND', 'Staff user not found.', 404);
    if (rows[0].role !== 'ADMIN') {
      throw new AppError('INVALID_ROLE', 'Modular section permissions can only be assigned to ADMIN accounts.', 400);
    }

    const [validSections] = await conn.execute(`SELECT section_key FROM site_sections`);
    const validSet = new Set(validSections.map((s) => s.section_key));
    for (const key of uniqueKeys) {
      if (!validSet.has(key)) throw new AppError('VALIDATION_ERROR', `Unknown section_key: ${key}`, 400);
    }

    const [beforeRows] = await conn.execute(`SELECT section_key FROM admin_permissions WHERE admin_id = ?`, [staffId]);
    await conn.execute(`DELETE FROM admin_permissions WHERE admin_id = ?`, [staffId]);

    for (const key of uniqueKeys) {
      await conn.execute(
        `INSERT INTO admin_permissions (admin_id, section_key, granted_by) VALUES (?, ?, ?)`,
        [staffId, key, req.user.id]
      );
    }

    await logAdminAudit(conn, req, {
      sectionKey: 'site_settings',
      action: 'UPDATE_ADMIN_PERMISSIONS',
      entityId: staffId,
      beforeSnapshot: { permissions: beforeRows.map((r) => r.section_key) },
      afterSnapshot: { permissions: uniqueKeys },
    });
  });

  return sendOk(res, { staffId, permissions: uniqueKeys });
}

export async function handleUpdateStaffStatus(req, res) {
  const staffId = parsePositiveInt(req.params.id, 'id');
  const b = await readJsonBody(req);
  if (typeof b.isActive !== 'boolean') {
    throw new AppError('VALIDATION_ERROR', 'isActive boolean is required.', 400);
  }
  if (staffId === req.user.id && !b.isActive) {
    throw new AppError('SELF_LOCKOUT', 'You cannot suspend your own account.', 409);
  }

  await withTransaction(async (conn) => {
    const [rows] = await conn.execute(`SELECT id, role, is_active FROM users WHERE id = ? FOR UPDATE`, [staffId]);
    if (!rows.length || !STAFF_ROLES.has(rows[0].role)) throw new AppError('NOT_FOUND', 'Staff user not found.', 404);

    if (!b.isActive) {
      await assertNotLastActiveSuperAdmin(conn, rows[0]);
      await conn.execute(`DELETE FROM sessions WHERE user_id = ?`, [staffId]);
    }

    await conn.execute(`UPDATE users SET is_active = ? WHERE id = ?`, [b.isActive ? 1 : 0, staffId]);
    await logAdminAudit(conn, req, {
      sectionKey: 'site_settings',
      action: b.isActive ? 'REACTIVATE_STAFF' : 'SUSPEND_STAFF',
      entityId: staffId,
    });
  });

  return sendOk(res, { staffId, isActive: b.isActive });
}

export async function handleResetStaffPassword(req, res) {
  const staffId = parsePositiveInt(req.params.id, 'id');
  const b = await readJsonBody(req);
  const newPassword = typeof b.newPassword === 'string' ? b.newPassword : '';
  if (newPassword.length < 8) {
    throw new AppError('VALIDATION_ERROR', 'newPassword must be at least 8 characters.', 400);
  }

  const passwordHash = await hashPassword(newPassword);

  await withTransaction(async (conn) => {
    const [rows] = await conn.execute(`SELECT id, role FROM users WHERE id = ? FOR UPDATE`, [staffId]);
    if (!rows.length || !STAFF_ROLES.has(rows[0].role)) throw new AppError('NOT_FOUND', 'Staff user not found.', 404);

    await conn.execute(
      `UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?`,
      [passwordHash, staffId]
    );
    await conn.execute(`DELETE FROM sessions WHERE user_id = ?`, [staffId]);

    await logAdminAudit(conn, req, {
      sectionKey: 'site_settings',
      action: 'RESET_STAFF_PASSWORD',
      entityId: staffId,
    });
  });

  return sendOk(res, { staffId, passwordReset: true });
}

export async function handleResetStaff2fa(req, res) {
  const staffId = parsePositiveInt(req.params.id, 'id');
  if (staffId === req.user.id) {
    throw new AppError('SELF_LOCKOUT', 'Use scripts/reset-superadmin-2fa.js CLI to reset your own 2FA.', 409);
  }

  await withTransaction(async (conn) => {
    const [rows] = await conn.execute(`SELECT id, role FROM users WHERE id = ? FOR UPDATE`, [staffId]);
    if (!rows.length) throw new AppError('NOT_FOUND', 'Staff user not found.', 404);
    if (rows[0].role === 'SUPER_ADMIN') {
      throw new AppError('CLI_REQUIRED', 'SUPER_ADMIN 2FA recovery is CLI-only (scripts/reset-superadmin-2fa.js).', 403);
    }
    if (rows[0].role !== 'ADMIN') {
      throw new AppError('INVALID_ROLE', 'Only ADMIN accounts use HTTP 2FA reset.', 400);
    }

    await conn.execute(
      `UPDATE users SET totp_secret_enc = NULL, totp_enabled = 0, totp_verified_at = NULL, totp_last_used_step = NULL WHERE id = ?`,
      [staffId]
    );
    await conn.execute(`DELETE FROM admin_mfa_challenges WHERE user_id = ?`, [staffId]);
    await conn.execute(`DELETE FROM sessions WHERE user_id = ?`, [staffId]);

    await logAdminAudit(conn, req, {
      sectionKey: 'site_settings',
      action: 'RESET_ADMIN_2FA',
      entityId: staffId,
    });
  });

  return sendOk(res, { staffId, twoFactorReset: true });
}

export async function handleDeleteStaff(req, res) {
  const staffId = parsePositiveInt(req.params.id, 'id');
  if (staffId === req.user.id) {
    throw new AppError('SELF_LOCKOUT', 'You cannot delete your own account.', 409);
  }

  await withTransaction(async (conn) => {
    const [rows] = await conn.execute(`SELECT id, email, role, is_active FROM users WHERE id = ? FOR UPDATE`, [staffId]);
    if (!rows.length || !STAFF_ROLES.has(rows[0].role)) throw new AppError('NOT_FOUND', 'Staff user not found.', 404);

    await assertNotLastActiveSuperAdmin(conn, rows[0]);
    await conn.execute(`DELETE FROM users WHERE id = ?`, [staffId]);

    await logAdminAudit(conn, req, {
      sectionKey: 'site_settings',
      action: 'DELETE_STAFF',
      entityId: staffId,
      beforeSnapshot: { email: rows[0].email, role: rows[0].role },
    });
  });

  return sendOk(res, { deletedId: staffId });
}