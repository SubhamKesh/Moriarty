# MORIARTY 2027 — Local Development & Database Setup Guide

This guide walks through setting up and running the **MySQL 8.0+ database**, **Vanilla Node.js ESM backend**, and **Vite + React + Tailwind CSS v4 frontend** locally for the MORIARTY 2027 Hackathon portal.

---

## 1. Architecture & Stack Overview

| Layer | Directory | Tech Stack | Default Local URL |
| :--- | :--- | :--- | :--- |
| **Frontend** | `frontend/` | Vite 8, React 19, Tailwind CSS v4, React Router 7, Motion, GSAP | `http://localhost:5173` |
| **Backend API** | `backend/` | Vanilla Node.js 20+ LTS ESM (`node:http`, `node:crypto`), `mysql2`, `nodemailer`, `dotenv` (zero Express/Fastify/ORMs) | `http://localhost:4000/api/v1` |
| **Database** | `backend/migrations/` | MySQL 8.0+ (`InnoDB`, `utf8mb4_unicode_ci`) | `127.0.0.1:3306` |
| **Media & Email** | External services | Cloudinary (direct signed browser uploads) & SMTP via Nodemailer | Configured via `.env` |

### Prerequisites

- **Node.js `>= 20.0.0`** (verify with `node -v`) — required for native `fetch`, `node --watch`, and `node:crypto` APIs.
- **npm `>= 10`** (bundled with Node.js 20+).
- **MySQL Server `8.0+`** running locally (or a reachable MySQL 8.0+ instance).
- *(Optional for media uploads)* A free Cloudinary account.
- *(Optional for OTP & status emails)* SMTP credentials (e.g., Gmail App Password, Brevo, Resend SMTP, or Mailtrap for local testing).

---

## 2. Step 1 — Set Up the MySQL 8.0+ Database

Start your local MySQL service, connect as `root`, and create the database and dedicated application user using `utf8mb4_unicode_ci` collation (required to match `backend/src/core/db.js`).

```sql
CREATE DATABASE IF NOT EXISTS moriarty_hackathon
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'moriarty_app'@'localhost' IDENTIFIED BY 'change_me_local';
CREATE USER IF NOT EXISTS 'moriarty_app'@'127.0.0.1' IDENTIFIED BY 'change_me_local';

GRANT ALL PRIVILEGES ON moriarty_hackathon.* TO 'moriarty_app'@'localhost';
GRANT ALL PRIVILEGES ON moriarty_hackathon.* TO 'moriarty_app'@'127.0.0.1';
FLUSH PRIVILEGES;
```

> **Collation Note:** The backend pool explicitly connects with `charset: 'UTF8MB4_UNICODE_CI'`. Keeping the database and tables on `utf8mb4_unicode_ci` prevents `Illegal mix of collations` errors during queries.

---

## 3. Step 2 — Configure & Run the Backend

### 3.1 Install Dependencies

```bash
cd backend
npm install
```

### 3.2 Create `backend/.env`

Copy the template file:

- **macOS / Linux (Bash):**
  ```bash
  cp .env.example .env
  ```
- **Windows (PowerShell 7):**
  ```powershell
  Copy-Item .env.example .env
  ```

Generate a cryptographically secure 32-byte (64-hex-character) `TOTP_ENCRYPTION_KEY` for encrypting Admin/Super Admin 2FA secrets at rest:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Fill in `backend/.env` using the reference table below:

| Variable | Required | Local Default / Example | Description |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Yes | `development` | Enables `allowPublicKeyRetrieval` for local MySQL and detailed error messages. |
| `PORT` | Yes | `4000` | HTTP port the Node.js server listens on (`HOST` defaults to `0.0.0.0`). |
| `CORS_ALLOWED_ORIGINS` | Yes | `http://localhost:5173` | Comma-separated frontend origins allowed to send credentials/cookies. |
| `DB_HOST` | Yes | `127.0.0.1` | MySQL host (use `127.0.0.1` instead of `localhost` to avoid IPv6 socket issues). |
| `DB_PORT` | Yes | `3306` | MySQL port. |
| `DB_USER` | Yes | `moriarty_app` | MySQL username. |
| `DB_PASSWORD` | Yes | `change_me_local` | MySQL password. |
| `DB_NAME` | Yes | `moriarty_hackathon` | MySQL database name. |
| `DB_POOL_LIMIT` | No | `10` | Max concurrent pooled connections. |
| `DB_MAX_IDLE` / `DB_IDLE_TIMEOUT_MS` | No | `2` / `30000` | Recycles idle sockets before remote MySQL drops them (`ECONNRESET`). |
| `COOKIE_SECURE` | Yes | `false` | Must be `false` on `http://localhost`; set to `true` in HTTPS production. |
| `COOKIE_SAME_SITE` | Yes | `Lax` | Use `Lax` locally; use `None` (with `COOKIE_SECURE=true`) if frontend and API are on different domains. |
| `COOKIE_DOMAIN` | No | *(unset locally)* | Production only (e.g., `.moriarty.gcettb.in`). Leave commented out on `localhost`. |
| `ADMIN_SESSION_TTL_HOURS` | No | `8` | Session lifetime for `ADMIN`, `SUPER_ADMIN`, and `JUDGE` accounts. |
| `USER_SESSION_TTL_DAYS` | No | `7` | Session lifetime for `USER` (participant) accounts. |
| `TOTP_ENCRYPTION_KEY` | Yes | 64-char hex string | AES-256-GCM key used by `totpService.js` to encrypt authenticator secrets. |
| `TOTP_ISSUER` | No | `MoriartyHackathon` | Label shown in Google Authenticator / Authy. |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | Optional locally | `smtp.gmail.com` / `587` | Needed to send real OTP, team, and payment emails. Server still boots if omitted. |
| `EMAIL_FROM` / `EMAIL_REPLY_TO` | Optional locally | `"Moriarty Hackathon <noreply@example.com>"` | Separate From and Reply-To headers for outgoing emails. |
| `CLOUDINARY_CLOUD_NAME` / `API_KEY` / `API_SECRET` | Optional locally | Your Cloudinary creds | Required when testing profile photo, payment proof, PPT, or CMS uploads. |
| `CLOUDINARY_PUBLIC_BASE_URL` | Optional locally | `https://res.cloudinary.com/<cloud>/` | Strict prefix allowlist enforced by `isValidCloudinaryUrl()`. |
| `SUPERADMIN_NAME` | For seeding | `Chief Architect` | Initial Super Admin display name. |
| `SUPERADMIN_EMAIL` | For seeding | `superadmin@example.com` | Initial Super Admin login email. |
| `SUPERADMIN_PASSWORD` | For seeding | `ChangeMe1234!` | Initial Super Admin password (minimum 10 characters). |

### 3.3 Run SQL Migrations

The migration runner (`backend/scripts/migrate.js`) executes all `.sql` files in `backend/migrations/` in alphabetical order (`001` through `009`) and records each applied filename in the `schema_migrations` table so re-runs are idempotent.

```bash
npm run migrate
```

**Included Migrations:**
1. `001_auth_rbac.sql` — `users`, `admin_mfa_challenges`, `sessions`, `email_otps`, `site_sections` (seeded with the 13 modular keys), `admin_permissions`, `media_assets`.
2. `002_teams_payments_judging.sql` — `payment_settings`, `payment_qr_codes`, `teams`, `ppt_submissions`, `judge_scores`, `judge_references`.
3. `003_site_cms.sql` — `site_settings`, `themes`, `notices`, `timeline_items`, `prizes`.
4. `004_community_cms.sql` — `organisers`, `sponsors`, `gallery_items`, `faq_categories`, `faqs`, `terms_documents`, `how_to_reach`.
5. `005_inquiries_audit.sql` — `contact_inquiries`, `audit_logs`.
6. `006_payment_upi_settings.sql` — Adds dynamic NPCI UPI ID/payee settings to `payment_settings`.
7. `007_db_hardening.sql` — Foreign key constraints and composite indexes for production scale.
8. `008_gallery_video_support.sql` — Adds `media_type`, `youtube_url`, and `thumbnail_url` to `gallery_items`.
9. `009_maintenance_mode.sql` — `maintenance_settings` singleton table.

> **Note on `docs/moriarty_full_schema.sql`:** Always prefer `npm run migrate` over importing the snapshot dump so `schema_migrations` stays synchronized for future migrations (`010+`).

### 3.4 Seed the Initial Super Admin & Payment Defaults

```bash
npm run seed:superadmin
```

This idempotently creates your `SUPER_ADMIN` user (with `totp_enabled = 0` so you set up 2FA on first login) and seeds the default `payment_settings` row (Hardware ₹100/person, Software ₹49/person).

### 3.5 Start the Backend Server

```bash
# Development mode (auto-reloads on file changes via Node 20 --watch)
npm run dev

# Production mode
npm start
```

Verify the server and database connection:

- **Bash:** `curl http://localhost:4000/api/v1/health`
- **PowerShell 7:** `Invoke-RestMethod http://localhost:4000/api/v1/health`

Expected response:

```json
{
  "ok": true,
  "data": {
    "status": "ok",
    "db": "connected",
    "timestamp": "2026-12-19T08:00:00.000Z"
  },
  "error": null,
  "meta": null
}
```

---

## 4. Step 3 — Configure & Run the Frontend

Open a second terminal window:

```bash
cd frontend
npm install
```

Create `frontend/.env`:

- **Bash:** `cp .env.example .env`
- **PowerShell 7:** `Copy-Item .env.example .env`

Confirm `frontend/.env` points to your running backend:

```env
VITE_API_BASE_URL=http://localhost:4000/api/v1
```

Start the Vite dev server:

```bash
npm run dev
```

The app will be available at `http://localhost:5173`.

### Useful Frontend Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start Vite HMR development server (`http://localhost:5173`). |
| `npm run build` | Production bundle into `frontend/dist/` with vendor chunk splitting. |
| `npm run lint` | Run `oxlint` static analysis across `frontend/src/`. |
| `npm run preview` | Preview the built `dist/` bundle locally. |

---

## 5. First-Time Super Admin Login & 2FA Setup

1. Open `http://localhost:5173/login`.
2. Enter the `SUPERADMIN_EMAIL` and `SUPERADMIN_PASSWORD` from `backend/.env`.
3. Because `ADMIN` and `SUPER_ADMIN` accounts enforce mandatory RFC 6238 TOTP 2FA, the login response returns `mfaStatus: "SETUP_REQUIRED"` along with a QR code (`qrSvg`) and manual secret key.
4. Scan the QR code with Google Authenticator, Authy, or 1Password, and submit the 6-digit code.
5. You are redirected to `/superadmin/dashboard`, where you can configure Payment UPI settings, create `ADMIN` and `JUDGE` accounts, toggle the 13 modular Admin tickboxes, and manage Maintenance Mode.

---

## 6. Operational Backend CLI Scripts

Run these from `backend/`:

| Command | Script | What It Does |
| :--- | :--- | :--- |
| `npm run migrate` | `scripts/migrate.js` | Applies pending `.sql` migrations in `backend/migrations/`. |
| `npm run seed:superadmin` | `scripts/seed-superadmin.js` | Idempotently seeds initial Super Admin and default payment settings. |
| `npm run reset:superadmin-2fa -- --email you@example.com` | `scripts/reset-superadmin-2fa.js` | Emergency recovery if a Super Admin loses their authenticator device (revokes active sessions and writes an audit log). |
| `npm run maintenance:toggle -- on\|off\|status` | `scripts/toggle-maintenance.js` | Toggles or inspects Maintenance Mode directly from the terminal. |
| `npm run cleanup:auth` | `scripts/cleanup-auth.js` | Purges expired `sessions`, `email_otps`, and `admin_mfa_challenges` (supports `--dry-run`). |
| `npm run cleanup:media` | `scripts/cleanup-media.js` | Sweeps abandoned `PENDING` Cloudinary uploads older than 24h (supports `--hours=12 --dry-run` or `--public-id=...`). |
| `npm run test:phase4` | `scripts/test-phase4-edge-cases.js` | Runs end-to-end integration/edge-case tests against a running local server. |
| `node scripts/test-smtp-live.js --to you@example.com` | `scripts/test-smtp-live.js` | Sends a live test email to verify SMTP credentials. |

---

## 7. Common Local Troubleshooting

| Symptom | Cause | Fix |
| :--- | :--- | :--- |
| `CORS_FORBIDDEN` or cookies not sent on `localhost` | `CORS_ALLOWED_ORIGINS` mismatch or `COOKIE_SECURE=true` over HTTP | Ensure `CORS_ALLOWED_ORIGINS=http://localhost:5173`, `COOKIE_SECURE=false`, `COOKIE_SAME_SITE=Lax`, and leave `COOKIE_DOMAIN` unset. |
| `CSRF_INVALID` (403) on `POST`/`PUT`/`PATCH`/`DELETE` | Missing `X-CSRF-Token` header or stale cookie | `apiClient.js` automatically reads `moriarty_csrf` or fetches `/auth/me`. Clear browser cookies for `localhost` and log in again. |
| `ER_NOT_SUPPORTED_AUTH_MODE` or public key error | MySQL 8 `caching_sha2_password` over non-SSL localhost | Ensure `NODE_ENV=development` (enables `allowPublicKeyRetrieval: true` in `db.js` and `migrate.js`). |
| `Illegal mix of collations` | Database or table created with `utf8mb4_0900_ai_ci` instead of `utf8mb4_unicode_ci` | Recreate the DB with `COLLATE utf8mb4_unicode_ci` and re-run `npm run migrate`. |
| `CLOUDINARY_NOT_CONFIGURED` or `INVALID_MEDIA_URL` | Missing Cloudinary env vars | Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, and `CLOUDINARY_PUBLIC_BASE_URL` (with trailing slash) in `backend/.env`. |
| Server exits immediately on `npm run migrate` | MySQL service not running or wrong `DB_PASSWORD` | Start the MySQL 8 service and verify credentials with `mysql -u moriarty_app -p moriarty_hackathon`. |
