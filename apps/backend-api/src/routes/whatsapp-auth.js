const express = require('express');
const crypto = require('crypto');
const db = require('../db');

const {
  generateOTP,
  hashOTP,
  encryptOTP,
  normalizeWhatsAppNumber,
  OTP_EXPIRY_MINUTES
} = require('../services/whatsapp-otp');

const router = express.Router();

function hashSession(token) {
  return crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');
}

function requireBot(req, res, next) {
  const supplied = req.headers['x-bot-secret'];
  const expected = process.env.BOT_OTP_SECRET;

  if (!expected || !supplied) {
    return res.status(401).json({
      error: 'Bot authentication required'
    });
  }

  const a = Buffer.from(String(supplied));
  const b = Buffer.from(String(expected));

  if (
    a.length !== b.length ||
    !crypto.timingSafeEqual(a, b)
  ) {
    return res.status(401).json({
      error: 'Invalid bot authentication'
    });
  }

  next();
}


// ==========================================
// REQUEST OTP
// ==========================================

router.post('/request', async (req, res) => {
  let number;

  try {
    number = normalizeWhatsAppNumber(
      req.body.whatsappNumber
    );
  } catch (error) {
    return res.status(400).json({
      error: error.message
    });
  }

  const client = await db.connect();

  try {
    await client.query('BEGIN');

    // Limit requests to one per number every 60 seconds.
    const recent = await client.query(
      `SELECT id
       FROM whatsapp_otp
       WHERE whatsapp_number = $1
         AND created_at > NOW() - INTERVAL '60 seconds'
       LIMIT 1`,
      [number]
    );

    if (recent.rowCount) {
      await client.query('ROLLBACK');

      return res.status(429).json({
        error: 'Please wait 60 seconds before requesting another OTP'
      });
    }

    const code = generateOTP();
    const otpHash = hashOTP(number, code);
    const encryptedCode = encryptOTP(code);

    await client.query(
      `UPDATE whatsapp_otp
       SET consumed = TRUE
       WHERE whatsapp_number = $1
         AND consumed = FALSE`,
      [number]
    );

    await client.query(
      `INSERT INTO whatsapp_otp (
        whatsapp_number,
        otp_hash,
        encrypted_code,
        expires_at,
        delivery_status
      )
      VALUES (
        $1,
        $2,
        $3,
        NOW() + ($4 * INTERVAL '1 minute'),
        'queued'
      )`,
      [
        number,
        otpHash,
        encryptedCode,
        OTP_EXPIRY_MINUTES
      ]
    );

    await client.query('COMMIT');

    return res.json({
      ok: true,
      message: 'If the number is reachable, a verification code will be sent.',
      expiresInMinutes: OTP_EXPIRY_MINUTES
    });

  } catch (error) {
    await client.query('ROLLBACK');

    console.error('OTP request failed:', error.message);

    return res.status(500).json({
      error: 'Could not request verification code'
    });

  } finally {
    client.release();
  }
});


// ==========================================
// VERIFY OTP AND CREATE SESSION
// ==========================================

router.post('/verify', async (req, res) => {
  let number;

  try {
    number = normalizeWhatsAppNumber(
      req.body.whatsappNumber
    );
  } catch (error) {
    return res.status(400).json({
      error: error.message
    });
  }

  const code = String(req.body.code || '');

  if (!/^\d{6}$/.test(code)) {
    return res.status(400).json({
      error: 'Enter the six-digit verification code'
    });
  }

  const client = await db.connect();

  try {
    await client.query('BEGIN');

    const result = await client.query(
      `SELECT *
       FROM whatsapp_otp
       WHERE whatsapp_number = $1
         AND consumed = FALSE
       ORDER BY created_at DESC
       LIMIT 1
       FOR UPDATE`,
      [number]
    );

    if (!result.rowCount) {
      await client.query('ROLLBACK');

      return res.status(400).json({
        error: 'Invalid or expired verification code'
      });
    }

    const otp = result.rows[0];

    if (new Date(otp.expires_at) <= new Date()) {
      await client.query(
        'UPDATE whatsapp_otp SET consumed = TRUE WHERE id = $1',
        [otp.id]
      );

      await client.query('COMMIT');

      return res.status(400).json({
        error: 'Invalid or expired verification code'
      });
    }

    if (otp.attempts >= 5) {
      await client.query(
        'UPDATE whatsapp_otp SET consumed = TRUE WHERE id = $1',
        [otp.id]
      );

      await client.query('COMMIT');

      return res.status(429).json({
        error: 'Too many verification attempts. Request a new code.'
      });
    }

    const submittedHash = hashOTP(number, code);

    const valid = crypto.timingSafeEqual(
      Buffer.from(submittedHash, 'hex'),
      Buffer.from(otp.otp_hash, 'hex')
    );

    if (!valid) {
      await client.query(
        'UPDATE whatsapp_otp SET attempts = attempts + 1 WHERE id = $1',
        [otp.id]
      );

      await client.query('COMMIT');

      return res.status(400).json({
        error: 'Invalid or expired verification code'
      });
    }

    await client.query(
      'UPDATE whatsapp_otp SET consumed = TRUE WHERE id = $1',
      [otp.id]
    );

    const userResult = await client.query(
      `INSERT INTO website_users (
        whatsapp_number,
        verified,
        last_login_at
      )
      VALUES ($1, TRUE, NOW())
      ON CONFLICT (whatsapp_number)
      DO UPDATE SET
        verified = TRUE,
        last_login_at = NOW(),
        updated_at = NOW()
      RETURNING id, whatsapp_number, display_name, role, verified`,
      [number]
    );

    const user = userResult.rows[0];

    const sessionToken = crypto
      .randomBytes(48)
      .toString('hex');

    const tokenHash = hashSession(sessionToken);

    await client.query(
      `INSERT INTO website_sessions (
        user_id,
        token_hash,
        expires_at
      )
      VALUES ($1, $2, NOW() + INTERVAL '30 days')`,
      [user.id, tokenHash]
    );

    await client.query('COMMIT');

    return res.json({
      ok: true,
      token: sessionToken,
      user
    });

  } catch (error) {
    await client.query('ROLLBACK');

    console.error('OTP verification failed:', error.message);

    return res.status(500).json({
      error: 'Verification failed'
    });

  } finally {
    client.release();
  }
});


// ==========================================
// BOT OTP DELIVERY QUEUE
// ==========================================

router.get('/bot/queue', requireBot, async (_req, res) => {
  try {
    const result = await db.query(
      `SELECT
        id,
        whatsapp_number,
        encrypted_code,
        expires_at
       FROM whatsapp_otp
       WHERE delivery_status = 'queued'
         AND consumed = FALSE
         AND expires_at > NOW()
       ORDER BY created_at ASC
       LIMIT 10`
    );

    res.json({
      jobs: result.rows
    });

  } catch (error) {
    console.error('OTP queue failed:', error.message);

    res.status(500).json({
      error: 'Could not load OTP queue'
    });
  }
});


// ==========================================
// BOT DELIVERY ACKNOWLEDGEMENT
// ==========================================

router.post('/bot/ack', requireBot, async (req, res) => {
  const { id, success } = req.body;

  if (!id || typeof success !== 'boolean') {
    return res.status(400).json({
      error: 'id and success are required'
    });
  }

  try {
    const result = await db.query(
      `UPDATE whatsapp_otp
       SET delivery_status = $2,
           delivery_attempts = delivery_attempts + 1
       WHERE id = $1
         AND consumed = FALSE
         AND expires_at > NOW()
       RETURNING id`,
      [id, success ? 'sent' : 'failed']
    );

    res.json({
      ok: true,
      updated: result.rowCount
    });

  } catch (error) {
    console.error('OTP acknowledgement failed:', error.message);

    res.status(500).json({
      error: 'Could not update delivery status'
    });
  }
});

module.exports = router;
