-- =============================================================================
-- 007_fix_rls_recursion.sql
--
-- The authenticated (anon key + user JWT) client is used by every portal page,
-- so RLS is load-bearing. Two problems were breaking all reads with
-- "stack depth limit exceeded":
--
--   1. public.current_user_college_id(), public.current_user_role() and
--      public.current_user_is_college_admin() were SECURITY INVOKER and query
--      public.users, which has its own policy that calls them again. Postgres
--      re-applies RLS inside the subquery => infinite recursion.
--   2. There was no SELECT policy on public.colleges at all, so the college
--      name lookups and the super-admin dashboard always returned 0 rows.
--
-- Fix: make the helpers SECURITY DEFINER (they only read the caller's own
-- row) with a pinned search_path, and add the missing policies. Also adds
-- read access for super_admin so the platform dashboard works with the
-- user-scoped client.
--
-- Idempotent: safe to run more than once.
-- =============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. SECURITY DEFINER helpers (bypass RLS inside the helper only)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.current_user_college_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT u.college_id
  FROM public.users u
  WHERE u.id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT u.role
  FROM public.users u
  WHERE u.id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.current_user_is_college_admin(p_college UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users u
    WHERE u.id = auth.uid()
      AND u.role IN ('college_admin', 'placement_committee')
      AND u.college_id = p_college
  );
$$;

CREATE OR REPLACE FUNCTION public.current_user_is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users u
    WHERE u.id = auth.uid()
      AND u.role = 'super_admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- 2. Let super admins read every tenant row (platform dashboard)
-- ---------------------------------------------------------------------------

ALTER TABLE public.users            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.placement_drives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.colleges         ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS users_select_super_admin ON public.users;
CREATE POLICY users_select_super_admin ON public.users
  FOR SELECT TO authenticated
  USING (public.current_user_is_super_admin());

DROP POLICY IF EXISTS student_profiles_select_super_admin ON public.student_profiles;
CREATE POLICY student_profiles_select_super_admin ON public.student_profiles
  FOR SELECT TO authenticated
  USING (public.current_user_is_super_admin());

DROP POLICY IF EXISTS employer_profiles_select_super_admin ON public.employer_profiles;
CREATE POLICY employer_profiles_select_super_admin ON public.employer_profiles
  FOR SELECT TO authenticated
  USING (public.current_user_is_super_admin());

DROP POLICY IF EXISTS jobs_select_super_admin ON public.jobs;
CREATE POLICY jobs_select_super_admin ON public.jobs
  FOR SELECT TO authenticated
  USING (public.current_user_is_super_admin());

DROP POLICY IF EXISTS applications_select_super_admin ON public.applications;
CREATE POLICY applications_select_super_admin ON public.applications
  FOR SELECT TO authenticated
  USING (public.current_user_is_super_admin());

DROP POLICY IF EXISTS offers_select_super_admin ON public.offers;
CREATE POLICY offers_select_super_admin ON public.offers
  FOR SELECT TO authenticated
  USING (public.current_user_is_super_admin());

DROP POLICY IF EXISTS placement_drives_select_super_admin ON public.placement_drives;
CREATE POLICY placement_drives_select_super_admin ON public.placement_drives
  FOR SELECT TO authenticated
  USING (public.current_user_is_super_admin());

-- ---------------------------------------------------------------------------
-- 3. Colleges are readable by every signed-in user (needed for name joins)
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS colleges_select_authenticated ON public.colleges;
CREATE POLICY colleges_select_authenticated ON public.colleges
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS colleges_manage_super_admin ON public.colleges;
CREATE POLICY colleges_manage_super_admin ON public.colleges
  FOR ALL TO authenticated
  USING (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());

-- ---------------------------------------------------------------------------
-- 4. Use the SECURITY DEFINER helper in the announcements policy instead of
--    an inline subquery against users.
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS announcements_select ON public.announcements;
CREATE POLICY announcements_select ON public.announcements
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_user_college_id()
    OR target_roles @> ARRAY[COALESCE(public.current_user_role(), 'student')]::TEXT[]
    OR public.current_user_is_super_admin()
  );

-- ---------------------------------------------------------------------------
-- 5. Keep policies from 006 consistent (recreate the ones that call helpers
--    so Postgres refreshes the cached plans).
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS users_select_own ON public.users;
CREATE POLICY users_select_own ON public.users
  FOR SELECT TO authenticated
  USING (auth.uid() = id OR public.current_user_is_college_admin(college_id));

DROP POLICY IF EXISTS student_profiles_select ON public.student_profiles;
CREATE POLICY student_profiles_select ON public.student_profiles
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.current_user_is_college_admin(college_id)
    OR college_id = public.current_user_college_id()
  );

DROP POLICY IF EXISTS employer_profiles_select_own ON public.employer_profiles;
CREATE POLICY employer_profiles_select_own ON public.employer_profiles
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR verified = true
    OR public.current_user_is_college_admin(college_id)
  );

DROP POLICY IF EXISTS jobs_select_own ON public.jobs;
CREATE POLICY jobs_select_own ON public.jobs
  FOR SELECT TO authenticated
  USING (
    employer_id IN (SELECT id FROM public.employer_profiles WHERE user_id = auth.uid())
    OR public.current_user_is_college_admin(college_id)
    OR (
      status IN ('published', 'approved', 'active', 'closed')
      AND (college_id IS NULL OR college_id = public.current_user_college_id())
    )
  );

DROP POLICY IF EXISTS placement_drives_select_own ON public.placement_drives;
CREATE POLICY placement_drives_select_own ON public.placement_drives
  FOR SELECT TO authenticated
  USING (
    employer_id IN (SELECT id FROM public.employer_profiles WHERE user_id = auth.uid())
    OR public.current_user_is_college_admin(college_id)
    OR college_id IS NULL
    OR college_id = public.current_user_college_id()
  );

-- ---------------------------------------------------------------------------
-- 6. Drive ↔ job links are safe to expose to any signed-in user
-- ---------------------------------------------------------------------------

ALTER TABLE public.drive_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS drive_jobs_select_authenticated ON public.drive_jobs;
CREATE POLICY drive_jobs_select_authenticated ON public.drive_jobs
  FOR SELECT TO authenticated
  USING (true);

-- ---------------------------------------------------------------------------
-- 7. Alumni job board is readable by signed-in users
-- ---------------------------------------------------------------------------

ALTER TABLE public.alumni_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS alumni_jobs_select_authenticated ON public.alumni_jobs;
CREATE POLICY alumni_jobs_select_authenticated ON public.alumni_jobs
  FOR SELECT TO authenticated
  USING (true);

-- ---------------------------------------------------------------------------
-- 8. Documents: students manage their own, admins can review their college's
-- ---------------------------------------------------------------------------

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS documents_select ON public.documents;
CREATE POLICY documents_select ON public.documents
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.current_user_is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = documents.user_id
        AND public.current_user_is_college_admin(u.college_id)
    )
  );

DROP POLICY IF EXISTS documents_insert_own ON public.documents;
CREATE POLICY documents_insert_own ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS documents_update_own ON public.documents;
CREATE POLICY documents_update_own ON public.documents
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS documents_delete_own ON public.documents;
CREATE POLICY documents_delete_own ON public.documents
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 9. Storage buckets + policies used by the document/profile uploaders
-- ---------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public)
VALUES
  ('documents', 'documents', false),
  ('resumes', 'resumes', false),
  ('marksheets', 'marksheets', false),
  ('certifications', 'certifications', false),
  ('profile-photos', 'profile-photos', false),
  ('offer-letters', 'offer-letters', false),
  ('logos', 'logos', true)
ON CONFLICT (id) DO NOTHING;

-- Read: any signed-in user may read the demo buckets.
DROP POLICY IF EXISTS demo_storage_read ON storage.objects;
CREATE POLICY demo_storage_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id IN (
      'documents', 'resumes', 'marksheets', 'certifications',
      'profile-photos', 'offer-letters', 'logos'
    )
  );

-- Write: users may only write inside a folder named after their own user id.
-- Profile photos are stored under the student_profiles.id folder instead.
DROP POLICY IF EXISTS demo_storage_insert_own ON storage.objects;
CREATE POLICY demo_storage_insert_own ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN (
      'documents', 'resumes', 'marksheets', 'certifications', 'profile-photos'
    )
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR (
        bucket_id = 'profile-photos'
        AND (storage.foldername(name))[1] IN (
          SELECT sp.id::text FROM public.student_profiles sp WHERE sp.user_id = auth.uid()
        )
      )
    )
  );

DROP POLICY IF EXISTS demo_storage_update_own ON storage.objects;
CREATE POLICY demo_storage_update_own ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id IN (
      'documents', 'resumes', 'marksheets', 'certifications', 'profile-photos'
    )
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR (
        bucket_id = 'profile-photos'
        AND (storage.foldername(name))[1] IN (
          SELECT sp.id::text FROM public.student_profiles sp WHERE sp.user_id = auth.uid()
        )
      )
    )
  );

DROP POLICY IF EXISTS demo_storage_delete_own ON storage.objects;
CREATE POLICY demo_storage_delete_own ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id IN (
      'documents', 'resumes', 'marksheets', 'certifications', 'profile-photos'
    )
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR (
        bucket_id = 'profile-photos'
        AND (storage.foldername(name))[1] IN (
          SELECT sp.id::text FROM public.student_profiles sp WHERE sp.user_id = auth.uid()
        )
      )
    )
  );

-- Employers upload offer letters server-side (service role), but the app also
-- creates signed URLs with the user client.
DROP POLICY IF EXISTS demo_storage_offer_letters_write ON storage.objects;
CREATE POLICY demo_storage_offer_letters_write ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'offer-letters');

COMMIT;
