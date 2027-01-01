# Production hardening runbook

Living checklist for keeping the live app healthy. Items marked **code-ready**
need only an account/key; no further development is required.

## 1. Transactional email (Resend)

Lead-rescue follow-ups, invoices and dunning emails go through
`src/lib/email.ts`. Without a provider they are only **logged to the console**
and `delivered: false` is returned — no email is actually sent.

To enable real delivery:

1. Create a [Resend](https://resend.com) account and verify your sending domain.
2. Create an API key.
3. Set these in **Vercel → Project → Settings → Environment Variables**
   (Production and Preview):
   - `EMAIL_PROVIDER=resend`
   - `RESEND_API_KEY=re_...`
4. In **Admin → Settings → Email**, enable email notifications and set the
   `from` address to an address on the verified domain.
5. Send a test from Admin → Settings and confirm the Resend dashboard shows
   a delivered message.

`sendEmail` already retries transient failures (429 / 5xx / network) up to
3 times with exponential backoff, and fails fast on permanent 4xx errors.

## 2. Error monitoring (Sentry)

1. Create a Sentry project for Next.js.
2. Copy the DSN into Vercel env vars as `SENTRY_DSN`.
3. Install and wire the SDK (one-time):
   ```bash
   bun add @sentry/nextjs
   bunx @sentry/wizard@latest -i nextjs
   ```
   The wizard creates `sentry.client.config.ts`, `sentry.server.config.ts`,
   `sentry.edge.config.ts` and updates `next.config.ts`.
4. Add `SENTRY_AUTH_TOKEN` (and `SENTRY_ORG`, `SENTRY_PROJECT`) in Vercel so
   source maps upload and stack traces are readable.
5. Trigger a test error and confirm it appears in Sentry with a release tag.

## 3. Uptime monitoring

The app exposes a health probe at `GET /api/health`:

- `200 { "ok": true, "database": "up", ... }` when the app can reach Postgres.
- `503 { "ok": false, "database": "down" }` otherwise.

Point a monitor (Better Stack, UptimeRobot, Vercel checks) at
`https://amigoaibot.vercel.app/api/health` every 1–5 minutes and alert to
email/Slack on non-200.

## 4. Database backups

The database is Neon Postgres.

- Confirm **Point-in-time restore** is enabled on the production branch and
  note the retention window.
- Enable a daily scheduled **branch backup** (Neon → Branches → Schedule) if
  the plan supports it.
- Do **not** point local development at the production branch. Create a Neon
  `dev` branch and use its connection string in local `.env`
  (`DATABASE_URL`). The sandbox currently shares the production database.
- Test a restore once into a throwaway branch to confirm the procedure works.

## 5. Rollback

Vercel keeps immutable deployments. To roll back production:
**Deployments → select a previous healthy build → ⋯ → Promote to Production**.
No git revert is needed for an emergency rollback; revert the commit afterwards
so `master` matches what is live.

## 6. Environment separation

| Env | Vercel project | Branch | `APP_ENV` |
|---|---|---|---|
| Production | `amigo-ai` | `master` | unset (production) |
| Staging | `amigo-ai-staging` | `staging` | `staging` |
| Local | — | feature branches | unset (development) |

`APP_ENV=staging` suppresses outbound email, blocks live Stripe keys, disables
cron and adds `noindex` headers. Never set it on production.

## 7. Stripe test vs live keys

| Environment | Key | Behaviour |
|---|---|---|
| Staging (`APP_ENV=staging`) | `sk_test_…` | ✅ test cards work, "Test mode" banner |
| Staging | `sk_live_…` | 🚫 blocked (`stripeLiveKeyBlocked`) |
| Production | `sk_live_…` | ✅ real cards only |
| Production | `sk_test_…` | ⚠️ test mode allowed by default; blocked only when `STRIPE_REQUIRE_LIVE=1` |

**Until your Stripe account is activated and live keys exist**, production runs
in test mode (clearly labelled). Do not set `STRIPE_REQUIRE_LIVE` yet. Once you
have live keys:

1. Set live keys in production and redeploy.
2. Set `STRIPE_REQUIRE_LIVE=1` so a test key can never slip into production.
3. Point the live webhook endpoint at `/api/stripe/webhook` and update
   `STRIPE_WEBHOOK_SECRET`.

Getting live keys: Stripe Dashboard → complete **Activate account** (business
details, bank account, tax) → toggle **Test mode off** → Developers → API keys.

Set `STRIPE_SECRET_KEY` / `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` to **test** keys
in the staging Vercel project, and **live** keys in production once available.
