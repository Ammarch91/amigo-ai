# Staging environment

Production (`amigoaibot.vercel.app`) and this development sandbox currently use
the **same Neon database**, so a mistake while developing can change live data.
Staging fixes that by giving you a second Vercel project pointed at a separate
Neon branch.

Nothing here touches the production database: a Neon branch is a copy-on-write
snapshot, created and deleted without locking or writing to its parent.

## Architecture

| Layer | Production | Staging |
| --- | --- | --- |
| Vercel project | existing | new project, Production Branch = `staging` |
| Git branch | `master` | `staging` (PRs land here first) |
| Database | Neon default branch | Neon branch `staging` |
| Public URL | `https://amigoaibot.vercel.app` | `https://<staging-project>.vercel.app` |

## 1. Create the staging database

1. Neon console → your project → **Branches** → **New branch**.
2. Name it `staging`, parent = the branch production uses (usually `main`).
3. Copy the **pooled** connection string for that branch.

Apply migrations to the staging branch only:

```bash
DATABASE_URL='<staging-connection-string>' bun run db:migrate
```

The branch starts as an exact copy, including real customers and leads. If that
is not acceptable, create a blank database instead, run the same migration
command, and create the admin account with `bun run admin:setup`.

## 2. Create the Vercel project

1. Vercel → **Add New Project** → same repository.
2. Set **Production Branch** to `staging` (Project → Settings → Git).
3. Add the environment variables below to **Production** for that project.

| Variable | Staging value |
| --- | --- |
| `APP_ENV` | `staging` |
| `DATABASE_URL` | Neon `staging` branch (pooled) |
| `BETTER_AUTH_SECRET` | **new** value (`openssl rand -base64 32`) |
| `BETTER_AUTH_URL` | the staging URL |
| `NEXT_PUBLIC_APP_URL` | the staging URL |
| `AI_API_KEY` / `AI_BASE_URL` / `AI_MODEL` | may be shared, but expect shared rate limits |
| `RESEND_API_KEY` | **leave unset** (emails are logged instead) |
| `CRON_SECRET` | **leave unset** |
| `LEAD_RESCUE_WEBHOOK_SECRET` | **leave unset** |
| `LEAD_RESCUE_INBOUND_DOMAIN` | **leave unset** — otherwise real replies route to staging |
| `STRIPE_SECRET_KEY` / `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | **test-mode** keys (`sk_test_` / `pk_test_`) |
| `STRIPE_WEBHOOK_SECRET` | the staging endpoint's own signing secret, if you test billing |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | omit, or a separate OAuth client with the staging redirect URI |
| `REQUIRE_EMAIL_VERIFICATION` | unset, unless you configure email on staging |

## 3. What staging disables automatically

`APP_ENV=staging` switches on guards in code, so a copied database cannot cause
real-world side effects:

| Behaviour | Guard |
| --- | --- |
| Lead Rescue scheduler (`/api/cron/lead-rescue`) | Returns `403`, even with the secret. `vercel.json` crons run on the staging project too, so this matters. |
| Lead Rescue follow-ups | Marked `simulated` with "Staging environment: outbound email is suppressed." |
| Transactional email (`sendEmail`) | Logged to the server console, never sent through Resend. |
| Gmail sending (`sendGmail`) | Throws "Gmail delivery is disabled" so no message leaves the copied workspace. |
| Stripe checkout / card setup | Refuses a **live** secret key; test keys still work. |
| Search engines | `robots.txt` disallows everything and every response carries `X-Robots-Tag: noindex, nofollow`. |

Production is unchanged: with `APP_ENV` unset on a production build the app
behaves exactly as before.

## 4. Workflow

1. Branch from `master`, open a PR against `staging`. Merging deploys staging.
2. Verify on staging, including `BASE_URL=<staging-url> E2E_PROD=1 bun run test:e2e`.
3. Merge `staging` into `master` to deploy production.
4. Apply migrations to production **before** the production deploy that needs
   them: `DATABASE_URL='<prod-url>' bun run db:migrate`.

## 5. Refreshing staging data

A branch is a point-in-time copy. To pull current production data again:

```bash
neonctl branches reset staging --parent main --project-id <project-id>
```

or use **Reset from parent** in the Neon console, then rerun the migration
command above. Reset discards staging writes only.

## 6. Optional: separate local development

Point `.env` at a third Neon branch (`dev`) to stop local work from touching
production data. Create it the same way, run `bun run db:migrate`, and keep the
production connection string out of the sandbox.
