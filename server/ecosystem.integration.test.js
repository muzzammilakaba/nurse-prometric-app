const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const test = require('node:test');
const { Pool } = require('pg');

test('accounts, division permissions, and Education APIs work together', {
  skip: !process.env.TEST_DATABASE_URL && 'TEST_DATABASE_URL is not configured',
}, async () => {
  const control = new Pool({ connectionString: process.env.TEST_DATABASE_URL });
  const schema = `nigrum_journey_${randomUUID().replace(/-/g, '')}`;
  let created = false;
  let appPool;
  let server;
  let recoveryServer;
  try {
    await control.query(`CREATE SCHEMA "${schema}"`);
    created = true;
    const url = new URL(process.env.TEST_DATABASE_URL);
    url.searchParams.set('options', `-c search_path=${schema}`);
    process.env.DATABASE_URL = url.toString();
    process.env.NODE_ENV = 'test';
    process.env.SESSION_SECRET = 'integration-session-secret-at-least-32-characters';
    const db = require('./db');
    appPool = db.pool;
    const { app } = require('./index');
    await db.initializeDatabase({ dataDir: 'nonexistent-test-data', uploadsDir: 'nonexistent-test-uploads' });
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = (path, body, cookie) => fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
      body: JSON.stringify(body),
    });

    const direct = await fetch(`${base}/education/dashboard`, { redirect: 'manual' });
    assert.equal(direct.status, 302);
    assert.equal(direct.headers.get('location'), '/login');
    assert.equal((await fetch(`${base}/api/platform/divisions/education/access`)).status, 401);
    const registration = await post('/api/auth/register', {
      displayName: 'Test Learner', email: 'learner@example.test', password: 'secure-password',
    });
    assert.equal(registration.status, 201);
    const user = (await registration.json()).user;
    let cookie = registration.headers.get('set-cookie').split(';')[0];
    const profile = await fetch(`${base}/api/auth/profile`, {
      method: 'PUT',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ displayName: 'Updated Learner', role: 'admin' }),
    });
    assert.equal(profile.status, 200);
    const updatedUser = (await profile.json()).user;
    assert.equal(updatedUser.displayName, 'Updated Learner');
    assert.equal(updatedUser.role, 'student');
    for (const path of [
      '/api/platform/divisions/education/access',
      '/api/platform/divisions/agriculture/access',
      '/api/agriculture/commodities',
      '/api/examination-catalog',
      '/api/materials',
      '/api/questions',
      '/api/practice/usage',
      '/api/attempts',
      '/api/exam-sessions/active',
      '/api/exam-credits',
      '/api/payments',
    ]) {
      const response = await fetch(`${base}${path}`, { headers: { cookie } });
      assert.equal(response.status, 200, `${path} returned ${response.status}`);
    }
    assert.equal((await fetch(`${base}/api/admin/stats`, { headers: { cookie } })).status, 403);
    assert.equal((await post('/api/agriculture/rfqs', {}, cookie)).status, 403);
    await appPool.query(`
      INSERT INTO questions (id, category, question, options, correct_index)
      SELECT 'question-' || n,
        CASE WHEN n <= 30 THEN 'Nursing Fundamentals'
             WHEN n <= 90 THEN 'Adult Nursing'
             WHEN n <= 135 THEN 'Maternal-Child Nursing'
             ELSE 'Nursing Management and Leadership' END,
        'Test question ' || n, '["A","B","C","D"]'::jsonb, 0
      FROM generate_series(1, 150) n
    `);
    await appPool.query(`
      INSERT INTO exam_payments
        (id, reference, request_key, user_id, product_id, amount_minor, currency, status)
      VALUES ('payment-1', 'reference-1', 'request-1', $1, 'prometric-mock-exam', 1500, 'USD', 'success')
    `, [user.id]);
    await appPool.query(`
      INSERT INTO exam_credit_ledger (id, user_id, payment_id, entry_type, credits)
      VALUES ('purchase-1', $1, 'payment-1', 'purchase', 1)
    `, [user.id]);
    const start = await post('/api/exam-sessions/start', {}, cookie);
    assert.equal(start.status, 201);
    const startedExam = (await start.json()).exam;
    assert.equal(startedExam.questions.length, 150);
    const resumed = await post('/api/exam-sessions/start', {}, cookie);
    assert.equal((await resumed.json()).exam.attemptId, startedExam.attemptId);
    const answers = { [startedExam.questions[0].id]: 0 };
    const completion = await post(`/api/exam-sessions/${startedExam.attemptId}/complete`, { answers, flaggedQuestionIds: [] }, cookie);
    assert.equal(completion.status, 200);
    const attempt = (await completion.json()).attempt;
    assert.equal(attempt.questionCount, 150);
    assert.equal(attempt.score, 1);
    assert.equal((await (await fetch(`${base}/api/exam-credits`, { headers: { cookie } })).json()).balance, 0);
    assert.equal((await post('/api/auth/logout', {}, cookie)).status, 200);
    const existingLogin = await post('/api/auth/login', { email: user.email, password: 'secure-password' });
    assert.equal(existingLogin.status, 200);
    assert.equal((await existingLogin.json()).user.id, user.id);
    cookie = existingLogin.headers.get('set-cookie').split(';')[0];
    const express = require('express');
    const { createPasswordRecoveryRouter } = require('./passwordRecovery');
    Object.assign(process.env, {
      SMTP_HOST: 'mail.example.test', SMTP_PORT: '587', SMTP_USER: 'mailer',
      SMTP_PASSWORD: 'test-password', PASSWORD_RESET_FROM: 'nigrum@example.test',
      CLIENT_ORIGIN: 'https://nigrum.example.test',
    });
    let message;
    let notifySent;
    const sent = new Promise((resolve) => { notifySent = resolve; });
    const recoveryApp = express();
    recoveryApp.use(express.json());
    recoveryApp.use(createPasswordRecoveryRouter({
      pool: appPool,
      createTransport: () => ({ sendMail: async (email) => { message = email; notifySent(); }, close() {} }),
    }));
    recoveryServer = recoveryApp.listen(0);
    await new Promise((resolve) => recoveryServer.once('listening', resolve));
    const recoveryBase = `http://127.0.0.1:${recoveryServer.address().port}`;
    const recoveryPost = (path, body) => fetch(`${recoveryBase}${path}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    assert.equal((await recoveryPost('/forgot-password', { email: user.email })).status, 202);
    await sent;
    const token = /#token=([a-f0-9]{64})/.exec(message.text)?.[1];
    assert.ok(token);
    await appPool.query("UPDATE password_reset_tokens SET expires_at = NOW() - INTERVAL '1 minute' WHERE user_id = $1", [user.id]);
    assert.equal((await recoveryPost('/reset-password', { token, password: 'new-secure-password' })).status, 400);
    await appPool.query("UPDATE password_reset_tokens SET expires_at = NOW() + INTERVAL '1 minute' WHERE user_id = $1", [user.id]);
    assert.equal((await recoveryPost('/reset-password', { token, password: 'new-secure-password' })).status, 200);
    assert.equal((await recoveryPost('/reset-password', { token, password: 'new-secure-password' })).status, 400);
    assert.equal((await (await fetch(`${base}/api/auth/me`, { headers: { cookie } })).json()).user, null);
    assert.equal((await post('/api/auth/login', { email: user.email, password: 'secure-password' })).status, 401);
    const login = await post('/api/auth/login', { email: user.email, password: 'new-secure-password' });
    assert.equal(login.status, 200);
    assert.equal((await login.json()).user.id, user.id);
    cookie = login.headers.get('set-cookie').split(';')[0];
    await appPool.query("UPDATE nigrum_user_division_memberships SET status = 'suspended' WHERE user_id = $1 AND division_id = 'education'", [user.id]);
    assert.equal((await fetch(`${base}/education/dashboard`, { headers: { cookie } })).status, 403);
    assert.equal((await fetch(`${base}/api/platform/divisions/education/access`, { headers: { cookie } })).status, 403);
    assert.equal((await fetch(`${base}/api/questions`, { headers: { cookie } })).status, 403);
    const relogin = await post('/api/auth/login', { email: user.email, password: 'new-secure-password' }, cookie);
    assert.equal(relogin.status, 200);
    const membership = await appPool.query("SELECT status FROM nigrum_user_division_memberships WHERE user_id = $1 AND division_id = 'education'", [user.id]);
    assert.equal(membership.rows[0].status, 'suspended');
  } finally {
    if (recoveryServer) await new Promise((resolve, reject) => recoveryServer.close((error) => error ? reject(error) : resolve()));
    if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    if (appPool) await appPool.end();
    if (created) await control.query(`DROP SCHEMA "${schema}" CASCADE`);
    await control.end();
  }
});
