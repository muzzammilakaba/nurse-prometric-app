const express = require('express');
const { rateLimit } = require('express-rate-limit');
const nodemailer = require('nodemailer');
const bcrypt = require('bcryptjs');
const { createHash, randomBytes } = require('crypto');

function recoveryConfiguration(env) {
  const port = Number(env.SMTP_PORT);
  if (!env.SMTP_HOST || !Number.isInteger(port) || port < 1 || port > 65535 ||
      !env.SMTP_USER || !env.SMTP_PASSWORD || !env.PASSWORD_RESET_FROM || !env.CLIENT_ORIGIN) {
    return null;
  }
  try {
    const url = new URL(env.CLIENT_ORIGIN);
    if (!['http:', 'https:'].includes(url.protocol) ||
        (env.NODE_ENV === 'production' && url.protocol !== 'https:') ||
        url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null;
    return {
      origin: url.origin,
      from: env.PASSWORD_RESET_FROM,
      transport: {
        host: env.SMTP_HOST,
        port,
        secure: port === 465,
        requireTLS: port !== 465,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 30000,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
      },
    };
  } catch {
    return null;
  }
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function createPasswordRecoveryRouter({ pool, createTransport = nodemailer.createTransport }) {
  const router = express.Router();
  const requestLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many recovery requests. Please try again later.' },
  });
  const resetLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 15,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many reset attempts. Please try again later.' },
  });

  router.post('/forgot-password', requestLimit, (req, res) => {
    const configuration = recoveryConfiguration(process.env);
    if (!configuration) return res.status(503).json({ message: 'Password recovery is not configured. Please contact the administrator.' });
    const email = String(req.body?.email || '').trim().toLowerCase();
    res.status(202).json({ message: 'If an account exists, we will try to send a recovery link. If it does not arrive, try again later or contact the administrator.' });

    Promise.resolve().then(async () => {
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
      const users = await pool.query('SELECT id, email FROM users WHERE email = $1', [email]);
      if (!users.rowCount) return;
      const token = randomBytes(32).toString('hex');
      const tokenHash = hashToken(token);
      const stored = await pool.query(
        `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, created_at)
         VALUES ($1, $2, NOW() + INTERVAL '30 minutes', NOW())
         ON CONFLICT (user_id) DO UPDATE SET
           token_hash = EXCLUDED.token_hash, expires_at = EXCLUDED.expires_at, created_at = NOW()
         WHERE password_reset_tokens.created_at < NOW() - INTERVAL '1 minute'
         RETURNING user_id`,
        [users.rows[0].id, tokenHash],
      );
      if (!stored.rowCount) return;
      const link = `${configuration.origin}/reset-password#token=${token}`;
      const transport = createTransport(configuration.transport);
      try {
        await transport.sendMail({
          from: configuration.from,
          to: users.rows[0].email,
          subject: 'Reset your Nigrum password',
          text: `Use this link within 30 minutes to reset your Nigrum password:\n\n${link}\n\nIf you did not request this, you can ignore this message.`,
        });
      } catch (error) {
        await pool.query('DELETE FROM password_reset_tokens WHERE user_id = $1 AND token_hash = $2', [users.rows[0].id, tokenHash]);
        console.error('Password recovery email delivery failed:', error.code || 'SMTP error');
      } finally {
        transport.close();
      }
    }).catch((error) => {
      console.error('Password recovery request failed:', error.code || 'database error');
    });
  });

  router.post('/reset-password', resetLimit, async (req, res) => {
    const token = String(req.body?.token || '');
    const password = String(req.body?.password || '');
    if (!/^[a-f0-9]{64}$/.test(token) || password.length < 10 || Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({ message: 'Enter a valid recovery link and a password of 10 to 72 UTF-8 bytes.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query(
        'SELECT user_id FROM password_reset_tokens WHERE token_hash = $1 AND expires_at > NOW() FOR UPDATE',
        [hashToken(token)],
      );
      if (!result.rowCount) {
        await client.query('ROLLBACK');
        return res.status(400).json({ message: 'This recovery link is invalid or has expired.' });
      }
      const userId = result.rows[0].user_id;
      await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [passwordHash, userId]);
      await client.query('DELETE FROM password_reset_tokens WHERE user_id = $1', [userId]);
      await client.query("DELETE FROM user_sessions WHERE sess::jsonb -> 'user' ->> 'id' = $1", [userId]);
      await client.query('COMMIT');
      res.json({ message: 'Your password has been updated. Sign in with your new password.' });
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Password reset failed:', error.code || 'database error');
      res.status(500).json({ message: 'Your password could not be reset. Please try again.' });
    } finally {
      client.release();
    }
  });

  return router;
}

module.exports = { createPasswordRecoveryRouter, recoveryConfiguration };
