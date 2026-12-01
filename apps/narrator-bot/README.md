# THE NARRATOR — BLEACH: SOUL SOCIETY

A Bleach-inspired WhatsApp RPG and website. The bot persona is **The Narrator**; the owner is **The Creator**. The player-facing world is Soul Society: Soul Reapers, factions, Zanpakuto, Reiatsu, Shikai, Bankai, Hogyoku Fragments and Bankai Battles.

## Bleach gameplay
- 12 Bleach factions and their specialties/abilities.
- Soul profile, Soul Rank, Reiatsu and Reiatsu Points (RP).
- Zanpakuto mastery, Shikai release and Bankai progression.
- Turn-based Bankai Battles: `.duel`, `.accept`, `.attack`, `.defend`, `.skill`, `.shikai`, `.bankai`, `.battle`, `.forfeit`.
- Hogyoku Fragment collection with a global cap of 20.
- Creator-only faction, RP and fragment tools.
- Group onboarding presents faction, Zanpakuto, Reiatsu and Bleach rank.
- Bleach-themed responsive web skin and navigation.

## Compatibility
The project keeps legacy internal module names and database fields to protect existing saves and avoid breaking deployment. Some secondary RPG features still use the prior engine under the hood. The visible menus, onboarding, Narrator context, player HUD and web styling are now Bleach-themed. Do not delete the persistent database or WhatsApp authentication when deploying.

## Setup
Copy `.env.example` to `.env`, add credentials privately, run `npm install`, then `npm start`. See `DEPLOY.md` for Docker/Render. Never commit `.env`, cookies, WhatsApp auth, database credentials or API keys.
