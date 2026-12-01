require('dotenv').config();

const express = require('express');
const app = express();

const DASHBOARD_ORIGIN = 'https://bleach-zangpektsu-1.onrender.com';

// Dashboard CORS
app.use((req, res, next) => {
  const origin = req.headers.origin;

  if (origin === DASHBOARD_ORIGIN) {
    res.setHeader('Access-Control-Allow-Origin', DASHBOARD_ORIGIN);
  }

  res.setHeader('Vary', 'Origin');

  res.setHeader(
    'Access-Control-Allow-Methods',
    'GET, POST, PUT, PATCH, DELETE, OPTIONS'
  );

  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization'
  );

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }

  next();
});

// Health check
app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'byroxia-phase3-payments-marketplace'
  });
});

// Webhooks must remain before JSON parsing
app.use('/webhooks', require('./routes/webhook'));

// JSON body parser
app.use(express.json({ limit: '32kb' }));

// Creator authentication
app.use('/admin/auth', require('./routes/admin-auth'));

// Protected Creator overview
app.use('/admin/overview', require('./routes/admin-overview'));

// Existing API routes
app.use('/payments', require('./routes/payments'));
app.use('/marketplace', require('./routes/marketplace'));
app.use('/auth/whatsapp', require('./routes/whatsapp-auth'));
app.use(express.json());
// Error handler
app.use((err, _req, res, _next) => {
  console.error('API error:', err.message);

  res.status(500).json({
    error: 'Internal server error'
  });
});

// Start server
const port = Number(process.env.PORT || 3000);

app.listen(port, () => {
  console.log(`Byroxia Phase 3 API listening on ${port}`);
});
