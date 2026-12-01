# GitHub + Render deployment

This monorepo contains the Byroxia and The Narrator static websites, dashboard source, API scaffold, Bleach RPG engine, and the latest available Bleach WhatsApp bot project. It is not yet a verified production integration: the API/dashboard/wallet/RPG and bot player-sync still need end-to-end tests before real payments or user accounts are enabled.

## 1. Push this folder to GitHub (Windows CMD)

Run from the extracted `byroxia-build` folder. Replace the repository URL if you want a different repository. This sequence initializes a clean local Git history and force-pushes the folder to the selected repo, replacing its current `main` branch contents. Only do that if replacing the repo is intended.

```bat
git init
git branch -M main
git add .
git commit -m "Deploy Byroxia and The Narrator Bleach platform"
git remote add origin https://github.com/ultimatebright946-png/narrator.git
git push -u origin main --force
```

If `origin` already exists, use `git remote set-url origin https://github.com/ultimatebright946-png/narrator.git` instead of `git remote add origin`.

## 2. Create Render services

1. Sign in to Render and connect GitHub.
2. Select **New > Blueprint** and choose this repository.
3. Render reads `render.yaml`; review the five services before applying.
4. Fill every `sync: false` environment variable in each service's Environment page.
5. For the bot, set `NEON_DATABASE_URL` to the Neon PostgreSQL connection string to enable its cloud backup. Set `PAIRING_NUMBER` and `OWNER_NUMBER` in international format without `+` or spaces. Set `PUBLIC_URL` to the bot web service URL.
6. Do not put YouTube cookies, payment secrets, bot auth files, or `.env` in GitHub.

## Persistence and costs

Render's free web services have ephemeral filesystems and may sleep. WhatsApp session persistence requires the bot's Neon backup to be configured and tested, or a paid persistent disk mounted at `/var/data`. Do not assume a free deploy will keep a local WhatsApp session after redeploy.

## Deployment scope

Render can host the sites, API, and bot service from this Blueprint. GitHub stores the source. This deployment does not itself provision Neon, configure Paystack, verify payments, or make the unfinished dashboard-to-API integration production-safe. Test those separately before accepting money.
