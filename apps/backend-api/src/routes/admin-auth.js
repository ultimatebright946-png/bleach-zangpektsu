const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');

const router = express.Router();

const TOKEN_ISSUER = 'byroxia-api';
const TOKEN_AUDIENCE = 'byroxia-dashboard';

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 6,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Too many login attempts. Try again in 15 minutes.'
  }
});

function authenticateCreator(req, res, next) {
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    return res.status(503).json({
      error: 'Authentication is not configured'
    });
  }

  const authHeader = req.headers.authorization || '';

  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7)
    : '';

  if (!token) {
    return res.status(401).json({
      error: 'Authentication required'
    });
  }

  try {
    const decoded = jwt.verify(token, jwtSecret, {
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE
    });

    if (
      decoded.role !== 'creator' ||
      decoded.sub !== 'creator'
    ) {
      return res.status(403).json({
        error: 'Creator access required'
      });
    }

    req.creator = decoded;
    next();
  } catch {
    return res.status(401).json({
      error: 'Invalid or expired session'
    });
  }
}

router.post('/login', loginLimiter, async (req, res) => {
  try {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim()
        : '';

    const password =
      typeof req.body?.password === 'string'
        ? req.body.password
        : '';

    const creatorEmail = process.env.CREATOR_EMAIL;
    const creatorPassword = process.env.CREATOR_PASSWORD;
    const passwordHash = process.env.CREATOR_PASSWORD_HASH;
    const jwtSecret = process.env.JWT_SECRET;

    if (
      !creatorEmail ||
      (!creatorPassword && !passwordHash) ||
      !jwtSecret
    ) {
      console.error(
        'Creator authentication environment is incomplete'
      );

      return res.status(503).json({
        error: 'Creator authentication is not configured'
      });
    }

    if (!email || !password) {
      return res.status(400).json({
        error: 'Email and password are required'
      });
    }

    const emailMatches =
      email.toLowerCase() ===
      creatorEmail.trim().toLowerCase();

    let passwordMatches = false;

    if (passwordHash) {
      passwordMatches = await bcrypt.compare(
        password,
        passwordHash
      );
    } else {
      passwordMatches = password === creatorPassword;
    }

    if (!emailMatches || !passwordMatches) {
      return res.status(401).json({
        error: 'Invalid email or password'
      });
    }

    const token = jwt.sign(
      {
        role: 'creator'
      },
      jwtSecret,
      {
        subject: 'creator',
        issuer: TOKEN_ISSUER,
        audience: TOKEN_AUDIENCE,
        expiresIn: '20m'
      }
    );

    return res.json({
      success: true,
      token,
      expiresIn: 1200,
      creator: {
        role: 'creator',
        name: 'The Creator'
      }
    });
  } catch (error) {
    console.error(
      'Creator login error:',
      error.message
    );

    return res.status(500).json({
      error: 'Login failed'
    });
  }
});

router.get('/me', authenticateCreator, (req, res) => {
  return res.json({
    authenticated: true,
    creator: {
      role: req.creator.role,
      name: 'The Creator'
    }
  });
});

module.emodule.exports = router;
module.exports.authenticateCreator = authenticateCreator;
