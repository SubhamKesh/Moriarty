import 'dotenv/config';
import mysql from 'mysql2/promise';

function buildSslConfig() {
  const sslFlag = String(process.env.DB_SSL || '').trim().toLowerCase();
  if (sslFlag !== 'true' && sslFlag !== '1') {
    return undefined;
  }
  return {
    rejectUnauthorized: String(process.env.DB_SSL_REJECT_UNAUTHORIZED || 'true').trim().toLowerCase() !== 'false',
  };
}

const ssl = buildSslConfig();

const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'moriarty_app',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'moriarty_hackathon',
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_POOL_LIMIT) || 10,
  queueLimit: Number(process.env.DB_QUEUE_LIMIT) || 100,
  connectTimeout: Number(process.env.DB_CONNECT_TIMEOUT_MS) || 10_000,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10_000,
  timezone: 'Z',
  charset: 'utf8mb4',
  decimalNumbers: true,
  allowPublicKeyRetrieval: process.env.NODE_ENV !== 'production',
  ...(ssl ? { ssl } : {}),
};

export const pool = mysql.createPool(dbConfig);

/**
 * Execute a parameterized SQL query using the shared connection pool.
 * @param {string} sql
 * @param {Array<unknown>} [params]
 */
export async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/**
 * Run a callback inside a MySQL transaction.
 * Automatically commits on resolve and rolls back on throw.
 * @template T
 * @param {(conn: import('mysql2/promise').PoolConnection) => Promise<T>} callback
 * @returns {Promise<T>}
 */
export async function withTransaction(callback) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await callback(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      // Ignore rollback errors so the original error surfaces
    }
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * Verify database connectivity.
 * @returns {Promise<boolean>}
 */
export async function pingDb() {
  const [rows] = await pool.query('SELECT 1 AS ok');
  return Array.isArray(rows) && rows.length > 0;
}

/**
 * Gracefully close all pooled MySQL connections.
 */
export async function closePool() {
  await pool.end();
}
