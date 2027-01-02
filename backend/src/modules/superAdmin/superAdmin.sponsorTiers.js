import { query, withTransaction } from '../../core/db.js';
import { AppError, readJsonBody, sendOk } from '../../core/http.js';
import { logAdminAudit } from '../adminCms/adminCms.helpers.js';

export const DEFAULT_SPONSOR_TIERS = [
  { key: 'GOLD', label: 'Gold Sponsors', sortOrder: 1 },
  { key: 'SILVER', label: 'Silver Sponsors', sortOrder: 2 },
  { key: 'BRONZE', label: 'Bronze Sponsors', sortOrder: 3 },
  { key: 'COMMUNITY_PARTNER', label: 'Community Partners', sortOrder: 4 },
];

export function normalizeSponsorTierKey(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
}

let ensureTablePromise = null;

async function ensureSponsorTiersTable() {
  if (!ensureTablePromise) {
    ensureTablePromise = (async () => {
      await query(`
        CREATE TABLE IF NOT EXISTS sponsor_tiers (
          tier_key VARCHAR(64) NOT NULL PRIMARY KEY,
          label VARCHAR(80) NOT NULL,
          sort_order INT NOT NULL DEFAULT 0,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      const countRows = await query(`SELECT COUNT(*) AS cnt FROM sponsor_tiers`);
      if (Number(countRows[0]?.cnt || 0) === 0) {
        for (const t of DEFAULT_SPONSOR_TIERS) {
          await query(
            `INSERT IGNORE INTO sponsor_tiers (tier_key, label, sort_order) VALUES (?, ?, ?)`,
            [t.key, t.label, t.sortOrder]
          );
        }
      }
    })().catch((err) => {
      ensureTablePromise = null;
      throw err;
    });
  }
  return ensureTablePromise;
}

export async function getSponsorTiers() {
  await ensureSponsorTiersTable();
  const rows = await query(
    `SELECT tier_key, label, sort_order
     FROM sponsor_tiers
     ORDER BY sort_order ASC, created_at ASC, tier_key ASC`
  );
  if (!rows.length) return DEFAULT_SPONSOR_TIERS;
  return rows.map((r) => ({
    key: r.tier_key,
    label: r.label,
    sortOrder: Number(r.sort_order || 0),
  }));
}

export async function handleListSponsorTiers(req, res) {
  const tiers = await getSponsorTiers();
  return sendOk(res, { items: tiers });
}

export async function handleCreateSponsorTier(req, res) {
  await ensureSponsorTiersTable();
  const body = await readJsonBody(req);
  const label = typeof body.label === 'string' ? body.label.trim().replace(/\s+/g, ' ') : '';
  if (label.length < 2 || label.length > 80) {
    throw new AppError('VALIDATION_ERROR', 'Section name must be between 2 and 80 characters.', 400);
  }

  const key = normalizeSponsorTierKey(body.key || label);
  if (!key || key.length < 2) {
    throw new AppError('VALIDATION_ERROR', 'Section name must contain letters or numbers.', 400);
  }

  const existing = await query(`SELECT tier_key FROM sponsor_tiers WHERE tier_key = ? LIMIT 1`, [key]);
  if (existing.length) {
    throw new AppError('CONFLICT', `Sponsor section "${label}" already exists.`, 409);
  }

  const created = await withTransaction(async (conn) => {
    const [maxRows] = await conn.execute(`SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM sponsor_tiers`);
    const nextOrder = Number(maxRows[0]?.max_order || 0) + 1;
    await conn.execute(
      `INSERT INTO sponsor_tiers (tier_key, label, sort_order) VALUES (?, ?, ?)`,
      [key, label, nextOrder]
    );
    await logAdminAudit(conn, req, {
      sectionKey: 'sponsors',
      action: 'CREATE_TIER',
      entityId: null,
      afterSnapshot: { key, label, sortOrder: nextOrder },
    });
    return { key, label, sortOrder: nextOrder };
  });

  return sendOk(res, created, null, 201);
}

export async function handleDeleteSponsorTier(req, res) {
  await ensureSponsorTiersTable();
  const key = normalizeSponsorTierKey(req.params.key);
  if (!key) {
    throw new AppError('VALIDATION_ERROR', 'Invalid sponsor section key.', 400);
  }

  const existing = await query(`SELECT tier_key, label FROM sponsor_tiers WHERE tier_key = ? LIMIT 1`, [key]);
  if (!existing.length) {
    throw new AppError('NOT_FOUND', 'Sponsor section not found.', 404);
  }

  const result = await withTransaction(async (conn) => {
    const [delSponsors] = await conn.execute(`DELETE FROM sponsors WHERE UPPER(tier) = ?`, [key]);
    await conn.execute(`DELETE FROM sponsor_tiers WHERE tier_key = ?`, [key]);
    await logAdminAudit(conn, req, {
      sectionKey: 'sponsors',
      action: 'DELETE_TIER',
      entityId: null,
      beforeSnapshot: { key, label: existing[0].label, deletedSponsors: delSponsors.affectedRows || 0 },
    });
    return { key, deletedSponsors: delSponsors.affectedRows || 0 };
  });

  return sendOk(res, result);
}
