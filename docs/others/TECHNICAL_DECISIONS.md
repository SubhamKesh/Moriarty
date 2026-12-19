# Technical Decisions

## CSRF: session-bound token is authoritative (2026-12-18)
The token is stored in `sessions.csrf_token`. Requests must send it in `X-CSRF-Token`. The frontend gets it from the cookie or `/auth/me` (same-origin-restricted via CORS). Cookie double-submit remains only for requests with no session. Reason: on Hostinger shared hosting the JS-readable CSRF cookie was not reaching the frontend while the HttpOnly session cookie did.

## Production env checklist
- COOKIE_DOMAIN=.moriarty.gcettb.in only works if the API host is moriarty.gcettb.in or a subdomain of it (e.g. api.moriarty.gcettb.in). Otherwise browsers reject the cookies.
- COOKIE_SECURE=true (default is false), COOKIE_SAME_SITE=Lax.
- CORS_ALLOWED_ORIGINS=https://moriarty.gcettb.in (no trailing slash).
- Frontend VITE_API_BASE_URL must point to the deployed API's /api/v1.

## DB connection collation (2026-12-18)
mysql2 pool uses `charset: 'UTF8MB4_UNICODE_CI'` to match the schema (all migrations use utf8mb4_unicode_ci). Avoid `NULLIF(?, '')`-style param-vs-literal string comparisons in SQL; normalise in JS instead.

## Anchor scrolling clears the navbar bar only (2026-12-19)
`getHeaderOffset()` (frontend/src/lib/headerOffset.js) returns the bottom of the `<nav>` bar (plus the maintenance banner when shown), not the whole `<header>`. Measuring the whole header included the open mobile menu panel, so tapping a nav anchor on mobile overshot by ~470px. Both `Navbar.scrollToAnchor` and `App.ScrollManager` use it.

## Landing section order comes from the CMS (2026-12-19)
`adaptBootstrap` places the visible CMS sections into the default layout slots in backend `sort_order`. Migration 001 seeds a sort_order (organisers, notices, themes, prizes, timeline, ...) that differs from the default layout (themes, notices, timeline, prizes, ...), so a freshly seeded DB renders sections in the seeded order. Production order is whatever Super Admin > Sections is set to.

## Duplicate .tsx/.jsx files
Many sections/components exist as both `.tsx` and `.jsx` (e.g. pages/Landing, layout/Navbar, sections/Hero). Vite resolves `.jsx` before `.tsx`, so the `.jsx` files are the live ones and the `.tsx` copies are stale. Edit the `.jsx` files; delete the `.tsx` copies in a separate cleanup.

## DB pool resilience to dropped idle connections (2026-12-19)
Remote/shared MySQL hosts reset idle sockets; mysql2 only notices on the next query (`read ECONNRESET`, `fatal: true`). The pool now uses TCP keep-alive (`enableKeepAlive`, 10s initial delay), `maxIdle=2` and `idleTimeout=30s` (env: DB_MAX_IDLE, DB_IDLE_TIMEOUT_MS) so idle sockets are recycled before the server drops them. `query()` retries read-only statements (SELECT/SHOW) on transient connection errors (ECONNRESET, EPIPE, ETIMEDOUT, PROTOCOL_CONNECTION_LOST, fatal), up to 5 times, because each failure discards one dead pooled socket. Writes are never retried (they could run twice). `withTransaction` retries only acquiring a connection and BEGIN, before any work runs.
