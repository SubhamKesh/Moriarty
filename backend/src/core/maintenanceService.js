import { query } from './db.js';
import { AppError } from './http.js';
import { getOrSetCache, invalidateCache } from './cache.js';

const MAINTENANCE_CACHE_KEY = 'system:maintenance';
const CACHE_TTL_MS = 30_000;

export const DEFAULT_MAINTENANCE_STATE = Object.freeze({
  isEnabled: false,
  title: 'Scheduled Maintenance',
  messageMd:
    'The **Moriarty Portal** is currently undergoing scheduled maintenance.\n\nPlease check back shortly.',
  expectedEndAt: null,
  showLandingBanner: true,
  allowPublicSubpages: true,
  contactNote: null,
  updatedBy: null,
  updatedAt: null,
});


function mapRow(row) {
  if (!row) return { ...DEFAULT_MAINTENANCE_STATE };
  return {
    isEnabled: Boolean(row.is_enabled),
    title: row.title || DEFAULT_MAINTENANCE_STATE.title,
    messageMd: row.message_md || DEFAULT_MAINTENANCE_STATE.messageMd,
    expectedEndAt: row.expected_end_at ? new Date(row.expected_end_at).toISOString() : null,
    showLandingBanner: Boolean(row.show_landing_banner),
    allowPublicSubpages: Boolean(row.allow_public_subpages),
    contactNote: row.contact_note || null,
    updatedBy: row.updated_by ?? null,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
  };
}

/**
 * Strip internal audit fields for public responses and 503 error payloads.
 */
export function formatMaintenancePublic(state) {
  const s = state || DEFAULT_MAINTENANCE_STATE;
  return {
    isEnabled: Boolean(s.isEnabled),
    title: s.title,
    messageMd: s.messageMd,
    expectedEndAt: s.expectedEndAt,
    showLandingBanner: Boolean(s.showLandingBanner),
    allowPublicSubpages: Boolean(s.allowPublicSubpages),
    contactNote: s.contactNote,
    updatedAt: s.updatedAt,
  };
}

/**
 * Clear in-memory maintenance cache immediately (called after Super Admin updates).
 */
export function invalidateMaintenanceCache() {
  invalidateCache(MAINTENANCE_CACHE_KEY);
}

/**
 * Fetch maintenance settings from MySQL with a stampede-protected in-memory TTL cache.
 * Falls back gracefully to disabled if migration 009 has not been applied yet.
 */
export async function getMaintenanceState({ bypassCache = false } = {}) {
  return getOrSetCache(
    MAINTENANCE_CACHE_KEY,
    CACHE_TTL_MS,
    async () => {
      try {
        const rows = await query(
          `SELECT is_enabled, title, message_md, expected_end_at,
                  show_landing_banner, allow_public_subpages, contact_note,
                  updated_by, updated_at
           FROM maintenance_settings
           WHERE id = 1
           LIMIT 1`
        );
        return mapRow(rows[0] || null);
      } catch (err) {
        // ER_NO_SUCH_TABLE (1146): allow server to boot cleanly before migration 009 runs
        if (err?.code === 'ER_NO_SUCH_TABLE' || err?.errno === 1146) {
          return { ...DEFAULT_MAINTENANCE_STATE };
        }
        throw err;
      }
    },
    { bypassCache }
  );
}

/**
 * Compute Retry-After seconds from expectedEndAt if it is in the future.
 */
export function computeRetryAfterSeconds(state) {
  if (!state?.expectedEndAt) return null;
  const targetMs = new Date(state.expectedEndAt).getTime();
  if (!Number.isFinite(targetMs)) return null;
  const diffSec = Math.ceil((targetMs - Date.now()) / 1000);
  return diffSec > 0 ? diffSec : null;
}

/**
 * Build a standardized 503 AppError carrying the public maintenance payload.
 */
export function buildMaintenanceError(state) {
  const pub = formatMaintenancePublic(state);
  return new AppError(
    'MAINTENANCE_MODE',
    pub.title || 'The portal is currently under scheduled maintenance.',
    503,
    pub
  );
}
