# Byroxia deployment handoff

## What this file prepares
- Vercel project settings for the company site, The Narrator site, and dashboard.
- Render Blueprint for the Node API with a health check and secret placeholders.
- This does **not** publish to your accounts automatically: Vercel/Render require your own login and approval.

## Vercel: deploy each frontend
Run these from the extracted `byroxia-build` folder in Windows CMD (one site at a time):

### Byroxia company website
```cmd
cd apps\byroxia-website
npx vercel --prod
```
Project name: `byroxia-technology`; framework: Other; build command: leave blank; output directory: `.`.

### The Narrator website
Open a new CMD in `byroxia-build` then run:
```cmd
cd apps\narrator-website
npx vercel --prod
```
Project name: `the-narrator-bleach`; framework: Other; build command: leave blank; output directory: `.`.

### Dashboard frontend (scaffold only)
```cmd
cd apps\dashboard
npx vercel --prod
```
Project name: `byroxia-control-dashboard`; framework Vite; build command `npm run build`; output directory `dist`.

If prompted to log in: run `npx vercel login` and finish browser authentication.

## Render API
1. Push this prepared project to a private GitHub repository you control.
2. In Render, create a Blueprint and select that repository; Render reads `render.yaml`.
3. Set `DATABASE_URL` to your Neon PostgreSQL connection string. Use the pooled connection string if your provider recommends it.
4. Set `CORS_ORIGIN` to the exact deployed frontend origins, comma-separated only if the code supports it. Confirm allowed-origin logic before enabling payment.
5. Add Paystack keys only in Render Environment settings. Use test keys first. Never put secret keys in frontend env vars, commits, or chat.
6. Health test: open `/health` on the Render API URL; expected JSON has `ok: true`.

## Database
Apply `packages/database/schema.sql`, then migrations `001`, `003`, `004`, `005` in order to a fresh Neon database. Review/test SQL first; migration 002 is absent from the supplied archives. Keep a backup before applying to an existing database.

## Production blockers to resolve before taking payments
The combined archive is a foundation: bot adapter is a README scaffold, dashboard views are not fully API-connected, and auth/payment workflows require end-to-end tests. Do not announce live wallets, real-money checkout, or WhatsApp game features until those are implemented and verified.
