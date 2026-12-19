# MORIARTY 2027 — Complete API Endpoints Reference

This document catalogs every HTTP endpoint exposed by the Vanilla Node.js backend (`backend/src/`), organized by module, with authentication requirements, RBAC gates, query parameters, and behavior.

---

## 1. Global API Conventions

- **Base URL:** `/api/v1` (e.g., `http://localhost:4000/api/v1`)
- **Request Body Limit:** `64 KB` JSON (`413 PAYLOAD_TOO_LARGE` if exceeded). File uploads go directly from the browser to Cloudinary using signed parameters.
- **Request Timeout:** `15 seconds` (`408 REQUEST_TIMEOUT`).
- **Standard Success Envelope:**
  ```json
  { "ok": true, "data": { ... }, "error": null, "meta": null }
  ```
- **Standard Error Envelope:**
  ```json
  { "ok": false, "data": null, "error": { "code": "ERROR_CODE", "message": "Human readable message", "details": {} }, "meta": null }
  ```
- **Authentication:** `HttpOnly` cookie `moriarty_sid` (SHA-256 hashed in `sessions`).
- **CSRF Protection:** All authenticated mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`) require the `X-CSRF-Token` header matching the active session's `csrf_token` (provided via `moriarty_csrf` / `csrf_token` cookies or `GET /api/v1/auth/me`).
- **Maintenance Mode Gate:** Executed globally in `router.js` via `enforceMaintenanceMode()`. When enabled, all non-whitelisted endpoints return `503 MAINTENANCE_MODE` (with `Retry-After` header if `expectedEndAt` is set) for unauthenticated visitors, `USER`, `JUDGE`, and `ADMIN` roles. `SUPER_ADMIN` sessions always bypass maintenance mode.

---

## 2. System & Health

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public *(always allowed in maintenance)* | Pings MySQL (`SELECT 1`) and returns `{ status: "ok", db: "connected", timestamp }` or `503 DB_UNAVAILABLE`. |

---

## 3. Public CMS & Inquiries (`publicCms`)

| Method | Endpoint | Access & Limits | Query / Body | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/public/bootstrap` | Public *(always allowed)* | — | Returns the full initial landing page payload: site settings, visible `site_sections`, organisers, themes, prizes + prize display mode, timeline, sponsors, how-to-reach, notices summary, and live maintenance state (`Cache-Control: no-store`). |
| `GET` | `/api/v1/public/maintenance` | Public *(always allowed)* | — | Returns public maintenance status, title, markdown message, `expectedEndAt`, banner flag, and contact note. |
| `GET` | `/api/v1/public/gallery` | Public *(optional in maintenance)* | — | Lists visible photo and YouTube video gallery items ordered by `sort_order`. |
| `GET` | `/api/v1/public/faqs` | Public *(optional in maintenance)* | `?page=1&limit=10&category=<slug>&q=<search>` | Paginated list of visible FAQs and categories (max `limit=50`). Also accepts `search` alias for `q`. |
| `GET` | `/api/v1/public/terms` | Public *(optional in maintenance)* | — | Returns the active Terms & Conditions document (`doc_version`, markdown/HTML content). |
| `GET` | `/api/v1/public/notices` | Public *(optional in maintenance)* | `?type=GENERAL\|PROBLEM_STATEMENT\|RESULT&themeId=<id>` | Lists published notices/problem statements/results with optional type and theme filters. |
| `POST` | `/api/v1/public/inquiries` | Public *(5 req / 15 min per IP)* | `{ senderName, senderEmail, subject, message }` | Submits a contact form inquiry into `contact_inquiries` (`201 Created`). |
| `GET` | `/api/v1/public/teams/lookup` | Public | `?code=<8-char-code>` | Looks up public summary info for a team by its 8-character alphanumeric join code. |

---

## 4. Authentication, Email OTP & Admin 2FA (`auth`)

| Method | Endpoint | Access & Limits | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/signup` *(alias: `/api/v1/auth/register`)* | Public *(10 req / 15 min)* | Creates an unverified `USER` account (or refreshes an unverified one) and emails a 6-digit `EMAIL_VERIFY` OTP (`201 Created`). |
| `POST` | `/api/v1/auth/verify-email-otp` | Public *(15 req / 15 min)* | Verifies the 6-digit `EMAIL_VERIFY` OTP, marks `email_verified_at`, creates a session, and sets `moriarty_sid` + CSRF cookies. |
| `POST` | `/api/v1/auth/resend-otp` | Public *(15 req / 15 min)* | Resends an `EMAIL_VERIFY` or `PASSWORD_RESET` OTP (respects cooldowns; prevents user enumeration; blocks staff/judge password resets). |
| `POST` | `/api/v1/auth/login` | Public *(20 req / 15 min; always allowed)* | Unified 4-role login. `USER` (verified) and `JUDGE` receive immediate session cookies. `ADMIN` and `SUPER_ADMIN` receive a 5-minute MFA challenge (`SETUP_REQUIRED` with QR SVG, or `VERIFY_REQUIRED`). |
| `POST` | `/api/v1/auth/admin/2fa/confirm-setup` *(alias: `/api/v1/auth/mfa/confirm-setup`)* | Public w/ MFA token *(20 req / 15 min; always allowed)* | Completes first-time TOTP 2FA setup for `ADMIN`/`SUPER_ADMIN`, activates `totp_enabled = 1`, writes audit log, and sets session cookies. |
| `POST` | `/api/v1/auth/admin/2fa/verify` *(alias: `/api/v1/auth/mfa/verify`)* | Public w/ MFA token *(20 req / 15 min; always allowed)* | Verifies a 6-digit TOTP code (with replay protection via `totp_last_used_step` and max attempt lockouts), writes audit log, and sets session cookies. |
| `POST` | `/api/v1/auth/forgot-password` | Public *(10 req / 15 min)* | Issues a `PASSWORD_RESET` email OTP for `USER` accounts only (staff/judges must be reset by a Super Admin). |
| `POST` | `/api/v1/auth/reset-password` | Public *(15 req / 15 min)* | Verifies `PASSWORD_RESET` OTP, updates password hash, revokes all prior sessions, and clears cookies. |
| `GET` | `/api/v1/auth/me` | Authenticated *(always allowed)* | Returns current `user`, `permissions` (for `ADMIN`), active `csrfToken`, `mustChangePassword`, and `dashboardRoute`. |
| `POST` | `/api/v1/auth/logout` | Any *(always allowed)* | Deletes the active session row from `sessions` and clears session + CSRF cookies. |
| `POST` | `/api/v1/auth/change-password` | Authenticated + CSRF | Verifies `currentPassword`, sets `newPassword`, clears `must_change_password`, revokes all *other* sessions, and logs an audit entry for staff/judges. |

---

## 5. User Portal — Participants (`userPortal`)

All routes require `requireAuth`, `requireRole('USER')`, and `requireVerifiedUser`. Mutating routes also require `requireCsrf`.

| Method | Endpoint | Aliases / Extra Guards | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/user/me` | Alias: `/api/v1/user/dashboard` | Returns complete participant profile, onboarding step, team details, roster, payment status, and PPT submission status. |
| `PUT` | `/api/v1/user/profile` | CSRF | Updates `fullName`, `phone`, `collegeName`, `selectedTrack` (locked once in a team), and Cloudinary `profileImageUrl`. Marks media asset `ATTACHED`. |
| `PUT` | `/api/v1/user/profile/socials` | CSRF | Saves participant social links (`github`, `linkedin`, `instagram`, `twitter`, `portfolio`) and advances onboarding step to `COLLEGE_HANDLES`. |
| `POST` | `/api/v1/user/onboarding/complete` | Alias: `/api/v1/user/onboarding`; CSRF | Finalizes onboarding (acknowledges college handles, records WhatsApp channel join & Terms version, optionally saves combined profile/socials) and sets `onboarding_step = 'DASHBOARD'`. |
| `POST` | `/api/v1/user/team/create` | Alias: `/api/v1/teams`; CSRF | Creates a new team with a unique 8-character `team_code`, assigns the creator as `leader_user_id` (`is_leader = 1`), and sets `payment_status = 'UNPAID'` (`201 Created`). |
| `GET` | `/api/v1/teams/lookup` | `?code=XXXXXXXX` | Authenticated team lookup returning team name, track, leader name, current member count, max size, and roster lock status. |
| `POST` | `/api/v1/user/team/join` | Alias: `/api/v1/teams/join`; CSRF | Concurrency-safe (`SELECT ... FOR UPDATE`) join by 8-char code. Checks track match, max team size, and roster lock. Emails existing teammates. |
| `POST` | `/api/v1/user/team/leave` | Alias: `/api/v1/teams/leave`; CSRF | Allowed while payment is unsubmitted. Regular member detaches and teammates are emailed. If the leader leaves, all members are detached (`team_id = NULL`), the unpaid team is deleted, and all teammates are emailed. |
| `POST` | `/api/v1/teams/members/:memberId/remove` | CSRF | Leader-only removal of a teammate while unpaid/unlocked (if `:memberId` is self, delegates to `handleLeaveTeam`). Emails removed member and remaining team. |
| `POST` | `/api/v1/user/uploads/sign` | CSRF *(30 req / 15 min)* | Signs direct Cloudinary uploads for `profile_image` (2 MB), `payment_proof` (3 MB, leader only), or `ppt_submission` (15 MB raw, requires `APPROVED` payment & open submission window). Tracks `PENDING` row in `media_assets`. |
| `GET` | `/api/v1/user/payment/qr` | Leader only | Dynamically calculates `feePerPerson * memberCount` and generates an NPCI UPI deep-link (`upiUri`) + inline SVG QR (`qrUrl`). |
| `GET` | `/api/v1/payments/checkout-info` | Any team member | Same checkout info as `/user/payment/qr`, but allows non-leader members to view team payment status without exposing the leader QR. |
| `POST` | `/api/v1/user/payment` | Alias: `/api/v1/payments/submit`; Leader + CSRF *(15 req / 15 min)* | Supports `Idempotency-Key` header. Verifies live member count, locks roster (`is_roster_locked = 1`), enforces unique active UTR (`uq_teams_active_utr`), saves Cloudinary proof URL, and sets `payment_status = 'PENDING_VERIFICATION'`. |
| `GET` | `/api/v1/user/ppt` | Alias: `/api/v1/submissions/ppt` | Returns the team's current PPT submission metadata or `null`. |
| `POST` | `/api/v1/user/ppt` | Alias: `/api/v1/submissions/ppt`; CSRF | Upserts team PPT submission (`.pdf`/`.ppt`/`.pptx`, `<= 15 MB`, `1–6` declared pages). Requires `payment_status = 'APPROVED'` and open PPT window/deadline. Transitions `stage_status` to `FIRST_ROUND` and emails confirmation (`201 Created`). |

---

## 6. Judge Portal (`judgePortal`)

Strictly isolated to `requireAuth` + `requireRole('JUDGE')`. Never exposes participant emails, phone numbers, payment details, or CMS data.

| Method | Endpoint | Aliases / Query | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/judge/references` | — | Lists visible judging rubrics/reference documents uploaded by Super Admin. |
| `GET` | `/api/v1/judge/submissions` | Alias: `/api/v1/judge/ppts`; `?page=1&limit=25&q=<search>&scored=all\|mine\|unscored` | Paginated list of PPT submissions (max `limit=100`, designed for 820+ PPTs) with the authenticated judge's own score and remarks. |
| `PUT` | `/api/v1/judge/submissions/:submissionId/score` | Aliases: `POST` / `PUT /api/v1/judge/ppts/:submissionId/score`; CSRF | Upserts an open-ended positive numeric score (`> 0`, rounded to 2 decimals, no upper cap) + optional remarks (`<= 2000` chars), or clears the score when `score: null`. |

---

## 7. Admin CMS & Operations (`adminCms`)

All routes require `requireAuth` + `requireSection('<section_key>')` (which automatically allows `SUPER_ADMIN` and checks `admin_permissions` for `ADMIN`). All mutating routes require `requireCsrf` and write an entry to `audit_logs`.

### 7.1 Admin Media Upload Signing

| Method | Endpoint | Permission Check | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/admin/uploads/sign` | Dynamic by `purpose` | Signs Cloudinary uploads and logs `PENDING` rows in `media_assets`. Purpose → Section mapping: `organiser_photo` → `organisers`, `gallery_photo` / `gallery_thumbnail` → `gallery`, `theme_photo` → `themes`, `timeline_image` → `timeline`, `sponsor_logo` → `sponsors`, `campus_map` → `how_to_reach`, `site_document` / `brochure_pdf` / `sop_pdf` → `site_settings`, `notice_attachment` → `notices`. |

### 7.2 Singleton CMS Sections

| Method | Endpoint | `section_key` | Description |
| :--- | :--- | :--- | :--- |
| `GET` / `PUT` | `/api/v1/admin/site-settings` | `site_settings` | Read or update global hackathon settings (name, tagline, dates, venue, brochure/SOP PDFs, WhatsApp channel, `registration_open`, `ppt_submission_open`, deadlines, team size limits, socials, college handles, developers). |
| `GET` / `PUT` | `/api/v1/admin/how-to-reach` | `how_to_reach` | Read or update venue address, map embed/image, rail/road/air directions. |
| `GET` / `PUT` | `/api/v1/admin/terms` | `terms` | Read or update Terms & Conditions document and version. |

### 7.3 Collection CMS Sections (Standard CRUD + Reorder)

Each collection exposes `GET` (list), `POST` (create), `PUT /:id` (update), and `DELETE /:id` (remove). Collections marked with **Reorder** also expose `PATCH <basePath>/reorder`.

| Base Path | `section_key` | Reorder (`PATCH .../reorder`) | Extra Endpoints |
| :--- | :--- | :--- | :--- |
| `/api/v1/admin/organisers` | `organisers` | Yes | — |
| `/api/v1/admin/notices` | `notices` | No | — |
| `/api/v1/admin/themes` | `themes` | Yes | — |
| `/api/v1/admin/prizes` | `prizes` | No | `PATCH /api/v1/admin/prizes/mode` (switches `SINGLE_SUMMARY` vs `SPLIT_RANKED` and summary headline/subtext) |
| `/api/v1/admin/timeline` | `timeline` | Yes | — |
| `/api/v1/admin/gallery` | `gallery` | Yes | Supports both `PHOTO` (Cloudinary) and `VIDEO` (YouTube URL + thumbnail) |
| `/api/v1/admin/sponsors` | `sponsors` | Yes | `PATCH /api/v1/admin/sponsors/:id` (alias for `PUT`) |
| `/api/v1/admin/faq-categories` | `faqs` | Yes | — |
| `/api/v1/admin/faqs` | `faqs` | Yes | — |

### 7.4 Contact Inquiries & Registrations

| Method | Endpoint | `section_key` | Query / Notes | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/inquiries` | `inquiries` | `?page=1&limit=20&status=NEW\|READ\|RESOLVED` | Paginated list of contact form inquiries (`OPEN` maps to `NEW`). |
| `PATCH` | `/api/v1/admin/inquiries/:id` | `inquiries` | CSRF | Updates inquiry `status` and `internalNote`, recording `handled_by`. |
| `GET` | `/api/v1/admin/registrations` | `registrations` | `?page=1&limit=20&q=<search>&paymentStatus=...&track=HARDWARE\|SOFTWARE&sort=...` | Paginated list of registered teams with payment and roster summary. |
| `GET` | `/api/v1/admin/registrations/export` | `registrations` | Same filters as list | Streams a CSV export of registrations with spreadsheet formula-injection sanitization (`sanitizeCsvCell`). |
| `GET` | `/api/v1/admin/registrations/:teamId` | `registrations` | — | Full team dossier: members, payment screenshot, UTR, payer name, expected amount, and PPT metadata. |
| `PATCH` | `/api/v1/admin/registrations/:teamId/verify` | `registrations` | CSRF | Approves (`APPROVED` → advances stage to `REGISTERED`) or rejects (`REJECTED` with `rejectionReason` → unlocks roster for resubmission) a team's payment and emails the team. |
| `POST` | `/api/v1/admin/registrations/:teamId/resend-email` | `registrations` | CSRF | Resends the current payment approval/rejection email to the team. |

---

## 8. Super Admin Exclusive (`superAdmin`)

All routes require `requireAuth` + `requireRole('SUPER_ADMIN')` (plus `requireCsrf` on all mutating routes).

### 8.1 Upload Signing & Staff Management

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/v1/superadmin/uploads/sign` | Signs Cloudinary uploads for `payment_qr` (1 MB lossless PNG) and `judge_reference` (10 MB PDF/PNG/WebP). |
| `GET` | `/api/v1/superadmin/staff` | Lists all `SUPER_ADMIN`, `ADMIN`, and `JUDGE` accounts along with each Admin's granted `section_key` array. |
| `POST` | `/api/v1/superadmin/staff` | Creates a new `ADMIN`, `SUPER_ADMIN`, or `JUDGE` account (`must_change_password = 1`) and optionally assigns initial `admin_permissions` (`201 Created`). |
| `PUT` | `/api/v1/superadmin/staff/:id/permissions` | Replaces an `ADMIN` account's modular section permissions (validated against `site_sections`). |
| `PATCH` | `/api/v1/superadmin/staff/:id/status` | Activates or suspends a staff account (blocks suspending the last active `SUPER_ADMIN`). |
| `POST` | `/api/v1/superadmin/staff/:id/reset-password` | Sets a temporary password (`must_change_password = 1`) and revokes active sessions. |
| `POST` | `/api/v1/superadmin/staff/:id/reset-2fa` | Resets `totp_secret_enc` / `totp_enabled = 0` and revokes active sessions so staff can re-enroll their authenticator app. |
| `DELETE` | `/api/v1/superadmin/staff/:id` | Permanently deletes a staff account (blocks deleting self or the last active `SUPER_ADMIN`). |

### 8.2 Payment Settings & Legacy Static QR Codes

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` / `PUT` | `/api/v1/superadmin/payment-settings` | Reads or updates `is_payment_required`, Hardware/Software per-person fees, dynamic `upi_id` & `payee_name`, confirmation ETA, instructions, and refund policy note. |
| `GET` | `/api/v1/superadmin/payment-qrs` | Lists stored static Track × Team Size payment QR records. |
| `POST` | `/api/v1/superadmin/payment-qrs` | Creates a new static payment QR entry (`201 Created`). |
| `PUT` | `/api/v1/superadmin/payment-qrs/:id` | Updates a static payment QR entry. |
| `DELETE` | `/api/v1/superadmin/payment-qrs/:id` | Deletes a static payment QR entry. |

### 8.3 User Profiles

| Method | Endpoint | Query | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/superadmin/users` | `?page=1&limit=20&q=<search>` | Paginated directory of all `USER` participant accounts with team and payment summary. |
| `GET` | `/api/v1/superadmin/users/:id` | — | Detailed profile, socials, onboarding flags, team roster, and payment details for one participant. |

### 8.4 Judge References, Aggregated Scores & Round Control

| Method | Endpoint | Query | Description |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/api/v1/superadmin/judge-references` | — | Lists or creates reference documents/rubrics visible to Judges. |
| `PUT` / `DELETE` | `/api/v1/superadmin/judge-references/:id` | — | Updates or removes a judge reference document. |
| `GET` | `/api/v1/superadmin/ppt-scores` | `?format=json\|csv` | Returns aggregated PPT scores across all judges (count, average, min, max, per-judge breakdown) as JSON or sanitized CSV. |
| `PATCH` | `/api/v1/superadmin/teams/:teamId/stage` | — | Manually updates a single team's `stage_status` (`ONBOARDING`, `REGISTERED`, `FIRST_ROUND`, `SECOND_ROUND_SELECTED`, `SECOND_ROUND_NOT_SELECTED`). |
| `POST` | `/api/v1/superadmin/rounds/advance` | — | Bulk-advances selected teams to `SECOND_ROUND_SELECTED` (and optionally marks remaining first-round teams as `SECOND_ROUND_NOT_SELECTED`). |

### 8.5 Platform Sections, Audit Logs & Maintenance Mode

| Method | Endpoint | Query | Description |
| :--- | :--- | :--- | :--- |
| `GET` / `PUT` | `/api/v1/superadmin/sections` | — | Lists or batch-updates landing section visibility (`is_visible`) and ordering (`sort_order`) in `site_sections`. |
| `GET` | `/api/v1/superadmin/audit-logs` | `?page=1&limit=30&actorEmail=&action=&sectionKey=&from=&to=` | Paginated immutable audit log explorer with before/after JSON snapshots. |
| `GET` / `PUT` | `/api/v1/superadmin/maintenance` | — | Reads or updates global Maintenance Mode (`isEnabled`, `title`, `messageMd`, `expectedEndAt`, `showLandingBanner`, `allowPublicSubpages`, `contactNote`), immediately invalidating the in-memory maintenance cache. |
