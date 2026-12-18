# Launch Status
- CSRF/onboarding/profile-upload fix: implemented, pending redeploy and live verification.
- Onboarding collation error: fixed in code, pending redeploy and live verification.
- Navbar/landing anchor scroll fix (mobile menu offset): implemented, verified in headless Chromium (desktop, mobile, cross-page, deep link, back button). Pending push + redeploy.
- Maintenance mode (migration 009, middleware, banner, gate, super-admin panel): migrations apply cleanly; maintenance toggle verified against a scratch MariaDB. Pending production run of `npm run migrate`.
- Open: confirm Super Admin > Sections order in production (a fresh DB seeds a different landing order than the design default).
- DB `read ECONNRESET` on GET /public/bootstrap (stale pooled connection to remote MySQL): fixed in backend/src/core/db.js, verified with a TCP-reset proxy against MariaDB. Pending redeploy and live verification.
