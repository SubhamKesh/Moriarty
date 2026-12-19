# MORIARTY 2027 — Modular Feature & Endpoint Extension Protocol

This specification defines the engineering protocol for adding any new modular Admin-controlled section, Super Admin control panel, or API endpoint to the MORIARTY 2027 platform. It is designed around the repository's zero-framework Vanilla Node.js + MySQL 8 + React architecture while enforcing production-grade security, auditability, and merge-safety standards.

---

## 1. Architectural Invariants (Non-Negotiable Rules)

Every new module or endpoint MUST preserve these platform invariants:

1. **Zero-Framework Backend:** Use only Node.js 20+ built-ins (`node:http`, `node:crypto`, native `fetch`) plus the approved dependencies (`mysql2`, `nodemailer`, `dotenv`). Never introduce Express, Fastify, or ORMs.
2. **Database as the Permission Source of Truth:** Modular Admin capabilities are governed by rows in `site_sections` joined with `admin_permissions` (`FOREIGN KEY (section_key) REFERENCES site_sections(section_key) ON DELETE CASCADE`). Hardcoding section lists only in application memory is forbidden.
3. **Fail-Closed Authorization:** Every non-public route must explicitly declare its middleware chain (`requireAuth` → `requireCsrf` on writes → `requireSection()` or `requireRole()`). Unprotected routes are treated as security defects.
4. **Atomic State + Audit Writes:** Any Admin or Super Admin mutation must execute inside `withTransaction()` and write its `audit_logs` record on the **same `conn` transaction handle** so state changes and audit trails never diverge.
5. **Strict File Ownership & Low Merge Footprint:** New domains should live in dedicated files and touch shared hubs (`backend/src/modules/index.js`, `frontend/src/lib/constants.js`, `panelMap.js` / `SuperAdminShell.jsx`) via single-line registrations.

---

## 2. Module Classification & Naming Contract

Before writing code, classify the feature into one of three tiers:

| Tier | Who Controls It | URL Namespace | Auth Guard | Requires `site_sections` Row? |
| :--- | :--- | :--- | :--- | :--- |
| **Tier A: Modular Admin Section** | `SUPER_ADMIN` (always) + `ADMIN` (only when tickbox granted) | `/api/v1/admin/<resource>` (+ optional `/api/v1/public/<resource>`) | `requireAuth`, `requireSection('<section_key>')` | **Yes** (unlocks tickbox in `admin_permissions` and visibility toggle) |
| **Tier B: Super Admin Exclusive** | `SUPER_ADMIN` only | `/api/v1/superadmin/<resource>` | `requireAuth`, `requireRole('SUPER_ADMIN')` | No (unless it also controls a landing page section) |
| **Tier C: Participant / Judge Domain** | `USER` or `JUDGE` only | `/api/v1/user/<resource>` or `/api/v1/judge/<resource>` | `requireAuth`, `requireRole('USER' \| 'JUDGE')` | No |

### Canonical Naming Rules

| Artifact | Convention | Constraint | Example |
| :--- | :--- | :--- | :--- |
| `section_key` | `lower_snake_case` | `<= 40` chars (`VARCHAR(40)` PK in `site_sections`) | `mentors`, `workshops`, `certificates` |
| SQL Table | `lower_snake_case` plural | `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci` | `mentors`, `workshop_sessions` |
| Migration File | `NNN_<descriptive_name>.sql` | Strictly sequential 3-digit prefix | `010_mentors.sql` |
| REST Resource Path | `kebab-case` plural | Versioned under `/api/v1/` | `/api/v1/admin/mentors` |
| Frontend Panel Component | `PascalCasePanel.jsx` | Default export React component | `MentorsPanel.jsx` |
| Audit Action Name | `UPPER_SNAKE_CASE` | `<= 40` chars (`VARCHAR(40)` in `audit_logs`) | `CREATE_MENTOR`, `REORDER_MENTORS` |

---

## 3. Database Schema & Migration Protocol

### 3.1 Idempotent Forward-Only Migrations

All schema changes must be delivered as a new numbered file in `backend/migrations/` (never edit an already-applied migration). Use `CREATE TABLE IF NOT EXISTS` and `INSERT IGNORE` so migrations remain safe across environments.

### 3.2 Standard Table Blueprints

**Collection Table Blueprint (e.g., Mentors, Workshops, Tracks):**

```sql
CREATE TABLE IF NOT EXISTS <resources> (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  -- Domain columns here --
  image_url VARCHAR(512) NULL,
  image_asset_id CHAR(36) NULL,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT UNSIGNED NOT NULL DEFAULT 0,
  created_by BIGINT UNSIGNED NULL,
  updated_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_<resources>_visible_sort (is_visible, sort_order, id),
  CONSTRAINT fk_<resources>_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_<resources>_updated_by FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**Singleton Table Blueprint (e.g., Global Feature Configuration):**

```sql
CREATE TABLE IF NOT EXISTS <feature>_settings (
  id TINYINT UNSIGNED PRIMARY KEY CHECK (id = 1),
  -- Domain columns here --
  version INT UNSIGNED NOT NULL DEFAULT 1,
  updated_by BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_<feature>_updated_by FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**Registering a Modular Admin Section (Required for Tier A):**

```sql
INSERT IGNORE INTO site_sections (section_key, display_name, is_visible, sort_order)
VALUES ('<section_key>', '<Human Label>', 1, <next_sort_order>);
```

### 3.3 Query & Concurrency Rules

- **Parameterized Queries Only:** Never interpolate user input into SQL strings. Exception: validated positive integers for `LIMIT ${safeLimit} OFFSET ${safeOffset}` (due to MySQL 8 prepared-statement `LIMIT` quirks — always clamp via `Math.max(1, Math.floor(...))`).
- **Row-Level Locking:** Use `SELECT ... FOR UPDATE` inside `withTransaction()` whenever enforcing quotas, unique states, or preventing race conditions (e.g., team joins, payment verification, seat claims).
- **No `NULLIF(?, '')`:** Convert empty strings to `null` in JavaScript before binding parameters to avoid collation-mix errors.

---

## 4. Middleware, Security & Media Protocol

### 4.1 Mandatory Middleware Ordering

Always register route handlers in this exact sequence:

```js
// Read endpoint
router.get('/api/v1/admin/<resource>', requireAuth, requireSection('<section_key>'), handleList);

// Mutating endpoint
router.post('/api/v1/admin/<resource>', requireAuth, requireCsrf, requireSection('<section_key>'), handleCreate);
```

For public write endpoints (e.g., forms or lookups), always attach `rateLimit({ key, windowMs, max })` as the first middleware.

### 4.2 Input Validation & Sanitization

- Parse bodies exclusively with `await readJsonBody(req)` (enforces the 64 KB cap and valid JSON object shape).
- Validate IDs with `parsePositiveInt(req.params.id)` and pagination with `parsePagination(req.query)`.
- Validate external URLs with `assertOptionalHttpUrl()` and Cloudinary URLs with `assertOptionalCloudinaryUrl()`.
- Any CSV export **must** wrap every cell in `sanitizeCsvCell()` to block Excel/Sheets formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`).

### 4.3 Cloudinary Signed Upload Protocol (When a Module Needs Media)

Never accept binary uploads through the Node.js server. Instead:

1. Add an entry to `UPLOAD_RULES` in `backend/src/core/cloudinarySign.js` defining `folder`, `allowedMimes`, `maxBytes`, `getResourceType`, and `getTransformParams` (WebP + `q_auto` for photos; `raw` for PDFs/PPTs; lossless `png` for QR codes).
2. Map the new upload purpose to its `section_key` in `ADMIN_UPLOAD_PURPOSE_TO_SECTION` (`backend/src/modules/adminCms/adminCms.helpers.js`), or allow it inside `handleSuperAdminUploadSign()` for Tier B modules.
3. When saving the record in your handler, update `media_assets` from `PENDING` to `ATTACHED` inside the same transaction so `scripts/cleanup-media.js` does not garbage-collect active files.

### 4.4 Maintenance Mode Policy

By default, all new endpoints are **automatically blocked** (`503 MAINTENANCE_MODE`) for non-Super-Admin users when Maintenance Mode is ON. Only add a route to `PUBLIC_SUBPAGE_ROUTES` in `backend/src/core/maintenanceMiddleware.js` if it is a strictly read-only public CMS page that should remain viewable when `allowPublicSubpages` is enabled.

---

## 5. Immutable Audit Trail Protocol

Every `POST`, `PUT`, `PATCH`, and `DELETE` handler in `adminCms` or `superAdmin` must call `logAdminAudit(conn, req, { ... })` inside `withTransaction()`:

```js
await logAdminAudit(conn, req, {
  sectionKey: '<section_key>',
  action: 'UPDATE_<ENTITY>',
  entityId: String(id),
  beforeSnapshot: { /* previous key fields */ },
  afterSnapshot: { /* new key fields */ },
});
```

**Redaction Rule:** Never store plaintext passwords, `password_hash`, `totp_secret_enc`, raw session tokens, or API secrets inside `beforeSnapshot` or `afterSnapshot`.

---

## 6. REST API Contract & Error Taxonomy

### 6.1 Standard CRUD Surface

For standard Admin collections, reuse `registerCrud(router, basePath, sectionKey, handlers)` in `adminCms/index.js`:

| Operation | HTTP Method & Path | Success Status | Response `data` Shape |
| :--- | :--- | :--- | :--- |
| List | `GET /api/v1/admin/<resource>` | `200` | Array of mapped items (+ `meta: { page, limit, total, totalPages }` if paginated) |
| Create | `POST /api/v1/admin/<resource>` | `201` | Newly created item (camelCase keys) |
| Update | `PUT /api/v1/admin/<resource>/:id` | `200` | Updated item |
| Delete | `DELETE /api/v1/admin/<resource>/:id` | `200` | `{ deleted: true, id }` |
| Reorder | `PATCH /api/v1/admin/<resource>/reorder` | `200` | `{ reordered: count }` (body: `{ items: [{ id, sortOrder }] }`) |

### 6.2 Canonical Error Codes

Throw `new AppError(code, message, status, details)` — `router.js` serializes it automatically:

| HTTP Status | Canonical `code` | When to Use |
| :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR`, `INVALID_MEDIA_URL` | Missing/malformed fields, bad enum, invalid Cloudinary URL. |
| `401` | `UNAUTHORIZED` | Missing or expired session cookie. |
| `403` | `CSRF_INVALID`, `FORBIDDEN`, `SECTION_FORBIDDEN` | Bad CSRF token, wrong role, or Admin lacks the `section_key` tickbox. |
| `404` | `NOT_FOUND` | Target record ID does not exist. |
| `409` | `CONFLICT`, `DUPLICATE_*` | Unique constraint violation, optimistic lock mismatch, or locked state. |
| `413` | `PAYLOAD_TOO_LARGE` | JSON body > 64 KB. |
| `429` | `RATE_LIMITED` | Rate limiter bucket exceeded. |
| `503` | `MAINTENANCE_MODE`, `DB_UNAVAILABLE` | Global maintenance active or MySQL unreachable. |

---

## 7. Frontend Dynamic Registration Contract

To keep `AdminShell.jsx` and `SuperAdminShell.jsx` completely data-driven:

1. **Section Metadata (`frontend/src/lib/constants.js`):**
   - Tier A (Modular Admin): Add `{ key: "<section_key>", label: "<Full Label>", short: "<Short Label>" }` to `MODULAR_ADMIN_SECTIONS`.
   - Tier B (Super Admin Exclusive): Add `{ key: "<panel_key>", label: "<Full Label>", short: "<Short Label>" }` to `SUPER_ADMIN_SECTIONS`.
2. **Panel Component & Map:**
   - Tier A: Create `frontend/src/modules/adminDashboard/panels/<Name>Panel.jsx` and register `<section_key>: <Name>Panel` in `frontend/src/modules/adminDashboard/panels/panelMap.js`. Both `AdminShell` (when tickbox granted) and `SuperAdminShell` (always) will render it automatically.
   - Tier B: Create `frontend/src/modules/superAdminDashboard/panels/<Name>Panel.jsx` and register `<panel_key>: <Name>Panel` in `SUPER_PANEL_MAP` inside `SuperAdminShell.jsx`.
3. **API Calls:** Always use `api.get` / `api.post` / `api.put` / `api.patch` / `api.delete` from `@/lib/apiClient` (handles `credentials: "include"`, automatic `X-CSRF-Token`, `401` redirect, and `503` maintenance interception). Never call raw `fetch()` directly in panels.
4. **Public Visibility Gating:** If the module renders on the landing page, gate it using `BootstrapContext` (`sections` visibility map from `/api/v1/public/bootstrap`) so Super Admins can toggle the section on/off live without a redeploy.

---

## 8. Definition of Done (Production Readiness Checklist)

Before merging any new modular feature or endpoint:

- [ ] New numbered migration `backend/migrations/NNN_*.sql` runs cleanly with `npm run migrate` on both a fresh DB and an existing DB.
- [ ] Tier A modules insert their `section_key` into `site_sections` and appear in Super Admin → Staff & Role Management tickboxes.
- [ ] All mutating routes enforce `requireCsrf`, `requireAuth`, and the exact `requireSection()` or `requireRole()` guard.
- [ ] Negative RBAC verified: `USER`, `JUDGE`, and an `ADMIN` *without* the tickbox all receive `403`.
- [ ] Every mutation writes an accurate `audit_logs` entry inside `withTransaction()`.
- [ ] Any new Cloudinary upload purpose is registered in `cloudinarySign.js`, mapped to its section, and transitions `media_assets.status` from `PENDING` to `ATTACHED`.
- [ ] Frontend builds cleanly (`cd frontend && npm run lint && npm run build`) with zero console errors.
- [ ] `API_ENDPOINTS_REFERENCE.md` is updated with the new routes.
