# Handoff Notes — PlacementHub

Audience: the team taking over maintenance and the next phase of features.
Companion documents: `architecture.md`, `erd.md`, `api-design.md`,
`rls-policies.md`, `dashboard-kpis.md`, `test-report.md`, `deployment.md`.

---

## 1. What is implemented

- Multi-tenant Next.js 16 App Router app with Supabase Auth/Postgres/Storage/RLS.
- Role portals: super admin, college admin, placement committee, employer,
  student, alumni. Role → route mapping lives in `middleware.ts`.
- Placement lifecycle: jobs, drives, applications, shortlisting, offers,
  internship tracking, notifications, documents, profile.
- Design system driven by CSS custom properties in `app/globals.css` with a
  light theme and a GitHub-inspired dark theme; `lib/theme.tsx` persists the
  choice to `localStorage` (`placementhub-theme`) and sets `data-theme` on
  `<html>`. The toggle (`components/layout/ThemeToggle.tsx`) is mounted on the
  login, signup, landing and in-app header surfaces.
- Error boundaries (`app/error.tsx`, `app/global-error.tsx`) show friendly,
  non-technical UI with retry; `app/loading.tsx` provides a skeleton shell.
- Verification scripts: `smoke-test.mjs` (44 routes), `rls-check.mjs`
  (40 checks), `content-check.mjs` (seed data rendering).
- Migrations 001–007; 007 fixes RLS helper-function recursion. Seed scripts are
  idempotent.

---

## 2. Known limitations

- **No automated browser E2E suite.** Scenarios A/B/C in `test-report.md` are a
  mix of HTTP smoke checks and manual walkthroughs; there is no Playwright or
  Cypress runner.
- **Email delivery is not asserted by tests.** Resend is wired as the provider,
  but sending, deliverability and template rendering must be checked manually
  (sandbox/dashboard). See the open checklist in `test-report.md`.
- **Notification latency is not measured.** The in-app notification bell is
  query/poll based, not a measured real-time channel; no latency SLA test exists.
- **External storage writes are not verified by scripts.** Upload UI is covered
  by route checks; the actual Cloudinary/Supabase Storage write is not asserted.
- **Demo/seed data only.** The shipped dataset (DIT-DEMO, TechCorp, 7 demo
  accounts) is for evaluation; production needs real tenant onboarding.
- **Fault-injection untested.** Error and global-error boundaries are implemented
  but have not been triggered by an automated test.
- **RLS helper functions are SECURITY INVOKER.** They were corrected for
  recursion in 007, but any new helper must be reviewed for the same class of
  recursion; see `docs/rls-policies.md`.
- **Subscription/payment and ID-verification flows** are outside the three E2E
  scenarios and should be treated as not verified.

---

## 3. Suggested next features

1. **AI proctoring** for online assessments/interviews: webcam + tab-focus
   monitoring, anomaly flagging, and a review queue for the committee. Needs a
   consent/privacy design and a retention policy before launch.
2. **Video interviews**: async recorded Q&A and live scheduled interviews,
   with recording storage, rubric scoring and employer review. Reuses the
   existing Storage bucket patterns.
3. **Alumni network**: alumni mentorship matching, job referrals and an alumni
   directory with tenant-scoped visibility. The `alumni` role and dashboard
   route already exist, so this extends a known surface.
4. **Automated E2E test suite** (Playwright) covering scenarios A/B/C end to
   end, including login, role switching and cross-tenant assertions.
5. **Bulk import/export** (CSV) for students and drives, plus scheduled
   placement reports emailed to stakeholders.

---

## 4. Recommended optimizations

- **Performance**
  - Add database indexes on the hot tenant-scoped filters (`tenant_id`,
    `student_id`, `job_id`, `status`, `created_at`) and verify with
    `explain analyze` on the 40 RLS check queries.
  - Replace repeated per-row reads with a single select / join; paginate long
    applicant and job lists (cursor pagination) instead of loading all rows.
  - Use Next.js `loading.tsx` + streaming Server Components for the heaviest
    dashboards; memoize expensive KPI aggregations in Supabase views or
    materialized views refreshed on a schedule.
- **Correctness & security**
  - Convert RLS helper functions to `SECURITY DEFINER` with a fixed `search_path`
    where appropriate, or keep invoker functions but add regression tests for
    recursion.
  - Add a server-side action/route-layer authorization guard in addition to
    middleware, so a role check is never only client-side.
  - Validate all file uploads (type, size, virus scan) before exposing URLs.
- **Reliability & observability**
  - Add structured logging and error reporting (e.g. Sentry) so boundary errors
    from `error.tsx`/`global-error.tsx` are captured with a digest.
  - Add health checks and uptime monitoring for the production deployment;
    alert on failed smoke/RLS checks in CI.
  - Run migrations and the three verification scripts in CI before promotion.
- **Developer experience**
  - Add Playwright + seeded test DB for repeatable E2E runs.
  - Enforce `npx tsc --noEmit` and ESLint in pre-commit/CI.
  - Document every new env var and migration in `deployment.md` as part of the PR
    checklist.
