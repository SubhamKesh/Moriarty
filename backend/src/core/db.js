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
  charset: 'utf8mb4',
  decimalNumbers: true,
  allowPublicKeyRetrieval: process.env.NODE_ENV !== 'production',
};

export const pool = mysql.createPool(dbConfig);

/**
 * Execute a parameterized SQL query using the shared connection pool.
 */
export async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/**
 * Run a callback inside a MySQL transaction.
 * Automatically commits on resolve and rolls back on throw.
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