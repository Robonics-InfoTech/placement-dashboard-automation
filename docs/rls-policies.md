# Row Level Security (RLS) Policies

All portal pages use the publishable (anon) Supabase key together with the
signed-in user's JWT, so **RLS is the single source of truth for authorization**.
The service-role key is only used inside server actions / route handlers and
never reaches the browser.

## Helper functions

| Function | Returns | Notes |
| --- | --- | --- |
| `auth.uid()` | `uuid` | Supabase built-in |
| `public.current_user_college_id()` | `uuid` | `SECURITY DEFINER`; reads the caller's `users.college_id` |
| `public.current_user_role()` | `text` | `SECURITY DEFINER`; reads the caller's `users.role` |
| `public.current_user_is_college_admin(uuid)` | `boolean` | `SECURITY DEFINER`; true for `college_admin` / `placement_committee` of that college |
| `public.current_user_is_super_admin()` | `boolean` | `SECURITY DEFINER`; true for `super_admin` |

> **Why `SECURITY DEFINER`?** These helpers read `public.users`, which itself is
> protected by RLS. With `SECURITY INVOKER` Postgres re-applies the `users`
> policy inside the helper, which calls the helper again — producing
> `stack depth limit exceeded`. `SECURITY DEFINER` + a pinned `search_path`
> evaluates the lookup once with the function owner's rights.

## Table policies

### `users`
- **SELECT** — own row (`auth.uid() = id`), any row in the caller's college for
  college admins/committee, every row for super admins.
- **INSERT** — only `id = auth.uid()` (signup).
- **UPDATE** — own row only.

### `student_profiles`
- **SELECT** — own row, same-college rows, college admins/committee, super admins.
- **INSERT/UPDATE** — own row (`user_id = auth.uid()`), college admins for their college.

### `employer_profiles`
- **SELECT** — own row, verified employers, college admins for their college,
  super admins.
- **INSERT** — own row.
- **UPDATE** — own row or college admin.

### `jobs`
- **SELECT** — employer's own postings; college admins for their college;
  students only for `published/approved/active/closed` jobs in their college
  (or global `college_id IS NULL` jobs); super admins see all.
- **INSERT** — only for the employer that owns the profile.
- **UPDATE** — owning employer or college admin.

### `applications`
- **SELECT** — the student who applied, the employer owning the job, college
  admins/committee for the student's college, super admins.
- **INSERT** — only the student (`student_profiles.user_id = auth.uid()`).
- **UPDATE** — student or owning employer.

### `offers`
- **SELECT** — the student, the issuing employer, college admins/committee, super admins.
- **UPDATE** — the student (accept/decline) or issuing employer.

### `placement_drives`
- **SELECT** — owning employer, college admins, same-college students, super admins.
- **UPDATE** — owning employer.

### `placement_drives` / `drive_jobs`
- `drive_jobs` is readable by any signed-in user (it only contains links).

### `student_skills`
- Full CRUD for the owning student; read access for college admins/committee.

### `documents`
- **SELECT** — owner, college admins for the owner's college, super admins.
- **INSERT/UPDATE/DELETE** — owner only.

### `announcements`
- **SELECT** — announcements for the caller's college, target roles matching the
  caller's role, or all announcements for super admins.
- **ALL** — author or college admin.

### `feedback`
- **ALL** — owner; college admins can read feedback for their college.

### `colleges`
- **SELECT** — every authenticated user (needed for name joins).
- **ALL** — super admins.

## Storage (`storage.objects`)

Buckets: `documents`, `resumes`, `marksheets`, `certifications`,
`profile-photos`, `offer-letters`, `logos`.

- **SELECT** — any signed-in user (the app uses short-lived signed URLs).
- **INSERT/UPDATE/DELETE** — users may only write under a folder named after
  their own auth id; `profile-photos` additionally accepts the student's
  `student_profiles.id`.
- **offer-letters** — inserts allowed for authenticated users; the server route
  uploads with the service role.

## Verification

`scripts/rls-check.mjs` signs in as each demo role with the publishable key and
runs the same queries the pages run. A cross-tenant leak or a missing policy
shows up as an error or an unexpected row count.
