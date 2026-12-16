/**
 * CLI Utility: Purge Expired Auth Records (sessions, email_otps, admin_mfa_challenges)
 *
 * Usage:
 *   node scripts/cleanup-auth.js
 *   node scripts/cleanup-auth.js --otp-retention-hours=24 --dry-run
 */

import 'dotenv/config';
import { closePool, query } from '../src/core/db.js';

function parseArgs(argv) {
  const args = {
    otpRetentionHours: 24,
    dryRun: false,
  };

  for (const arg of argv) {
    if (arg === '--dry-run') {
      args.dryRun = true;
    } else if (arg.startsWith('--otp-retention-hours=')) {
      const parsed = Number(arg.slice('--otp-retention-hours='.length));
      if (Number.isFinite(parsed) && parsed >= 0) {
        args.otpRetentionHours = Math.floor(parsed);
      }
    }
  }

  return args;
}

async function run() {
  const { otpRetentionHours, dryRun } = parseArgs(process.argv.slice(2));
  const safeHours = Math.max(0, Math.floor(otpRetentionHours));

  if (dryRun) {
    const [sessCount, mfaCount, otpCount] = await Promise.all([
      query(`SELECT COUNT(*) AS cnt FROM sessions WHERE expires_at <= UTC_TIMESTAMP()`),
      query(`SELECT COUNT(*) AS cnt FROM admin_mfa_challenges WHERE expires_at <= UTC_TIMESTAMP()`),
      query(
        `SELECT COUNT(*) AS cnt FROM email_otps WHERE expires_at <= (UTC_TIMESTAMP() - INTERVAL ${safeHours} HOUR)`
      ),
    ]);

    console.log(
      `[cleanup-auth][DRY RUN] Would delete: sessions=${sessCount[0].cnt}, admin_mfa_challenges=${mfaCount[0].cnt}, email_otps=${otpCount[0].cnt} (OTP retention: ${safeHours}h).`
    );
    return;
  }

  const sessRes = await query(`DELETE FROM sessions WHERE expires_at <= UTC_TIMESTAMP()`);
  const mfaRes = await query(`DELETE FROM admin_mfa_challenges WHERE expires_at <= UTC_TIMESTAMP()`);
  const otpRes = await query(
    `DELETE FROM email_otps WHERE expires_at <= (UTC_TIMESTAMP() - INTERVAL ${safeHours} HOUR)`
  );

  console.log(
    `[cleanup-auth] Purged expired records: sessions=${sessRes.affectedRows}, admin_mfa_challenges=${mfaRes.affectedRows}, email_otps=${otpRes.affectedRows}.`
  );
}

run()
  .then(async () => {
    await closePool();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('[cleanup-auth] Failed:', err.message || err);
    try {
      await closePool();
    } catch {
      // ignore
    }
    process.exit(1);
  });
