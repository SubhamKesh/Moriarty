import 'dotenv/config';
import { writeAuditLog } from '../src/core/auditService.js';
import { closePool, withTransaction } from '../src/core/db.js';

function parseEmailArg(argv) {
  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--email' && argv[i + 1]) {
      return argv[i + 1].trim().toLowerCase();
    }
    if (arg.startsWith('--email=')) {
      return arg.slice('--email='.length).trim().toLowerCase();
    }
  }
  return '';
}

async function resetSuperAdmin2fa() {
  const email = parseEmailArg(process.argv);
  if (!email) {
    throw new Error('Usage: node scripts/reset-superadmin-2fa.js --email superadmin@example.com');
  }

  const summary = await withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      `SELECT id, email, role, totp_enabled
       FROM users
       WHERE email = ?
       LIMIT 1
       FOR UPDATE`,
      [email]
    );

    if (!rows.length) {
      throw new Error(`No user found with email: ${email}`);
    }

    const user = rows[0];
    if (user.role !== 'SUPER_ADMIN') {
      throw new Error(
        `Refusing CLI reset: ${email} has role "${user.role}" (only SUPER_ADMIN accounts use this CLI recovery script).`
      );
    }

    await conn.execute(
      `UPDATE users
       SET totp_secret_enc = NULL,
           totp_enabled = 0,
           totp_verified_at = NULL,
           totp_last_used_step = NULL
       WHERE id = ?`,
      [user.id]
    );

    await conn.execute('DELETE FROM admin_mfa_challenges WHERE user_id = ?', [user.id]);
    const [sessionDel] = await conn.execute('DELETE FROM sessions WHERE user_id = ?', [user.id]);

    await writeAuditLog(conn, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: 'SUPER_ADMIN',
      sectionKey: 'auth',
      action: 'CLI_RESET_SUPERADMIN_2FA',
      entityId: String(user.id),
      beforeSnapshot: { totpEnabled: Boolean(user.totp_enabled) },
      afterSnapshot: { totpEnabled: false, sessionsRevoked: sessionDel.affectedRows },
      ipAddress: 'CLI',
    });

    return {
      id: user.id,
      email: user.email,
      sessionsRevoked: sessionDel.affectedRows,
    };
  });

  console.log(
    `[reset-superadmin-2fa] Reset 2FA for SUPER_ADMIN ${summary.email} (id=${summary.id}). Revoked ${summary.sessionsRevoked} active session(s) and wrote audit log.`
  );
}

resetSuperAdmin2fa()
  .then(async () => {
    await closePool();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('[reset-superadmin-2fa] Failed:', err.message || err);
    try {
      await closePool();
    } catch {
      // ignore
    }
    process.exit(1);
  });
