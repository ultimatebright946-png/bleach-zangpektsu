const express = require('express');
const db = require('../db');
const { authenticateCreator } = require('./admin-auth');

const router = express.Router();

router.get('/', authenticateCreator, async (req, res) => {
  try {
    const payments = await db.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (
          WHERE LOWER(status) = 'success'
        )::int AS successful,
        COUNT(*) FILTER (
          WHERE LOWER(status) = 'pending'
        )::int AS pending,
        COALESCE(
          SUM(amount_ngn) FILTER (
            WHERE LOWER(status) = 'success'
          ),
          0
        ) AS successful_amount_ngn,
        COALESCE(
          SUM(btg_amount) FILTER (
            WHERE LOWER(status) = 'success'
          ),
          0
        ) AS successful_btg
      FROM payments
    `);

    const marketplace = await db.query(`
      SELECT
        (
          SELECT COUNT(*)::int
          FROM marketplace_products
          WHERE active = true
        ) AS active_products,
        (
          SELECT COUNT(*)::int
          FROM marketplace_orders
        ) AS total_orders,
        (
          SELECT COUNT(*)::int
          FROM wallet_transactions
        ) AS wallet_transactions
    `);

    const recentPayments = await db.query(`
      SELECT
        provider_reference,
        amount_ngn,
        btg_amount,
        status,
        created_at
      FROM payments
      ORDER BY created_at DESC
      LIMIT 10
    `);

    const recentOrders = await db.query(`
      SELECT
        id,
        user_id,
        product_id,
        quantity,
        total_btg,
        status
      FROM marketplace_orders
      ORDER BY id DESC
      LIMIT 10
    `);

    return res.json({
      success: true,
      overview: {
        payments: payments.rows[0],
        marketplace: marketplace.rows[0],
        recentPayments: recentPayments.rows,
        recentOrders: recentOrders.rows
      },
      generatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error(
      'Creator overview error:',
      error.message
    );

    return res.status(500).json({
      error: 'Unable to load Creator overview'
    });
  }
});

module.exports = router;
