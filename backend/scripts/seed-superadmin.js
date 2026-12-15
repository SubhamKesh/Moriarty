import 'dotenv/config';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { closePool, query } from '../src/core/db.js';

const scryptAsync = promisify(crypto.scrypt);

/**
 * Hash a plaintext password using Node's built-in scrypt (N=16384, r=8, p=1, keylen=64).
 * Stored format: scrypt$<saltHex>$<derivedKeyHex>
 * @param {string} password
 * @returns {Promise<string>}
 */
async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = await scryptAsync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt}$${Buffer.from(derivedKey).toString('hex')}`;
}

async function seedSuperAdmin() {
  const name = (process.env.SUPERADMIN_NAME || 'Chief Architect').trim();
  const email = (process.env.SUPERADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.SUPERADMIN_PASSWORD || '';

  if (!email || !password) {
    throw new Error(
      'SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD must be set in .env before running seed-superadmin.'
    );
  }

  if (password.length < 10) {
    throw new Error('SUPERADMIN_PASSWORD must be at least 10 characters long.');
  }

  // 1. Idempotently seed initial SUPER_ADMIN
  const existing = await query('SELECT id, role FROM users WHERE email = ? LIMIT 1', [email]);
  let superAdminId;

  if (existing.length > 0) {
    superAdminId = existing[0].id;
    console.log(
      `[seed-superadmin] User ${email} already exists (id=${superAdminId}, role=${existing[0].role}). Skipping insert.`
    );
  } else {
    const passwordHash = await hashPassword(password);
    const result = await query(
      `INSERT INTO users (
         email,
         password_hash,
         role,
         full_name,
         onboarding_step,
         email_verified_at,
         totp_enabled,
         is_active,
         must_change_password
       ) VALUES (?, ?, 'SUPER_ADMIN', ?, 'DASHBOARD', UTC_TIMESTAMP(), 0, 1, 0)`,
      [email, passwordHash, name]
    );
    superAdminId = result.insertId;
    console.log(`[seed-superadmin] Created SUPER_ADMIN ${email} (id=${superAdminId}).`);
  }

  // 2. Idempotently seed default payment_settings singleton row (Hardware ₹100 / Software ₹49)
  const defaultInstructions =
    'Scan the exact UPI QR code matching your track and team size, complete the payment, and upload your payment screenshot along with the unique UTR/transaction ID and payer bank account holder name.';

  const payResult = await query(
    `INSERT IGNORE INTO payment_settings (
       id,
       is_payment_required,
       hardware_fee_per_person_inr,
       software_fee_per_person_inr,
       confirmation_eta_text,
       instructions_text,
       updated_by
     ) VALUES (1, 1, 100, 49, ?, ?, ?)`,
    [
      'Confirmation expected within ~1 week. An email will be sent once verified.',
      defaultInstructions,
      superAdminId,
    ]
  );

  if (payResult.affectedRows > 0) {
    console.log(
      '[seed-superadmin] Seeded default payment_settings (Hardware ₹100/person, Software ₹49/person).'
    );
  } else {
    console.log('[seed-superadmin] Default payment_settings row already exists. Skipping.');
  }
}

seedSuperAdmin()
  .then(async () => {
    await closePool();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('[seed-superadmin] Failed:', err.message || err);
    try {
      await closePool();
    } catch {
      // ignore
    }
    process.exit(1);
  });
