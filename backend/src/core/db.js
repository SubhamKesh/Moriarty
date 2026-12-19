import 'dotenv/config';
import mysql from 'mysql2/promise';

const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'moriarty_app',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'moriarty_hackathon',
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_POOL_LIMIT) || 10,
  queueLimit: Number(process.env.DB_QUEUE_LIMIT) || 0,
  connectTimeout: Number(process.env.DB_CONNECT_TIMEOUT_MS) || 10_000,
  timezone: 'Z',
  // Collation name (not just 'utf8mb4') so the connection collation matches the schema
  // (utf8mb4_unicode_ci). Plain 'utf8mb4' makes mysql2 use utf8mb4_general_ci, which
  // clashes with the server/schema default and causes "Illegal mix of collations".
  charset: 'UTF8MB4_UNICODE_CI',
  decimalNumbers: true,
  // Remote/shared MySQL hosts silently close idle sockets. Keep sockets alive and recycle idle
  // connections before the server drops them, otherwise the next query fails with ECONNRESET.
  enableKeepAlive: true,
  keepAliveInitialDelay: 10_000,
  maxIdle: Number(process.env.DB_MAX_IDLE) || 2,
  idleTimeout: Number(process.env.DB_IDLE_TIMEOUT_MS) || 30_000,
  allowPublicKeyRetrieval: process.env.NODE_ENV !== 'production',
};

export const pool = mysql.createPool(dbConfig);

const TRANSIENT_CODES = new Set([
  'ECONNRESET',
  'EPIPE',
  'ETIMEDOUT',
  'PROTOCOL_CONNECTION_LOST',
  'ER_CONNECTION_KILLED',
]);

// Each failed attempt discards one dead pooled socket, so allow enough attempts to flush
// several stale idle connections (bounded so a real outage still fails fast).
const MAX_TRANSIENT_RETRIES = 5;

function isTransientConnError(err) {
  return Boolean(err) && (TRANSIENT_CODES.has(err.code) || err.fatal === true);
}

function isReadOnlySql(sql) {
  return /^\s*(SELECT|SHOW)\b/i.test(String(sql));
}

/**
 * Execute a parameterized SQL query using the shared connection pool.
 * A read-only query is retried if it hit a dead pooled socket (the pool discards each broken
 * connection, so a retry eventually gets a live or fresh one). Writes are never retried.
 */
export async function query(sql, params = []) {
  const readOnly = isReadOnlySql(sql);
  for (let attempt = 0; ; attempt += 1) {
    try {
      const [rows] = await pool.execute(sql, params);
      return rows;
    } catch (err) {
      if (!readOnly || !isTransientConnError(err) || attempt >= MAX_TRANSIENT_RETRIES) throw err;
      console.warn(`[db] Transient ${err.code || 'connection error'} on read query; retry ${attempt + 1}/${MAX_TRANSIENT_RETRIES}.`);
    }
  }
}

/**
 * Run a callback inside a MySQL transaction.
 * Automatically commits on resolve and rolls back on throw.
 */
export async function withTransaction(callback) {
  // Stale pooled socket: retry acquiring a connection and starting the transaction.
  // Nothing has run yet at this point, so this is safe.
  let conn;
  for (let attempt = 0; ; attempt += 1) {
    conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      break;
    } catch (err) {
      conn.destroy();
      if (attempt >= MAX_TRANSIENT_RETRIES || !isTransientConnError(err)) throw err;
    }
  }
  try {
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