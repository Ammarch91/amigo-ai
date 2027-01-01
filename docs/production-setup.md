# Production setup

Everything here is optional for local development but required for a healthy
production deployment. Values are read from the environment — never commit real
ones.

## 1. Environment variables

Set these in the hosting provider (Vercel → Settings → Environment Variables)
and redeploy after any change.

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres connection string. |
| `BETTER_AUTH_SECRET` | yes | Signs sessions, verification tokens and unsubscribe links. Rotating it invalidates existing 2FA secrets. |
| `BETTER_AUTH_URL` | yes | Canonical public URL, e.g. `https://amigoaibot.vercel.app`. Without it, links inside emails fall back to `NEXT_PUBLIC_APP_URL`. |
| `CRON_SECRET` | recommended | Shared secret for `/api/cron/lead-rescue`. |
| `EMAIL_PROVIDER`, `RESEND_API_KEY` | recommended | Real email delivery. Without them every email is logged to the server console and the app never claims it was sent. |
| `REQUIRE_EMAIL_VERIFICATION` | optional | `true` blocks sign-in until the address is confirmed. Only enable once email delivery works. |

`bun run typecheck` and `bun run lint` should stay green before deploying.

### `CRON_SECRET` gotcha

Paste the value with **no leading or trailing whitespace**. A trailing newline
makes the build fail with `[INVALID_CRON_SECRET]`, which in practice shows up as
`/widget.js` and `/embed/<id>` returning 404 while `/` still works. Fix it by
deleting the variable, re-adding it cleanly, and redeploying.

## 2. Scheduling Lead Rescue

`vercel.json` runs the scheduler once a day (`0 14 * * *`) because Vercel Hobby
rejects more frequent cron jobs. For an hourly tick, enable the bundled GitHub
Actions workflow instead:

1. Repository → Settings → Secrets and variables → Actions.
2. Add secret `CRON_SECRET` (same value as the deployment env var).
3. Add variable `APP_URL` (e.g. `https://amigoaibot.vercel.app`).
4. Run the workflow once manually (`workflow_dispatch`) to confirm it returns 2xx.

`.github/workflows/lead-rescue-cron.yml` skips itself while either value is
missing. Overlapping ticks are safe — sends are idempotent.

## 3. Email verification and 2FA

- Verification emails are sent on sign-up. The link hits
  `/api/auth/verify-email` and returns the customer to
  `/dashboard/settings`, where the security card shows the status.
- Enforcement is opt-in through `REQUIRE_EMAIL_VERIFICATION=true`.
- Two-factor authentication (TOTP apps plus single-use backup codes) is
  per-user: Dashboard → Account settings → Security. No environment setup is
  needed, but the server clock must be accurate.

## 4. Custom (white-label) domains

1. Dashboard → Workspace → Domain: enter `chat.yourbrand.com` and save.
2. Add a `CNAME` record for that host pointing at the deployment host.
3. Add the `TXT` record shown in the form (`_amigo-verify.<domain>` with the
   `amigo-verify=…` value) and press **Verify domain**.
4. Once verified, visitors who open `https://chat.yourbrand.com/` land on the
   workspace's chat with no `/a/<id>` in the address bar. A workspace with one
   published assistant opens it directly; with several, visitors get a branded
   chooser. Removing the domain from the same form tears the mapping down.

Routing lives in `src/proxy.ts`: hosts that are not the app itself are rewritten
to `/domains/<host>`, which performs the verified-domain lookup. Both the
`www.` and apex spellings are accepted for a verified domain. Only the site
root is rewritten — every other path (embed script, API routes, deep links)
passes straight through.

## 5. CI and smoke checks

`.github/workflows/ci.yml` runs on every push and pull request:

- `bun run typecheck`, `bun run lint`, `bun test tests/` (unit + logic tests).

The `smoke` job is opt-in. Set these repository **variables**
(Settings → Secrets and variables → Actions → Variables):

| Variable | Purpose |
| --- | --- |
| `E2E_BASE_URL` | Deployment URL to smoke test, e.g. `https://amigoaibot.vercel.app`. The job is skipped while unset. |
| `E2E_PROJECT_ID` | Optional published assistant id checked at `/embed/<id>` and through `/api/widget/config`. |

`bun run test:e2e` hits the deployment over HTTP (no browser download): home,
pricing and sign-in pages, `widget.js`, widget config and ingest validation,
unknown custom domain 404, legacy redirects, and — when `E2E_PROD=1` — that the
scheduler rejects unauthenticated calls.

