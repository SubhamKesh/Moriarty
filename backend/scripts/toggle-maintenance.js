import 'dotenv/config';
import { closePool, query } from '../src/core/db.js';

const arg = (process.argv[2] || 'status').trim().toLowerCase();

async function main() {
  if (!['on', 'off', 'status'].includes(arg)) {
    console.error('Usage: node scripts/toggle-maintenance.js <on|off|status>');
    process.exitCode = 1;
    return;
  }

  if (arg === 'on' || arg === 'off') {
    const enabled = arg === 'on' ? 1 : 0;
    await query('UPDATE maintenance_settings SET is_enabled = ? WHERE id = 1', [enabled]);
    console.log(`[maintenance] Maintenance mode turned ${arg.toUpperCase()}.`);
  }

  const rows = await query(
    'SELECT is_enabled, title, expected_end_at, updated_at FROM maintenance_settings WHERE id = 1 LIMIT 1'
  );
  if (!rows.length) {
    console.log('[maintenance] No maintenance_settings row found. Run `npm run migrate` first.');
    return;
  }
  const r = rows[0];
  console.log('[maintenance] Current status:', {
    isEnabled: Boolean(r.is_enabled),
    title: r.title,
    expectedEndAt: r.expected_end_at,
    updatedAt: r.updated_at,
  });
}

main()
  .catch((err) => {
    console.error('[maintenance] Failed:', err?.message || err);
    process.exitCode = 1;
  })
  .finally(() => closePool());
