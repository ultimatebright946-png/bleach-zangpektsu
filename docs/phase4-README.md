# Byroxia × The Narrator — Phase 4: Creator & Moderator Dashboard

This phase adds a protected dashboard UI and a backend RBAC starter module.
It is an integration module, not a complete merged production deployment.

## Contents
- `apps/dashboard/`: responsive React/Vite dashboard shell
- `apps/backend-rbac/`: Express RBAC middleware, routes, and SQL migration
- `docs/INTEGRATION.md`: how to connect this to the existing backend
- `.env.example`: configuration placeholders

## Important integration note
The middleware expects an authenticated request to provide `req.user.id` and `req.user.role`.
Connect it to the authentication middleware from your existing backend before exposing these routes.
Do not rely on frontend route hiding as security.

## Run dashboard
```bash
cd apps/dashboard
npm install
npm run dev
```

Set `VITE_API_BASE_URL` in `.env` to your backend URL.

## Apply migration
Run `apps/backend-rbac/migrations/004_moderation_rbac.sql` against your PostgreSQL database.
Review naming and adapt it to your existing schema before production use.

## Status
Dashboard UI and RBAC starter routes are implemented. Real user, payment, report, and support data will appear only after connecting the routes to your existing database/services.
