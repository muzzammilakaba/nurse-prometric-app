const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const test = require('node:test');
const express = require('express');
const bcrypt = require('bcryptjs');
const { createPasswordRecoveryRouter, recoveryConfiguration } = require('./passwordRecovery');

test('recovery sends a single-use link and invalidates existing sessions', async () => {
  const keys = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASSWORD', 'PASSWORD_RESET_FROM', 'CLIENT_ORIGIN', 'NODE_ENV'];
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  Object.assign(process.env, {
    SMTP_HOST: 'mail.example.test',
    SMTP_PORT: '587',
    SMTP_USER: 'mailer',
    SMTP_PASSWORD: 'test-password',
    PASSWORD_RESET_FROM: 'nigrum@example.test',
    CLIENT_ORIGIN: 'https://nigrum.example.test',
    NODE_ENV: 'test',
  });
  let tokenRecord;
  let passwordHash;
  let sessions = 2;
  let sent;
  let onSent;
  const sentPromise = new Promise((resolve) => { onSent = resolve; });
  const pool = {
    query: async (sql, params) => {
      if (sql.startsWith('SELECT id, email FROM users')) {
        return params[0] === 'user@example.test'
          ? { rowCount: 1, rows: [{ id: 'user-1', email: 'user@example.test' }] }
          : { rowCount: 0, rows: [] };
      }
      if (sql.includes('INSERT INTO password_reset_tokens')) {
        tokenRecord = { userId: params[0], hash: params[1] };
        return { rowCount: 1 };
      }
      if (sql.startsWith('DELETE FROM password_reset_tokens')) {
        tokenRecord = null;
        return { rowCount: 1 };
      }
      throw new Error(`Unexpected query: ${sql}`);
    },
    connect: async () => ({
      query: async (sql, params) => {
        if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return {};
        if (sql.startsWith('SELECT user_id FROM password_reset_tokens')) {
          return tokenRecord && params[0] === tokenRecord.hash
            ? { rowCount: 1, rows: [{ user_id: tokenRecord.userId }] }
            : { rowCount: 0, rows: [] };
        }
        if (sql.startsWith('UPDATE users')) { passwordHash = params[0]; return {}; }
        if (sql.startsWith('DELETE FROM password_reset_tokens')) { tokenRecord = null; return {}; }
        if (sql.startsWith('DELETE FROM user_sessions')) { sessions = 0; return {}; }
        throw new Error(`Unexpected query: ${sql}`);
      },
      release() {},
    }),
  };
  const app = express();
  app.use(express.json());
  app.use('/api/auth', createPasswordRecoveryRouter({
    pool,
    createTransport: (options) => {
      assert.equal(options.requireTLS, true);
      return { sendMail: async (message) => { sent = message; onSent(); }, close() {} };
    },
  }));
  const server = app.listen(0);
  try {
    await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}/api/auth`;
    const post = (path, body) => fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

    const known = await post('/forgot-password', { email: 'USER@example.test' });
    const unknown = await post('/forgot-password', { email: 'unknown@example.test' });
    assert.equal(known.status, 202);
    assert.deepEqual(await known.json(), await unknown.json());
    await sentPromise;
    const token = /#token=([a-f0-9]{64})/.exec(sent.text)?.[1];
    assert.ok(token);
    assert.equal(tokenRecord.hash, createHash('sha256').update(token).digest('hex'));
    assert.notEqual(tokenRecord.hash, token);

    const reset = await post('/reset-password', { token, password: 'a-new-secure-password' });
    assert.equal(reset.status, 200);
    assert.equal(await bcrypt.compare('a-new-secure-password', passwordHash), true);
    assert.equal(sessions, 0);
    assert.equal((await post('/reset-password', { token, password: 'another-secure-password' })).status, 400);
    assert.equal((await post('/reset-password', { token: 'bad', password: 'short' })).status, 400);

    delete process.env.SMTP_HOST;
    assert.equal((await post('/forgot-password', { email: 'user@example.test' })).status, 503);
    assert.equal(recoveryConfiguration({ ...process.env, NODE_ENV: 'production', CLIENT_ORIGIN: 'http://example.test' }), null);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
});
