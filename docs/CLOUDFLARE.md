# X-Coin on Cloudflare Workers

X-Coin runs on Cloudflare Workers through OpenNext (`@opennextjs/cloudflare` 1.6.x, the last line that
supports Next 14). Vercel keeps serving the live app until the Cloudflare copy passes its checks.

## Build and deploy
- `npm run cf:build` builds `.open-next/`. `npm run cf:deploy` deploys the `pflx-xcoin-app` Worker.
  `npm run cf:upload` uploads a preview version.
- Local test: test values in `.dev.vars` (ignored by git), then `npm run cf:dev`.
- Workers Builds (git): build `npx opennextjs-cloudflare build`, deploy `npx opennextjs-cloudflare deploy`,
  preview `npx opennextjs-cloudflare upload`. Build variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  and any other `NEXT_PUBLIC_*` the app needs (they are inlined at build time).
- `compatibility_date` stays at 2025-08-15: newer dates make OpenNext 1.6's handler fail on `process.chdir`.
  Moving to Next 15.5+ would allow current OpenNext and a current date.

## Scheduled job
`custom-worker.js` replaces the `vercel.json` cron: every 4 hours it POSTs `/api/scan-comms` with
`Authorization: Bearer <CRON_SECRET>` (what `/api/cron-scan` does on Vercel).

## Secrets (Worker > Settings > Variables and Secrets; never in git)
Needed for the student data lock: `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `PFLX_REQUIRE_SIGNIN` (leave unset until told),
`SUPABASE_URL`, `SUPABASE_ANON_KEY`.
Needed for features: `GEMINI_API_KEY` (AI task tools; use a NEW key), `ANTHROPIC_API_KEY`, `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID`,
`DISCORD_WEBHOOK_URL` (Discord posts; NEW link), `SLACK_BOT_TOKEN`, `SLACK_WEBHOOK_URL` (Slack; optional link), `RESEND_API_KEY`, `RESEND_FROM`, `RESEND_WEBHOOK_SECRET`, `EMAIL_INTERNAL_SECRET` (email),
`LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` (LinkedIn sign-in).

New Slack, Discord and Gemini keys: make each once, enter it on every Worker that uses it (and the Supabase relay for
Slack/Discord), test a post from each place, and only then cancel the old key.
