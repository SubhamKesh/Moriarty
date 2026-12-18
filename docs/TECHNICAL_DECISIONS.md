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
