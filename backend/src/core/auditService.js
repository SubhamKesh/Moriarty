const VALID_ROLES = new Set(['USER', 'JUDGE', 'ADMIN', 'SUPER_ADMIN']);

/**
 * Safely converts an object/value into a JSON string for MySQL JSON columns.
 */
function toJsonOrNull(value) {
  if (value === undefined || value === null) return null;
  try {
    return JSON.stringify(value);
  } catch {
    return JSON.stringify({ serializationError: true });
  }
}

/**
 * Writes an immutable audit trail entry into `audit_logs`.
 * Works with either the shared mysql2 pool (`db`) or an active transaction connection (`conn`).
 *
 * @param {import('mysql2/promise').Pool | import('mysql2/promise').PoolConnection} dbOrConn
 * @param {object} entry
 * @param {number|null} [entry.actorId]
 * @param {string} entry.actorEmail
 * @param {'USER'|'JUDGE'|'ADMIN'|'SUPER_ADMIN'} entry.actorRole
 * @param {string} entry.sectionKey
 * @param {string} entry.action
 * @param {string|number|null} [entry.entityId]
 * @param {object|null} [entry.beforeSnapshot]
 * @param {object|null} [entry.afterSnapshot]
 * @param {string|null} [entry.ipAddress]
 */
export async function writeAuditLog(
  dbOrConn,
  {
    actorId = null,
    actorEmail,
    actorRole,
    sectionKey,
    action,
    entityId = null,
    beforeSnapshot = null,
    afterSnapshot = null,
    ipAddress = null,
  }
) {
  if (!dbOrConn || typeof dbOrConn.execute !== 'function') {
    throw new Error('writeAuditLog requires a valid mysql2 pool or connection');
  }
  if (!actorEmail || !VALID_ROLES.has(actorRole) || !sectionKey || !action) {
    throw new Error('writeAuditLog missing required fields: actorEmail, actorRole, sectionKey, action');
  }

  const sql = `
    INSERT INTO audit_logs (
      actor_id,
      actor_email,
      actor_role,
      section_key,
      action,
      entity_id,
      before_snapshot,
      after_snapshot,
      ip_address
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const values = [
    actorId ?? null,
    String(actorEmail).slice(0, 255),
    actorRole,
    String(sectionKey).slice(0, 40),
    String(action).slice(0, 40),
    entityId !== null && entityId !== undefined ? String(entityId).slice(0, 64) : null,
    toJsonOrNull(beforeSnapshot),
    toJsonOrNull(afterSnapshot),
    ipAddress ? String(ipAddress).slice(0, 45) : null,
  ];

  const [result] = await dbOrConn.execute(sql, values);
  return result.insertId;
}