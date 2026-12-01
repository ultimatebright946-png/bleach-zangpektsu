# Byroxia × The Narrator — Phase 3: Payments & Marketplace

This is a focused Phase 3 implementation package for the BTG payment and marketplace backend. It includes Paystack checkout initialization, signed webhook verification, provider-side transaction verification, idempotent payment crediting, BTG ledger records, package/product endpoints, and atomic BTG marketplace purchases.

## Important integration note
This ZIP is a **Phase 3 module**, not a merged full ecosystem. Previous phase ZIPs were not present in the current working files when this package was generated, so this does not pretend to include or overwrite their code. Integrate into the existing Phase 2 backend after checking its actual schema and auth middleware.

The routes expect the Phase 2 authentication layer to attach a verified `req.user` containing `id`, `email`, and `role`. Replace `src/middleware/auth.js` with your actual Phase 2 middleware before exposing routes. `CREATOR_USER_ID` is an integration placeholder; do not rely on a manually supplied user ID.

## Setup
1. Install Node.js 20+ and PostgreSQL.
2. In `apps/backend-api`, run `npm install`.
3. Copy `.env.example` to `.env` and configure values. Never commit `.env`.
4. Apply the Phase 3 migration after your existing user/auth migrations:
   `psql "$DATABASE_URL" -f ../../packages/database/migrations/003_payments_marketplace.sql`
5. Ensure `users(id)` is UUID-based. If Phase 2 uses another ID type/table name, adapt migration references before running.
6. Insert packages and products using your protected Creator/admin tooling (not public endpoints).
7. Configure Paystack webhook URL as `/webhooks/paystack`; preserve the raw request body for signature validation.
8. Start with `npm start`.

## Routes
- `GET /health`
- `GET /payments/packages`
- `POST /payments/initialize` — authenticated; body `{ "packageId": "..." }`
- `GET /payments/history` — authenticated
- `POST /webhooks/paystack` — provider signature checked
- `GET /marketplace/products`
- `POST /marketplace/purchase` — authenticated; body `{ "productId": "...", "quantity": 1 }`

## Security behavior
- Checkout amounts are loaded from the database, not accepted from the browser.
- BTG is credited only after signed webhook and Paystack API verification.
- Reference, amount, currency, and provider status are checked.
- Webhook processing and wallet ledger credit are idempotent.
- Marketplace purchase, wallet debit, order creation, and stock decrement use a database transaction.
- Secrets remain server-side.

## Before production
Add your project-wide auth, CSRF/origin protection as applicable, API rate limiting, structured audit logging, Creator-only package/product management routes, provider reconciliation, refund workflow, and integration tests. Test in Paystack test mode first. The code does not claim refunds are automatically handled; refunds need a separately authorized workflow and ledger reversal.
