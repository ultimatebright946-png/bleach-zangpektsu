# BYROXIA TECHNOLOGY — THE NARRATOR (BLEACH) | Combined Monorepo

This archive combines the five supplied phase ZIPs into one repository layout. Phase 2's foundation is used as the base; Phase 3 payment files, Phase 4 dashboard/RBAC files, and Phase 5 RPG engine are merged into it.

## Project layout
- `apps/byroxia-website/` — Byroxia company website
- `apps/narrator-website/` — The Narrator Bleach RPG website
- `apps/backend-api/` — shared account/auth API and mounted Paystack + marketplace routes
- `apps/backend-api/src/payment-module/` — nested CommonJS payment routes/services
- `apps/dashboard/` — Creator/moderator dashboard UI scaffold
- `apps/backend-rbac/` — moderator permission scaffold
- `apps/rpg-engine/` — Bleach progression, combat, quests, Zanpakuto engine and tests
- `apps/narrator-bot/` — bot integration README/scaffold from the original foundation
- `packages/database/schema.sql` and `packages/database/migrations/` — database schema and ordered migrations
- `infrastructure/` — Docker compose foundation

## Windows setup
Install Node.js 20+ and PostgreSQL (or create a Neon database).

From the extracted `byroxia-build` directory:
1. Copy `apps/backend-api/.env.example` to `apps/backend-api/.env`.
2. Set `DATABASE_URL`, a random `JWT_SECRET` of 32+ characters, `CORS_ORIGIN`, and Paystack secret/public keys. Never commit `.env`.
3. Install and test:
   `npm install`
   `npm test`
4. Apply SQL files in order:
   `packages/database/schema.sql`
   then migrations `001`, `003`, `004`, `005` in numerical order (also retained beside their original app modules).
   (Migration 002 was not present in the supplied phase archives.)
5. Start the API:
   `npm run dev:api`
6. In another terminal start the dashboard:
   `npm run dev:dashboard`
7. Open both static websites by serving their folders with a static server, or deploy them separately.

## Payment integration notes
The payment and marketplace routers are mounted under `/api/payments`, `/api/marketplace`, and `/api/webhooks/paystack`. The webhook raw-body parser is mounted before JSON parsing. Paystack credentials and a public webhook URL are required. Use HTTPS in production.

BTG payment/marketplace accounting uses the separate `btg_wallets` + `btg_transactions` ledger; the original Phase 2 `wallets` ledger remains the account-wallet/Creator-adjustment ledger. Seed payment packages and marketplace products through trusted admin SQL/API operations before checkout is available.

## Important completeness notice
This is a consolidated **development foundation**, not a fully finished production platform. The supplied files do not contain a complete live Baileys WhatsApp bot implementation, complete connected dashboard APIs, work-to-earn/reward review system, referrals, membership/royalty fulfillment, complete moderation action handlers, or fully wired website authentication/payment forms. The dashboard includes scaffold/placeholder views. The RPG engine is a package and has not yet been wired into WhatsApp commands or the website character API. Do not advertise these unfinished parts as live.

Before production: audit SQL migration compatibility against a fresh database, test Paystack webhooks end-to-end in test mode, configure creator identity securely, add email verification/password recovery, secure cookie/session strategy, implement and audit moderator scopes, and add backup/restore monitoring.


## BTG bank transfer details (provided by the project owner)

- 10,000 BTG = ₦4,000 (₦0.40 per BTG)
- Account number: 3007701298
- Account name: Benjamin Ojnugwa Bright Moniepint
- Bot command: `.btg` or `.btg <amount>`
- Bank-transfer top-ups are **manual review only**; do not promise automatic wallet credit until a verified payment workflow is connected.
- Canonical values: `packages/config/btg.json`.
