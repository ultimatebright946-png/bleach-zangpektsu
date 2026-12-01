const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');

const router = express.Router();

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
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: 'byroxia-api',
      audience: 'byroxia-dashboard'
    });

    if (decoded.role !== 'creator') {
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
    const { email, password } = req.body || {};

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        error: 'Email and password are required'
      });
    }

    const creatorEmail = process.env.CREATOR_EMAIL;
    const passwordHash = process.env.CREATOR_PASSWORD_HASH;
    const jwtSecret = process.env.JWT_SECRET;

    if (!creatorEmail || !passwordHash || !jwtSecret) {
      console.error('Creator authentication environment is incomplete');

      return res.status(503).json({
        error: 'Creator authentication is not configured'
      });
    }

    const emailMatches =
      email.trim().toLowerCase() === creatorEmail.trim().toLowerCase();

    const passwordMatches = await bcrypt.compare(
      password,
      passwordHash
    );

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
        issuer: 'byroxia-api',
        audience: 'byroxia-dashboard',
        expiresIn: '20m'
      }
    );

    return res.json({
      success: true,
      token,
      expiresIn: 1200,
      creator: {
        role: 'creator',
        name: 'Byroxia Creator'
      }
    });
  } catch (error) {
    console.error('Creator login error:', error.message);

    return res.status(500).json({
      error: 'Login failed'
    });
  }
});

router.get('/me', authenticateCreator, (req, res) => {
  res.json({
    authenticated: true,
    creator: {
      role: req.creator.role,
      name: 'Byroxia Creator'
    }
  });
});

module.exports = router;
