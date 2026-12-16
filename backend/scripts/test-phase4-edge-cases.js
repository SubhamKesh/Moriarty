import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { closePool, query } from '../src/core/db.js';
import { generateTotpCode } from '../src/core/totpService.js';
import { hashPassword } from '../src/modules/auth/password.js';

const BASE_URL = (process.env.TEST_BASE_URL || `http://127.0.0.1:${process.env.PORT || 4000}`).replace(/\/+$/, '');
const TEST_DOMAIN = '@phase4test.local';
const TEST_PASSWORD = 'Phase4TestPassword123!';
const RUN_TAG = crypto.randomBytes(3).toString('hex').toUpperCase();

function getCloudinaryBase() {
  const raw = (process.env.CLOUDINARY_PUBLIC_BASE_URL || '').trim();
  if (!raw) {
    throw new Error(
      'CLOUDINARY_PUBLIC_BASE_URL is empty in backend/.env. Set it (e.g. CLOUDINARY_PUBLIC_BASE_URL=https://res.cloudinary.com/demo/) and restart the server before running Phase 4 tests.'
    );
  }
  return raw.endsWith('/') ? raw : `${raw}/`;
}

/**
 * Minimal cookie-jar HTTP client using Node 20+ native fetch (zero external deps).
 */
function createClient() {
  const cookies = new Map();

  function ingestCookies(res) {
    const setCookies =
      typeof res.headers.getSetCookie === 'function'
        ? res.headers.getSetCookie()
        : (res.headers.get('set-cookie') ? [res.headers.get('set-cookie')] : []);

    for (const raw of setCookies) {
      const pair = raw.split(';')[0];
      const eq = pair.indexOf('=');
      if (eq > 0) {
        const name = pair.slice(0, eq).trim();
        const val = pair.slice(eq + 1).trim();
        if (val) cookies.set(name, val);
        else cookies.delete(name);
      }
    }
  }

  async function request(method, path, body = undefined, extraHeaders = {}) {
    const headers = { ...extraHeaders };
    if (cookies.size > 0) {
      headers.cookie = [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
    }
    const csrf = cookies.get('moriarty_csrf') || cookies.get('csrf_token');
    if (csrf && !['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase())) {
      headers['x-csrf-token'] = csrf;
    }
    if (body !== undefined) {
      headers['content-type'] = 'application/json';
    }

    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    ingestCookies(res);
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
    return { status: res.status, json };
  }

  return { request, cookies };
}

async function seedTestUser({ email, role = 'USER', fullName = 'Phase4 User', track = 'SOFTWARE' }) {
  const passwordHash = await hashPassword(TEST_PASSWORD);
  const res = await query(
    `INSERT INTO users (
       email, password_hash, role, full_name, college_name, selected_track,
       email_verified_at, is_active, must_change_password, totp_enabled, onboarding_step
     ) VALUES (?, ?, ?, ?, 'Phase4 Test College', ?, UTC_TIMESTAMP(), 1, 0, 0, 'PROFILE_AND_TEAM')`,
    [email, passwordHash, role, fullName, role === 'USER' ? track : null]
  );
  return res.insertId;
}

async function loginClient(email) {
  const client = createClient();
  const res = await client.request('POST', '/api/v1/auth/login', {
    email,
    password: TEST_PASSWORD,
  });
  return { client, res };
}

async function cleanupTestData(tempQrIds, originalSiteSettings) {
  // Restore site_settings PPT window if modified for Test 4
  if (originalSiteSettings) {
    await query(
      'UPDATE site_settings SET ppt_submission_open = ?, ppt_submission_deadline = ? WHERE id = 1',
      [originalSiteSettings.ppt_submission_open, originalSiteSettings.ppt_submission_deadline]
    );
  }

  // Find all Phase 4 test user IDs and their team IDs
  const userRows = await query('SELECT id, team_id FROM users WHERE email LIKE ?', [`%${TEST_DOMAIN}`]);
  const userIds = userRows.map((u) => u.id);
  const teamIds = [...new Set(userRows.map((u) => u.team_id).filter(Boolean))];

  if (teamIds.length > 0) {
    const ph = teamIds.map(() => '?').join(',');
    const subRows = await query(`SELECT id FROM ppt_submissions WHERE team_id IN (${ph})`, teamIds);
    const subIds = subRows.map((s) => s.id);
    if (subIds.length > 0) {
      const sph = subIds.map(() => '?').join(',');
      await query(`DELETE FROM judge_scores WHERE submission_id IN (${sph})`, subIds);
    }
    await query(`DELETE FROM ppt_submissions WHERE team_id IN (${ph})`, teamIds);
    await query(`UPDATE users SET team_id = NULL, is_leader = 0 WHERE team_id IN (${ph})`, teamIds);
    await query(`DELETE FROM teams WHERE id IN (${ph})`, teamIds);
  }

  if (userIds.length > 0) {
    const uph = userIds.map(() => '?').join(',');
    await query(`DELETE FROM judge_scores WHERE judge_user_id IN (${uph})`, userIds);
    await query(`DELETE FROM sessions WHERE user_id IN (${uph})`, userIds);
    await query(`DELETE FROM admin_mfa_challenges WHERE user_id IN (${uph})`, userIds);
    await query(`DELETE FROM email_otps WHERE user_id IN (${uph})`, userIds);
    await query(`DELETE FROM audit_logs WHERE actor_id IN (${uph})`, userIds);
    await query(`DELETE FROM users WHERE id IN (${uph})`, userIds);
  }

  if (tempQrIds.length > 0) {
    const qph = tempQrIds.map(() => '?').join(',');
    await query(`DELETE FROM payment_qr_codes WHERE id IN (${qph})`, tempQrIds);
  }
}

async function run() {
  const tempQrIds = [];
  let originalSiteSettings = null;
  console.log(`\n=== Phase 4 Edge-Case Verification Suite (target: ${BASE_URL}) ===\n`);

  // Pre-flight health check
  const health = await fetch(`${BASE_URL}/api/v1/health`).then((r) => r.json()).catch(() => null);
  if (!health?.ok) {
    throw new Error(`Server is not reachable at ${BASE_URL}/api/v1/health. Start the backend first (npm start).`);
  }

  const cloudinaryBase = getCloudinaryBase();
  const validProofUrl = `${cloudinaryBase}image/upload/v1/p4_proof_${RUN_TAG}.webp`;
  const validPptUrl = `${cloudinaryBase}raw/upload/v1/p4_deck_${RUN_TAG}.pdf`;

  try {
    // Clean any leftover rows from a previously aborted run
    await cleanupTestData([], null);

    // -------------------------------------------------------------------------
    // TEST 1: Simultaneous /user/team/join on a 4-member team (5th wins, 6th -> TEAM_FULL)
    // -------------------------------------------------------------------------
    console.log('[Test 1] Concurrent /api/v1/user/team/join on a 4-member team...');
    const joinUsers = [];
    for (let i = 1; i <= 6; i += 1) {
      const email = `p4_join_${i}_${RUN_TAG.toLowerCase()}${TEST_DOMAIN}`;
      await seedTestUser({ email, fullName: `Join Tester ${i}`, track: 'SOFTWARE' });
      const { client, res } = await loginClient(email);
      assert.equal(res.status, 200, `Login failed for ${email}: ${JSON.stringify(res.json)}`);
      joinUsers.push({ email, client });
    }

    const createTeamRes = await joinUsers[0].client.request('POST', '/api/v1/user/team/create', {
      teamName: `Race Team ${RUN_TAG}`,
      track: 'SOFTWARE',
    });
    assert.equal(createTeamRes.status, 201, `Team create failed: ${JSON.stringify(createTeamRes.json)}`);
    const raceCode = createTeamRes.json.data.teamCode;

    // Add members 2, 3, 4 sequentially (team size = 4)
    for (let i = 1; i <= 3; i += 1) {
      const jr = await joinUsers[i].client.request('POST', '/api/v1/user/team/join', { teamCode: raceCode });
      assert.equal(jr.status, 200, `Member ${i + 1} join failed: ${JSON.stringify(jr.json)}`);
    }

    // Fire 5th and 6th join requests simultaneously
    const [r5, r6] = await Promise.all([
      joinUsers[4].client.request('POST', '/api/v1/user/team/join', { teamCode: raceCode }),
      joinUsers[5].client.request('POST', '/api/v1/user/team/join', { teamCode: raceCode }),
    ]);

    const raceResults = [r5, r6];
    const successes = raceResults.filter((r) => r.status === 200);
    const fullRejects = raceResults.filter((r) => r.status === 409 && r.json?.error?.code === 'TEAM_FULL');

    assert.equal(successes.length, 1, `Expected exactly 1 success, got: ${JSON.stringify(raceResults)}`);
    assert.equal(fullRejects.length, 1, `Expected exactly 1 TEAM_FULL (409), got: ${JSON.stringify(raceResults)}`);

    const countRows = await query(
      'SELECT COUNT(*) AS cnt FROM users WHERE team_id = ?',
      [createTeamRes.json.data.id]
    );
    assert.equal(Number(countRows[0].cnt), 5, 'Final DB team member count must be exactly 5');
    console.log('  PASS: 5th member succeeded (200), 6th rejected with 409 TEAM_FULL, DB count = 5.');

    // -------------------------------------------------------------------------
    // TEST 2: Duplicate UTR rejection across two different teams
    // -------------------------------------------------------------------------
    console.log('[Test 2] Duplicate utrNumber submission across two different teams...');
    const existingQr = await query(
      `SELECT id FROM payment_qr_codes WHERE track = 'SOFTWARE' AND team_size = 1 AND is_active = 1 LIMIT 1`
    );
    if (!existingQr.length) {
      const qrIns = await query(
        `INSERT INTO payment_qr_codes (
           track, team_size, fixed_amount_inr, upi_id, label,
           qr_image_url, qr_asset_id, is_active, usage_count
         ) VALUES ('SOFTWARE', 1, 49, 'phase4test@upi', 'Phase4 Temp QR', ?, ?, 1, 0)`,
        [`${cloudinaryBase}image/upload/v1/p4_qr_${RUN_TAG}.png`, `p4_qr_asset_${RUN_TAG}`]
      );
      tempQrIds.push(qrIns.insertId);
    }

    const emailA = `p4_pay_a_${RUN_TAG.toLowerCase()}${TEST_DOMAIN}`;
    const emailB = `p4_pay_b_${RUN_TAG.toLowerCase()}${TEST_DOMAIN}`;
    await seedTestUser({ email: emailA, fullName: 'Leader A', track: 'SOFTWARE' });
    await seedTestUser({ email: emailB, fullName: 'Leader B', track: 'SOFTWARE' });
    const { client: clientA } = await loginClient(emailA);
    const { client: clientB } = await loginClient(emailB);

    const teamA = await clientA.request('POST', '/api/v1/user/team/create', {
      teamName: `Pay Team A ${RUN_TAG}`,
      track: 'SOFTWARE',
    });
    const teamB = await clientB.request('POST', '/api/v1/user/team/create', {
      teamName: `Pay Team B ${RUN_TAG}`,
      track: 'SOFTWARE',
    });
    assert.equal(teamA.status, 201);
    assert.equal(teamB.status, 201);

    const duplicateUtr = `P4UTR${RUN_TAG}123456`;
    const payA = await clientA.request(
      'POST',
      '/api/v1/user/payment',
      {
        screenshotUrl: validProofUrl,
        utrNumber: duplicateUtr,
        accountHolderName: 'Leader A',
      },
      { 'idempotency-key': `p4-idem-a-${RUN_TAG}` }
    );
    assert.equal(payA.status, 200, `Team A payment failed: ${JSON.stringify(payA.json)}`);
    assert.equal(payA.json.data.paymentStatus, 'PENDING_VERIFICATION');

    const payB = await clientB.request(
      'POST',
      '/api/v1/user/payment',
      {
        screenshotUrl: validProofUrl,
        utrNumber: duplicateUtr,
        accountHolderName: 'Leader B',
      },
      { 'idempotency-key': `p4-idem-b-${RUN_TAG}` }
    );
    assert.equal(payB.status, 409, `Expected 409 for duplicate UTR, got ${payB.status}: ${JSON.stringify(payB.json)}`);
    assert.equal(payB.json?.error?.code, 'DUPLICATE_UTR');
    console.log('  PASS: Team A payment accepted (PENDING_VERIFICATION), Team B duplicate UTR rejected with 409 DUPLICATE_UTR.');

    // -------------------------------------------------------------------------
    // TEST 3: Reusing the same 6-digit TOTP code twice within 30 seconds
    // -------------------------------------------------------------------------
    console.log('[Test 3] Reusing the same 6-digit TOTP code twice within 30 seconds...');
    const adminEmail = `p4_admin_${RUN_TAG.toLowerCase()}${TEST_DOMAIN}`;
    await seedTestUser({ email: adminEmail, role: 'ADMIN', fullName: 'Phase4 Admin' });

    const { client: adminClient1, res: mfaLogin1 } = await loginClient(adminEmail);
    assert.equal(mfaLogin1.status, 200);
    assert.equal(mfaLogin1.json.data.mfaStatus, 'SETUP_REQUIRED');
    const secret = mfaLogin1.json.data.manualSecretKey;
    const code1 = generateTotpCode(secret);

    const setupConfirm = await adminClient1.request('POST', '/api/v1/auth/admin/2fa/confirm-setup', {
      mfaToken: mfaLogin1.json.data.mfaToken,
      totpCode: code1,
    });
    assert.equal(setupConfirm.status, 200, `2FA confirm-setup failed: ${JSON.stringify(setupConfirm.json)}`);

    // Immediately initiate a second login and replay the EXACT SAME 6-digit code
    const { client: adminClient2, res: mfaLogin2 } = await loginClient(adminEmail);
    assert.equal(mfaLogin2.status, 200);
    assert.equal(mfaLogin2.json.data.mfaStatus, 'VERIFY_REQUIRED');

    const replayVerify = await adminClient2.request('POST', '/api/v1/auth/admin/2fa/verify', {
      mfaToken: mfaLogin2.json.data.mfaToken,
      totpCode: code1,
    });
    assert.equal(
      replayVerify.status,
      401,
      `Expected 401 TOTP_REPLAYED on TOTP replay, got ${replayVerify.status}: ${JSON.stringify(replayVerify.json)}`
    );
    assert.equal(replayVerify.json?.error?.code, 'TOTP_REPLAYED');
    console.log('  PASS: First TOTP setup succeeded (200), immediate replay of same code rejected with 401 TOTP_REPLAYED.');

    // -------------------------------------------------------------------------
    // TEST 4: PPT > 15 MB, declaredPageCount = 7, and unpaid 403 PAYMENT_NOT_VERIFIED
    // -------------------------------------------------------------------------
    console.log('[Test 4] PPT upload guards (unpaid 403, >15 MB, pageCount=7, valid upload)...');
    // Temporarily open ppt_submission_open if site_settings row exists (restored in finally)
    const siteRows = await query(
      'SELECT ppt_submission_open, ppt_submission_deadline FROM site_settings WHERE id = 1 LIMIT 1'
    );
    if (siteRows.length > 0) {
      originalSiteSettings = {
        ppt_submission_open: siteRows[0].ppt_submission_open,
        ppt_submission_deadline: siteRows[0].ppt_submission_deadline,
      };
      await query(
        'UPDATE site_settings SET ppt_submission_open = 1, ppt_submission_deadline = NULL WHERE id = 1'
      );
    }

    // 4a. Unpaid team -> 403 PAYMENT_NOT_VERIFIED
    const pptUnpaid = await clientB.request('POST', '/api/v1/user/ppt', {
      fileUrl: validPptUrl,
      fileName: 'deck.pdf',
      fileSizeBytes: 102400,
      declaredPageCount: 5,
    });
    assert.equal(
      pptUnpaid.status,
      403,
      `Expected 403 PAYMENT_NOT_VERIFIED for unpaid team, got ${pptUnpaid.status}: ${JSON.stringify(pptUnpaid.json)}`
    );
    assert.equal(pptUnpaid.json?.error?.code, 'PAYMENT_NOT_VERIFIED');

    // Approve Team A in DB so we can test file limits & valid submission
    await query(
      `UPDATE teams SET payment_status = 'APPROVED', stage_status = 'REGISTERED' WHERE id = ?`,
      [teamA.json.data.id]
    );

    // 4b. File > 15 MB (15,728,641 bytes) -> 400 FILE_TOO_LARGE
    const pptTooLarge = await clientA.request('POST', '/api/v1/user/ppt', {
      fileUrl: validPptUrl,
      fileName: 'huge.pdf',
      fileSizeBytes: 15 * 1024 * 1024 + 1,
      declaredPageCount: 5,
    });
    assert.equal(pptTooLarge.status, 400);
    assert.equal(pptTooLarge.json?.error?.code, 'FILE_TOO_LARGE');

    // 4c. declaredPageCount = 7 -> 400 INVALID_PAGE_COUNT
    const pptTooManyPages = await clientA.request('POST', '/api/v1/user/ppt', {
      fileUrl: validPptUrl,
      fileName: 'seven_slides.pptx',
      fileSizeBytes: 500000,
      declaredPageCount: 7,
    });
    assert.equal(pptTooManyPages.status, 400);
    assert.equal(pptTooManyPages.json?.error?.code, 'INVALID_PAGE_COUNT');

    // 4d. Valid PPT submission on approved team -> 201 FIRST_ROUND
    const pptValid = await clientA.request('POST', '/api/v1/user/ppt', {
      fileUrl: validPptUrl,
      fileName: 'valid_deck.pdf',
      fileSizeBytes: 250000,
      declaredPageCount: 6,
    });
    assert.equal(pptValid.status, 201, `Valid PPT submission failed: ${JSON.stringify(pptValid.json)}`);
    assert.equal(pptValid.json.data.stageStatus, 'FIRST_ROUND');
    const submissionId = pptValid.json.data.id;
    console.log('  PASS: Unpaid -> 403 PAYMENT_NOT_VERIFIED, >15 MB -> 400 FILE_TOO_LARGE, 7 pages -> 400 INVALID_PAGE_COUNT, valid -> 201 FIRST_ROUND.');

    // -------------------------------------------------------------------------
    // TEST 5: JUDGE isolation on /admin/*, /superadmin/*, /user/* + open scoring
    // -------------------------------------------------------------------------
    console.log('[Test 5] JUDGE role isolation (/admin/*, /superadmin/*, /user/* -> 403) + open scoring...');
    const judgeEmail = `p4_judge_${RUN_TAG.toLowerCase()}${TEST_DOMAIN}`;
    await seedTestUser({ email: judgeEmail, role: 'JUDGE', fullName: 'Phase4 Judge' });
    const { client: judgeClient, res: judgeLogin } = await loginClient(judgeEmail);
    assert.equal(judgeLogin.status, 200);
    assert.equal(judgeLogin.json.data.dashboardRoute, '/judge/dashboard');

    const [jAdmin, jSuper, jUser] = await Promise.all([
      judgeClient.request('GET', '/api/v1/admin/site-settings'),
      judgeClient.request('GET', '/api/v1/superadmin/staff'),
      judgeClient.request('GET', '/api/v1/user/me'),
    ]);
    assert.equal(jAdmin.status, 403, `Judge should be blocked from /admin/*, got ${jAdmin.status}`);
    assert.equal(jSuper.status, 403, `Judge should be blocked from /superadmin/*, got ${jSuper.status}`);
    assert.equal(jUser.status, 403, `Judge should be blocked from /user/*, got ${jUser.status}`);

    // Verify Judge can list submissions & save uncapped positive score (> 100) + clear to null
    const jList = await judgeClient.request('GET', '/api/v1/judge/submissions?page=1&limit=25');
    assert.equal(jList.status, 200);

    const jScoreHigh = await judgeClient.request('PUT', `/api/v1/judge/submissions/${submissionId}/score`, {
      score: 245.75,
      remarks: 'Uncapped score check',
    });
    assert.equal(jScoreHigh.status, 200, `High positive score failed: ${JSON.stringify(jScoreHigh.json)}`);
    assert.equal(jScoreHigh.json.data.myScore, 245.75);

    const jScoreZero = await judgeClient.request('PUT', `/api/v1/judge/submissions/${submissionId}/score`, {
      score: 0,
    });
    assert.equal(jScoreZero.status, 400);
    assert.equal(jScoreZero.json?.error?.code, 'INVALID_SCORE');

    const jScoreClear = await judgeClient.request('PUT', `/api/v1/judge/submissions/${submissionId}/score`, {
      score: null,
    });
    assert.equal(jScoreClear.status, 200);
    assert.equal(jScoreClear.json.data.cleared, true);
    console.log('  PASS: JUDGE blocked (403) on /admin/*, /superadmin/*, /user/*; uncapped scoring (245.75), <=0 reject, and null clear verified.');

    console.log('\n=== ALL 5 PHASE 4 EDGE-CASE TESTS PASSED! ===\n');
  } finally {
    await cleanupTestData(tempQrIds, originalSiteSettings);
    await closePool();
  }
}

run().catch((err) => {
  console.error('\n[FAIL] Phase 4 Edge-Case Suite failed:', err);
  process.exit(1);
});