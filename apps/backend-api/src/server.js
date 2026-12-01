require('dotenv').config();

const express = require('express');
const app = express();

// Allow requests from the Byroxia dashboard.
const DASHBOARD_ORIGIN = 'https://bleach-zangpektsu-1.onrender.com';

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

  // Handle browser CORS preflight requests.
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

// Webhooks are mounted before JSON parsing to preserve raw-body
// handling if your webhook route requires it.
app.use('/webhooks', require('./routes/webhook'));

app.use(express.json({ limit: '32kb' }));
app.use('/admin/auth', require('./routes/admin-auth'));

// API routes
app.use('/payments', require('./routes/payments'));
app.use('/marketplace', require('./routes/marketplace'));

// Error handler
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({
    error: 'Internal server error'
  });
});

const port = Number(process.env.PORT || 3000);

app.listen(port, () => {
  console.log(`Byroxia Phase 3 API listening on ${port}`);
});
