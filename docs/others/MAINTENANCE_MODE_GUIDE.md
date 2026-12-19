# Moriarty Maintenance Mode — Deployment & Usage Guide

## What Was Added

### Backend (`api.moriarty.gcettb.in`)
- **Database Migration**: `backend/migrations/009_maintenance_mode.sql` creates the singleton `maintenance_settings` table.
- **Core Service & Middleware**:
  - `backend/src/core/maintenanceService.js` — fetches maintenance settings with a 5-second in-memory TTL cache (immediately invalidated on Super Admin updates) and safe fallback if migration 009 hasn't run yet.
  - `backend/src/core/maintenanceMiddleware.js` — hooked globally in `backend/src/router.js`; allows `SUPER_ADMIN` sessions full access, keeps `/api/v1/health`, `/api/v1/public/bootstrap`, `/api/v1/public/maintenance`, `/api/v1/auth/me`, `/api/v1/auth/logout`, and Super Admin login/2FA reachable, and returns HTTP `503 MAINTENANCE_MODE` with `Retry-After` and no-cache headers for all other routes.
- **Auth Enforcement**: `backend/src/modules/auth/index.js` blocks `USER`, `JUDGE`, and `ADMIN` logins (and 2FA verification) with `503 MAINTENANCE_MODE` while allowing `SUPER_ADMIN` to authenticate normally.
- **Public & Super Admin Endpoints**:
  - `GET /api/v1/public/bootstrap` now includes `maintenance` (with `Cache-Control: no-store` and `X-LiteSpeed-Cache-Control: no-cache` for Hostinger LiteSpeed).
  - `GET /api/v1/public/maintenance` returns live maintenance status.
  - `GET /api/v1/superadmin/maintenance` & `PUT /api/v1/superadmin/maintenance` (with Audit Log recording).
- **Emergency SSH Script**: `backend/scripts/toggle-maintenance.js` (`npm run maintenance:toggle -- on|off|status`).

### Frontend (`moriarty.gcettb.in`)
- **Route Guard**: `MaintenanceGate` in `frontend/src/components/RouteGuards.jsx` wraps `/login`, `/register`, `/forgot-password`, `/dashboard`, `/onboarding`, `/payment`, `/submit-ppt`, `/change-password`, `/judge/*`, `/admin/*`, and (optionally) public subpages.
- **Super Admin Bypass Login**: `/superadmin/login` stays accessible during maintenance so a Super Admin can always sign in even if their session expires.
- **Mid-Session Kickout**: `frontend/src/lib/apiClient.js` + `BootstrapContext.jsx` listen for `503 MAINTENANCE_MODE` and immediately transition active `USER`/`JUDGE`/`ADMIN` sessions to the maintenance screen.
- **Formatted Maintenance Screen**: `frontend/src/modules/public/MaintenancePage.jsx` + `FormattedMarkdown` in `frontend/src/lib/textFormat.jsx` render headings, bold, italic, bullet lists, safe links, live countdown, contact note, and status refresh.
- **Super Admin Control Panel**: `frontend/src/modules/superAdminDashboard/panels/MaintenancePanel.jsx` (registered in `SuperAdminShell.jsx` & `constants.js`) provides a master toggle with confirmation, Markdown formatting toolbar, live preview, ETA countdown picker, landing banner toggle, and public subpage toggle.

## Deploying on Hostinger

1. **Backend (`api.moriarty.gcettb.in`)**:
   ```bash
   cd backend
   npm run migrate
   # Restart your Node.js app from Hostinger hPanel
   ```
2. **Frontend (`moriarty.gcettb.in`)**:
   ```bash
   cd frontend
   npm ci
   npm run build
   # Upload the generated frontend/dist/ contents to public_html
   ```
   Ensure your `public_html/.htaccess` has standard SPA fallback routing to `/index.html` so `/superadmin/login` and `/login` never 404 on direct refresh.
3. **Emergency Off-Switch (via Hostinger SSH)**:
   ```bash
   cd backend
   npm run maintenance:toggle -- off
   ```
