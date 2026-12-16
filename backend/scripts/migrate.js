import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MIGRATIONS_DIR = path.resolve(__dirname, '../migrations');

function buildSslConfig() {
  const sslFlag = String(process.env.DB_SSL || '').trim().toLowerCase();
  if (sslFlag !== 'true' && sslFlag !== '1') return undefined;
  return {
    rejectUnauthorized: String(process.env.DB_SSL_REJECT_UNAUTHORIZED || 'true').trim().toLowerCase() !== 'false',
  };
}

async function runMigrations() {
  const ssl = buildSslConfig();
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'moriarty_app',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'moriarty_hackathon',
    timezone: 'Z',
    charset: 'utf8mb4',
    multipleStatements: true,
    allowPublicKeyRetrieval: process.env.NODE_ENV !== 'production',
    ...(ssl ? { ssl } : {}),
  });

  try {
    await conn.execute(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        filename VARCHAR(255) NOT NULL UNIQUE,
        applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const [appliedRows] = await conn.query('SELECT filename FROM schema_migrations');
    const appliedSet = new Set(appliedRows.map((r) => r.filename));

    const entries = await fs.readdir(MIGRATIONS_DIR);
    const sqlFiles = entries.filter((name) => name.endsWith('.sql')).sort();

    if (sqlFiles.length === 0) {
      console.log('[migrate] No .sql migration files found.');
      return;
    }

    let appliedCount = 0;
    for (const filename of sqlFiles) {
      if (appliedSet.has(filename)) {
        console.log(`[migrate] Skipping already applied: ${filename}`);
        continue;
      }

      const fullPath = path.join(MIGRATIONS_DIR, filename);
      const sql = await fs.readFile(fullPath, 'utf8');

      console.log(`[migrate] Applying ${filename}...`);
      await conn.query(sql);
      await conn.execute('INSERT INTO schema_migrations (filename) VALUES (?)', [filename]);
      appliedCount += 1;
      console.log(`[migrate] Applied ${filename}`);
    }

    console.log(
      appliedCount === 0
        ? '[migrate] Database is already up to date.'
        : `[migrate] Successfully applied ${appliedCount} migration(s).`
    );
  } finally {
    await conn.end();
  }
}

runMigrations().catch((err) => {
  console.error('[migrate] Migration failed:', err);
  process.exit(1);
});
