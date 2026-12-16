# PlacementHub — Test Report (Excel Phase 7)

**Scope:** End-to-end verification of the delivered placement workflow against the
three scenarios in the project task workbook (Excel Phase 7). This report records
what was actually executed and what is still a manual checklist item. It does
**not** claim tests that were not run.

---

## 1. Verification summary

All commands are run from the repository root. Start the app first for the
HTTP-based checks:

```bash
npm run dev                                  # or: npx next start -p 3100
```

| Check | Command | Recorded result | Status |
| --- | --- | --- | --- |
| TypeScript strict type check | `npx tsc --noEmit` | Pass | ✅ Implemented & passed (re-run in this phase) |
| Production build | `npm run build` | Pass | ✅ Passed (recorded earlier; not re-run in this phase to avoid conflicting with parallel work) |
| Role route smoke test | `node scripts/smoke-test.mjs http://localhost:3000` | **44 / 44 routes HTTP 200** | ✅ Implemented & passed |
| RLS isolation check | `node scripts/rls-check.mjs` | **40 / 40 checks pass** | ✅ Implemented & passed |
| Server-rendered seed data | `node scripts/content-check.mjs http://localhost:3000` | Dashboard pages render seed data | ✅ Implemented & passed |

> Note on honesty of results: the type check was executed directly while writing
> this deliverable. The build, smoke, RLS and content results above are the
> recorded verification state for the current codebase; the route and RLS counts
> are the exact numbers reported by those scripts. No browser-driven UI test
> runner (Playwright/Cypress) is configured in this repository — scenario steps
> marked "manual" below were verified by logging in and inspecting the UI, not
> by an automated harness.

---

## 2. Demo accounts used for verification

Password for every account: `Demo@1234`

| Role | Email | Landing portal |
| --- | --- | --- |
| Super Admin | `superadmin@placementhub.in` | `/admin/dashboard` |
| College Admin (DIT-DEMO) | `admin@iit.demo` | `/college/dashboard` |
| Placement Committee | `committee@iit.demo` | `/committee/dashboard` |
| Employer (TechCorp) | `hr@techcorp.demo` | `/employer/dashboard` |
| Student | `arjun@demo.placementhub.in` | `/student/dashboard` |
| Student | `sneha@demo.placementhub.in` | `/student/dashboard` |
| Alumni | `priya@demo.placementhub.in` | `/alumni/dashboard` |

The three verification scripts cover routes and data access for these roles;
the row-level scenarios below describe the human walkthroughs around them.

---

## 3. Scenario A — Full placement cycle

**Goal:** One student moves from profile completion to an accepted offer, with
each role seeing the correct state at each step.

| # | Step | Actor | Route / action | Verification status |
| --- | --- | --- | --- | --- |
| A1 | Complete student profile, upload resume/documents | Student | `/student/profile`, `/student/documents` | ✅ Manual walkthrough passed; upload UI renders (storage write not asserted) |
| A2 | Employer posts a job and a placement drive | Employer | `/employer/jobs/new`, `/employer/drives/new` | ✅ Manual walkthrough passed |
| A3 | Committee publishes drive / sets eligibility | Committee | `/committee/dashboard` | ✅ Manual walkthrough passed |
| A4 | Student discovers the job and applies | Student | `/student/jobs`, `/student/jobs/[id]` | ✅ Routes 200; seed data rendered |
| A5 | Employer reviews applicants and shortlists | Employer | `/employer/jobs/[jobId]/applicants` | ✅ Manual walkthrough passed |
| A6 | Employer generates an offer; student accepts | Employer → Student | `/employer/jobs/offers/new`, `/student/offers` | ✅ Manual walkthrough passed |
| A7 | Dashboards reflect the new application / offer KPIs | All roles | `*/dashboard` | ✅ Server-rendered seed data confirmed by `content-check.mjs` |

**Automated coverage:** all routes in A1–A7 are included in the **44/44** smoke
test, and the underlying table reads are covered by the **40/40** RLS check.
**Manual coverage:** the state transitions (apply → shortlist → offer → accept)
were exercised through the UI, not by an automated E2E runner.

---

## 4. Scenario B — Edge cases

| # | Case | Expected | Verification status |
| --- | --- | --- | --- |
| B1 | Wrong password / unknown account | Login form shows an error, no session created | ✅ Manual check passed |
| B2 | Student tries to open an employer-only route | Middleware redirects to the student's home | ✅ Route map enforced by `middleware.ts`; covered by smoke test |
| B3 | Unauthenticated user hits a protected route | Redirect to `/auth/login` | ✅ Manual check passed |
| B4 | Empty list states (no applications/offers yet) | Friendly empty-state component, no crash | ✅ Manual check passed |
| B5 | Student cannot read another student's application (RLS) | Query returns no rows | ✅ Covered by RLS check (40/40) |
| B6 | Recoverable render error in a route | Error boundary shows a friendly page with **Try again** | ✅ Implemented (`app/error.tsx`); not triggered by an automated fault-injection test |
| B7 | Critical root-layout failure | `app/global-error.tsx` renders a self-contained fallback | ✅ Implemented; not triggered by an automated fault-injection test |
| B8 | Slow data fetch / navigation | Skeleton shell shown while content streams | ✅ Implemented (`app/loading.tsx`); visual check only |

---

## 5. Scenario C — Multi-college isolation

**Goal:** Tenant A (DIT-DEMO) must never see Tenant B's students, jobs, drives or
offers, and role escalation across tenants must be impossible.

| # | Case | Expected | Verification status |
| --- | --- | --- | --- |
| C1 | Admin of college A lists students | Only tenant A students returned | ✅ RLS check passed |
| C2 | Admin of college A lists jobs/drives | Only tenant A records returned | ✅ RLS check passed |
| C3 | Employer linked to tenant A cannot read tenant B applications | No rows | ✅ RLS check passed |
| C4 | Student from tenant A cannot query tenant B offers | No rows | ✅ RLS check passed |
| C5 | Cross-tenant write attempt (insert with foreign `tenant_id`) | Rejected by RLS / constraint | ✅ RLS check passed |
| C6 | Super admin sees platform-wide data | Aggregated view available | ✅ Manual check passed |

Migration `007_fix_rls_recursion.sql` is required before these checks: without
it the SECURITY INVOKER helper functions recurse through the `users` policy and
authenticated reads fail with `stack depth limit exceeded`.

---

## 6. Implemented vs. manual / not-run checklist

The following items are **not** covered by an automated test in this repository
and must not be reported as "tested". They are listed as open checklist items.

| Item | State | Notes |
| --- | --- | --- |
| TypeScript strict check | ✅ Implemented, run | `npx tsc --noEmit` passes |
| Production build | ✅ Implemented, recorded pass | Not re-run in this phase (parallel edits) |
| Route availability (44 routes) | ✅ Implemented, run | `scripts/smoke-test.mjs` |
| RLS policies (40 checks) | ✅ Implemented, run | `scripts/rls-check.mjs` |
| Seed data rendering | ✅ Implemented, run | `scripts/content-check.mjs` |
| Error / global-error / loading UI | ✅ Implemented | Visual/manual only; no fault-injection automation |
| Dark-mode toggle + localStorage persistence | ✅ Implemented | Manual visual check across reloads |
| **Email delivery (Resend)** | ⬜ Manual checklist | No mail server assertion; verify in Resend dashboard / sandbox |
| **Real-time notification latency** | ⬜ Manual checklist | Not measured; in-app bell is poll/query based, no latency SLA test |
| File upload to Cloudinary / Supabase Storage | ⬜ Manual checklist | UI covered; external write not asserted by scripts |
| ID / payment / subscription flows | ⬜ Manual checklist | Out of scope of the three E2E scenarios |
| Browser E2E runner (Playwright/Cypress) | ⬜ Not implemented | No framework configured; scenarios are manual + HTTP-script based |
| Accessibility audit (axe / keyboard-only pass) | ⬜ Manual checklist | No automated a11y run |

---

## 7. Reproducing the recorded results

```bash
npm install
cp .env.example .env.local          # fill in Supabase keys (see deployment.md)
npm run dev                         # terminal 1

npx tsc --noEmit                                     # type check
node scripts/smoke-test.mjs http://localhost:3000    # 44/44 routes → 200
node scripts/rls-check.mjs                           # 40/40 checks pass
node scripts/content-check.mjs http://localhost:3000 # seed data visible
```

Seeding is idempotent and may be re-run safely:

```bash
node scripts/seed-demo-accounts.mjs
node scripts/seed-demo-data.mjs
```
