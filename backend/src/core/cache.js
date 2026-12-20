/**
 * Lightweight in-memory TTL + LRU-bounded DB cache with:
 * - Thundering-herd (in-flight promise) deduplication so concurrent requests on
 *   cache expiry only trigger a single MySQL query.
 * - Generation tracking so an invalidation occurring while a slow DB read is
 *   in flight never lets stale data overwrite the fresh cache.
 * - Prefix & domain-specific invalidation helpers wired into all write routes.
 */

const DEFAULT_MAX_ENTRIES = Math.max(50, Number(process.env.DB_CACHE_MAX_ENTRIES) || 500);
const SWEEP_INTERVAL_MS = 60_000;

/** @type {Map<string, { value: any, expiresAt: number }>} */
const store = new Map();

/** @type {Map<string, Promise<any>>} */
const inFlight = new Map();

/** Monotonic counter bumped on every invalidation to prevent stale in-flight writes. */
let globalGeneration = 0;

let stats = {
  hits: 0,
  misses: 0,
  deduped: 0,
  sets: 0,
  invalidations: 0,
};

const sweepTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (entry.expiresAt <= now) {
      store.delete(key);
    }
  }
}, SWEEP_INTERVAL_MS);
sweepTimer.unref();

function evictIfNeeded() {
  while (store.size >= DEFAULT_MAX_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey === undefined) break;
    store.delete(oldestKey);
  }
}

/**
 * Read a cached value or populate it via `loaderFn` with stampede protection.
 * @template T
 * @param {string} key
 * @param {number} ttlMs
 * @param {() => Promise<T>} loaderFn
 * @param {{ bypassCache?: boolean }} [options]
 * @returns {Promise<T>}
 */
export async function getOrSetCache(key, ttlMs, loaderFn, { bypassCache = false } = {}) {
  const now = Date.now();

  if (!bypassCache && ttlMs > 0) {
    const existing = store.get(key);
    if (existing) {
      if (existing.expiresAt > now) {
        // Refresh LRU order
        store.delete(key);
        store.set(key, existing);
        stats.hits += 1;
        return existing.value;
      }
      store.delete(key);
    }

    const pending = inFlight.get(key);
    if (pending) {
      stats.deduped += 1;
      return pending;
    }
  }

  stats.misses += 1;
  const startGen = globalGeneration;

  const promise = (async () => {
    try {
      const value = await loaderFn();
      if (ttlMs > 0 && globalGeneration === startGen) {
        evictIfNeeded();
        store.set(key, { value, expiresAt: Date.now() + ttlMs });
        stats.sets += 1;
      }
      return value;
    } finally {
      if (inFlight.get(key) === promise) {
        inFlight.delete(key);
      }
    }
  })();

  if (!bypassCache && ttlMs > 0) {
    inFlight.set(key, promise);
  }

  return promise;
}

export function invalidateCache(key) {
  globalGeneration += 1;
  store.delete(key);
  inFlight.delete(key);
  stats.invalidations += 1;
}

export function invalidateCachePrefix(prefix) {
  globalGeneration += 1;
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
  for (const key of inFlight.keys()) {
    if (key.startsWith(prefix)) {
      inFlight.delete(key);
    }
  }
  stats.invalidations += 1;
}

export function invalidatePublicCmsCache() {
  invalidateCachePrefix('public:');
}

export function invalidateSettingsCache(name = null) {
  if (name) {
    invalidateCache(`settings:${name}`);
  } else {
    invalidateCachePrefix('settings:');
  }
}

export function invalidateLeaderboardCache() {
  invalidateCachePrefix('leaderboard:');
}

export function invalidateAdminPermsCache(adminId = null) {
  if (adminId !== null && adminId !== undefined) {
    invalidateCache(`auth:admin_perms:${adminId}`);
  } else {
    invalidateCachePrefix('auth:admin_perms:');
  }
}

export function clearAllCache() {
  globalGeneration += 1;
  store.clear();
  inFlight.clear();
  stats.invalidations += 1;
}

export function getCacheStats() {
  return {
    ...stats,
    entries: store.size,
    inFlight: inFlight.size,
    maxEntries: DEFAULT_MAX_ENTRIES,
  };
}
