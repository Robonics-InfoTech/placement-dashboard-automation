# Deployment Runbook (one page)

PlacementHub = Next.js 16 App Router on Vercel + Supabase (Postgres, Auth,
Storage, RLS). Keep this page open during a release.

---

## 1. Prerequisites

- Supabase project (Postgres) with the service-role key available.
- Vercel project connected to the Git repository (`main` → production).
- Node 20+ locally; `npm install` completed.

---

## 2. Environment variables

Copy the template and fill values locally:

```bash
cp .env.example .env.local
```

| Variable | Used for |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL (browser + server) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon key (browser + server, RLS-enforced) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only admin writes / seed scripts — **never** expose to the browser |
| `RESEND_API_KEY` | Transactional email |
| `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` / `CLOUDINARY_CLOUD_NAME` | Image/document uploads |
| `NEXT_PUBLIC_APP_URL` | Canonical app URL (links in emails, redirects) |

In **Vercel → Project → Settings → Environment Variables**, add the same keys
for `Production`, `Preview` and `Development` as appropriate. Only variables
prefixed `NEXT_PUBLIC_` are available client-side.

---

## 3. Apply migrations (in order)

Run in the Supabase SQL editor, or with the linked CLI (`supabase db push`).
**Order matters** — 007 must be last.

```text
supabase/migrations/001_employer_portal.sql
supabase/migrations/002_employer_portal_addon.sql
supabase/migrations/003_drop_addon_columns.sql
supabase/migrations/004_platform_roles_and_tenancy.sql
supabase/migrations/005_schema_alignment.sql      # missing columns + storage buckets
supabase/migrations/006_rls_policies.sql          # portal RLS
supabase/migrations/007_fix_rls_recursion.sql     # fixes O(n) policy recursion + buckets
```

> Without 007, SECURITY INVOKER helper functions recurse through the `users`
> RLS policy and authenticated reads fail with `stack depth limit exceeded`.

---

## 4. Seed demo data (idempotent)

```bash
node scripts/seed-demo-accounts.mjs   # creates 7 demo auth users, password Demo@1234
node scripts/seed-demo-data.mjs       # repairs tenant links + DIT-DEMO dataset
```

Both scripts are safe to re-run; they upsert rather than duplicate.

---

## 5. Deploy to Vercel

1. Merge `dev` → `main` (no direct commits to `main`).
2. Vercel auto-builds `main`. Verify env vars from step 2 are present.
3. Confirm build command `npm run build` succeeds and the deployment is `Ready`.
4. Smoke-test production:
   ```bash
   node scripts/smoke-test.mjs https://<your-deployment>.vercel.app
   node scripts/rls-check.mjs
   node scripts/content-check.mjs https://<your-deployment>.vercel.app
   ```
5. Log in with a demo account and spot-check one full placement cycle.

---

## 6. Rollback procedure

**Application rollback (Vercel):**

1. Vercel → Deployments → find the last known-good deployment → `…` →
   **Promote to Production**. This is instant and does not touch the database.
2. Or revert the offending commit on `main` and let Vercel rebuild.

**Database rollback (Supabase):**

1. Never delete a migration file. Write a compensating forward migration that
   reverses the change (e.g. `008_rollback_<change>.sql`) and apply it via the
   SQL editor. This preserves the migration history.
2. For accidental data changes, restore from a Supabase PITR backup (the repo
   includes a `*.backup.gz` cluster dump for reference) or re-run the idempotent
   seed scripts to repair demo data.
3. Re-run `node scripts/rls-check.mjs` after any schema/RLS rollback.

> Order of rollback: promote the old app first, then repair the schema. A new app
> version expects the new schema; the old version may not.

---

## 7. Adding a migration

1. Create `supabase/migrations/00N_<descriptive_name>.sql` (next number).
2. Keep it **forward-only, idempotent where possible** (`create table if not
   exists`, `add column if not exists`, guarded policy drops).
3. If it touches RLS helper functions, check for recursion and re-run
   `node scripts/rls-check.mjs`.
4. Apply locally (`supabase db push` or SQL editor), verify, then commit and
   deploy. Append it to the ordered list in section 3 and in `README.md`.

---

## 8. Adding an environment variable

1. Add a default/placeholder to `.env.example` (no real secrets) and document it
   in the table in section 2.
2. If it must reach the browser, prefix `NEXT_PUBLIC_`.
3. Add the real value to Vercel (Production/Preview/Development), and to any
   colleague's `.env.local`.
4. Redeploy/restart so the new variable is picked up; verify with a login and a
   route smoke test.

---

## 9. Post-deploy checklist

- [ ] 44/44 routes return 200
- [ ] 40/40 RLS checks pass
- [ ] Seed data visible on dashboards
- [ ] Login works for all 7 demo roles
- [ ] Dark-mode toggle persists across reload
- [ ] Error/loading states render correctly
- [ ] Email delivery verified manually (Resend dashboard)
