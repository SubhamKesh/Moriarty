import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { buildServer } from '../src/server.js';
import { closePool, query } from '../src/core/db.js';
import { CSRF_COOKIE_NAME, SESSION_COOKIE_NAME } from '../src/core/http.js';
import { hashSessionToken } from '../src/core/middleware.js';
import { hashPassword } from '../src/modules/auth/password.js';

let server;
let baseUrl;

// Track temporary records for guaranteed cleanup
const createdUserIds = [];
const createdTeamIds = [];
const createdSessionIds = [];

/**
 * Creates a real DB session row so tests exercise requireAuth, requireCsrf,
 * requireRole, and requireSection without needing an interactive TOTP app.
 */
async function createAuthHeaders(userId) {
  const rawSid = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawSid);
  const csrfToken = crypto.randomBytes(32).toString('hex');

  const result = await query(
    `INSERT INTO sessions (user_id, token_hash, csrf_token, ip_address, user_agent, expires_at)
     VALUES (?, ?, ?, '127.0.0.1', 'phase4-test', DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 HOUR))`,
    [userId, tokenHash, csrfToken]
  );
  createdSessionIds.push(result.insertId);

  return {
    Cookie: `${SESSION_COOKIE_NAME}=${rawSid}; ${CSRF_COOKIE_NAME}=${csrfToken}`,
    'X-CSRF-Token': csrfToken,
  };
}

async function createTempUser({ role, emailPrefix }) {
  const email = `${emailPrefix}.${crypto.randomBytes(4).toString('hex')}@test.local`;
  const passwordHash = await hashPassword('TestPass123!');
  const result = await query(
    `INSERT INTO users (email, password_hash, role, full_name, email_verified_at, is_active)
     VALUES (?, ?, ?, ?, UTC_TIMESTAMP(), 1)`,
    [email, passwordHash, role, `Test ${role}`]
  );
  createdUserIds.push(result.insertId);
  return { id: result.insertId, email };
}

async function api(path, { method = 'GET', headers = {}, body } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, headers: res.headers, data };
}

before(async () => {
  server = buildServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  // Clean up in FK-safe order
  for (const teamId of createdTeamIds) {
    await query(`UPDATE users SET team_id = NULL WHERE team_id = ?`, [teamId]).catch(() => {});
    await query(`DELETE FROM teams WHERE id = ?`, [teamId]).catch(() => {});
  }
  for (const sessionId of createdSessionIds) {
    await query(`DELETE FROM sessions WHERE id = ?`, [sessionId]).catch(() => {});
  }
  for (const userId of createdUserIds) {
    await query(`DELETE FROM admin_permissions WHERE admin_id = ?`, [userId]).catch(() => {});
    await query(`DELETE FROM users WHERE id = ?`, [userId]).catch(() => {});
  }

  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await closePool();
});

describe("Phase 4 — Subham's Edge-Case Testing", () => {
  it('1. ADMIN with only `notices` gets 200 on /admin/notices and 403 on /admin/sponsors & /superadmin/*', async () => {
    const admin = await createTempUser({ role: 'ADMIN', emailPrefix: 'notices-only' });
    await query(
      `INSERT INTO admin_permissions (admin_id, section_key) VALUES (?, 'notices')`,
      [admin.id]
    );
    const headers = await createAuthHeaders(admin.id);

    const allowed = await api('/api/v1/admin/notices', { headers });
    assert.equal(allowed.status, 200);
    assert.equal(allowed.data.ok, true);

    const blockedCms = await api('/api/v1/admin/sponsors', { headers });
    assert.equal(blockedCms.status, 403);
    assert.equal(blockedCms.data.ok, false);

    const blockedSuperAdmin = await api('/api/v1/superadmin/staff', { headers });
    assert.equal(blockedSuperAdmin.status, 403);
    assert.equal(blockedSuperAdmin.data.ok, false);
  });

  it('2. Uploading .jpg or >1MB file to purpose="payment_qr" is rejected', async () => {
    const sa = await createTempUser({ role: 'SUPER_ADMIN', emailPrefix: 'sa-qr' });
    const headers = await createAuthHeaders(sa.id);

    // .jpg rejected (must be lossless image/png)
    const jpgRes = await api('/api/v1/superadmin/uploads/sign', {
      method: 'POST',
      headers,
      body: { purpose: 'payment_qr', mimeType: 'image/jpeg', fileSizeBytes: 50_000 },
    });
    assert.equal(jpgRes.status, 400);
    assert.equal(jpgRes.data.ok, false);

    // > 1 MB PNG rejected
    const hugePngRes = await api('/api/v1/superadmin/uploads/sign', {
      method: 'POST',
      headers,
      body: { purpose: 'payment_qr', mimeType: 'image/png', fileSizeBytes: 2 * 1024 * 1024 },
    });
    assert.equal(hugePngRes.status, 400);
    assert.equal(hugePngRes.data.ok, false);
  });

  it('3. SUPER_ADMIN cannot delete, suspend, or HTTP-reset 2FA on self (or HTTP-reset another SUPER_ADMIN)', async () => {
    const sa1 = await createTempUser({ role: 'SUPER_ADMIN', emailPrefix: 'sa-self' });
    const sa2 = await createTempUser({ role: 'SUPER_ADMIN', emailPrefix: 'sa-other' });
    const headers = await createAuthHeaders(sa1.id);

    const selfDelete = await api(`/api/v1/superadmin/staff/${sa1.id}`, {
      method: 'DELETE',
      headers,
    });
    assert.equal(selfDelete.status, 409);
    assert.equal(selfDelete.data.error.code, 'SELF_LOCKOUT');

    const selfSuspend = await api(`/api/v1/superadmin/staff/${sa1.id}/status`, {
      method: 'PATCH',
      headers,
      body: { isActive: false },
    });
    assert.equal(selfSuspend.status, 409);
    assert.equal(selfSuspend.data.error.code, 'SELF_LOCKOUT');

    const selfReset2fa = await api(`/api/v1/superadmin/staff/${sa1.id}/reset-2fa`, {
      method: 'POST',
      headers,
    });
    assert.equal(selfReset2fa.status, 409);
    assert.equal(selfReset2fa.data.error.code, 'SELF_LOCKOUT');

    const otherSuperAdmin2fa = await api(`/api/v1/superadmin/staff/${sa2.id}/reset-2fa`, {
      method: 'POST',
      headers,
    });
    assert.equal(otherSuperAdmin2fa.status, 403);
    assert.equal(otherSuperAdmin2fa.data.error.code, 'CLI_REQUIRED');
  });

  it('4. GET /api/v1/public/bootstrap exposes zero phone numbers and groups sponsors into all 4 tiers', async () => {
    const res = await api('/api/v1/public/bootstrap');
    assert.equal(res.status, 200);
    assert.equal(res.data.ok, true);

    const { siteSettings, organisers, sponsors } = res.data.data;

    assert.ok(siteSettings, 'siteSettings should be present');
    assert.equal('phone' in siteSettings, false);
    assert.equal('contactPhone' in siteSettings, false);

    assert.ok(Array.isArray(organisers));
    for (const org of organisers) {
      assert.equal('phone' in org, false, 'Organiser must not expose phone');
    }

    assert.ok(Array.isArray(sponsors.GOLD));
    assert.ok(Array.isArray(sponsors.SILVER));
    assert.ok(Array.isArray(sponsors.BRONZE));
    assert.ok(Array.isArray(sponsors.COMMUNITY_PARTNER));
  });

  it('5. CSV export sanitizes formula-injection team names starting with =cmd|', async () => {
    const sa = await createTempUser({ role: 'SUPER_ADMIN', emailPrefix: 'sa-csv' });
    const leader = await createTempUser({ role: 'USER', emailPrefix: 'csv-leader' });
    const headers = await createAuthHeaders(sa.id);

    const teamCode = `T${crypto.randomBytes(4).toString('hex').slice(0, 7).toUpperCase()}`;
    const maliciousName = `=cmd|' /C calc'!A0`;

    const teamRes = await query(
      `INSERT INTO teams (team_code, team_name, track, leader_user_id) VALUES (?, ?, 'SOFTWARE', ?)`,
      [teamCode, maliciousName, leader.id]
    );
    createdTeamIds.push(teamRes.insertId);
    await query(`UPDATE users SET team_id = ?, is_leader = 1 WHERE id = ?`, [teamRes.insertId, leader.id]);

    const exportRes = await api('/api/v1/admin/registrations/export', { headers });
    assert.equal(exportRes.status, 200);
    assert.match(exportRes.headers.get('content-type') || '', /text\/csv/i);

    const csvText = exportRes.data;
    assert.ok(
      csvText.includes(`"'=cmd|' /C calc'!A0"`),
      'Malicious formula must be prefixed with a single quote inside CSV'
    );
    assert.equal(
      csvText.includes(`,"=cmd|`),
      false,
      'Unescaped formula must not appear in CSV'
    );
  });
});