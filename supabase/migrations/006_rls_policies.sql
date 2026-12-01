-- =============================================================================
-- 006_rls_policies.sql
--
-- The browser (anon) Supabase client is used by the student portal, so RLS is
-- load-bearing. The original policies had two problems:
--   1. no SELECT policy on `jobs` / `placement_drives` for students, so job
--      listings were always empty;
--   2. applications/offers policies compared `student_profiles.id` against
--      `student_profiles.user_id`, so students could never see their own rows.
--
-- This migration replaces the affected policies with correct, tenant-aware
-- ones. It is idempotent (DROP POLICY IF EXISTS + CREATE POLICY).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Helper: is the current user a college admin of `p_college`?
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_is_college_admin(p_college UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = auth.uid()
      AND u.role IN ('college_admin', 'placement_committee')
      AND u.college_id = p_college
  );
$$;

-- ---------------------------------------------------------------------------
-- users
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS users_select_own ON public.users;
CREATE POLICY users_select_own ON public.users
  FOR SELECT TO authenticated
  USING (auth.uid() = id OR public.current_user_is_college_admin(college_id));

DROP POLICY IF EXISTS users_update_own ON public.users;
CREATE POLICY users_update_own ON public.users
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS users_insert_own ON public.users;
CREATE POLICY users_insert_own ON public.users
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

-- ---------------------------------------------------------------------------
-- student_profiles
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS student_profiles_same_college_select ON public.student_profiles;
DROP POLICY IF EXISTS student_profiles_select ON public.student_profiles;
CREATE POLICY student_profiles_select ON public.student_profiles
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.current_user_is_college_admin(college_id)
    OR college_id = public.current_user_college_id()
  );

DROP POLICY IF EXISTS student_profiles_insert_own ON public.student_profiles;
CREATE POLICY student_profiles_insert_own ON public.student_profiles
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS student_profiles_update_own ON public.student_profiles;
CREATE POLICY student_profiles_update_own ON public.student_profiles
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.current_user_is_college_admin(college_id))
  WITH CHECK (user_id = auth.uid() OR public.current_user_is_college_admin(college_id));

-- ---------------------------------------------------------------------------
-- employer_profiles
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS employer_profiles_select_own ON public.employer_profiles;
CREATE POLICY employer_profiles_select_own ON public.employer_profiles
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR verified = true
    OR public.current_user_is_college_admin(college_id)
  );

DROP POLICY IF EXISTS employer_profiles_insert_own ON public.employer_profiles;
CREATE POLICY employer_profiles_insert_own ON public.employer_profiles
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS employer_profiles_update_own ON public.employer_profiles;
CREATE POLICY employer_profiles_update_own ON public.employer_profiles
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.current_user_is_college_admin(college_id))
  WITH CHECK (user_id = auth.uid() OR public.current_user_is_college_admin(college_id));

-- ---------------------------------------------------------------------------
-- jobs
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS jobs_select_own ON public.jobs;
CREATE POLICY jobs_select_own ON public.jobs
  FOR SELECT TO authenticated
  USING (
    -- employers see their own postings
    employer_id IN (SELECT id FROM public.employer_profiles WHERE user_id = auth.uid())
    -- college admins see everything for their college
    OR public.current_user_is_college_admin(college_id)
    -- students see open postings for their college (or global ones)
    OR (
      status IN ('published', 'approved', 'active', 'closed')
      AND (college_id IS NULL OR college_id = public.current_user_college_id())
    )
  );

DROP POLICY IF EXISTS jobs_update_own ON public.jobs;
CREATE POLICY jobs_update_own ON public.jobs
  FOR UPDATE TO authenticated
  USING (
    employer_id IN (SELECT id FROM public.employer_profiles WHERE user_id = auth.uid())
    OR public.current_user_is_college_admin(college_id)
  )
  WITH CHECK (
    employer_id IN (SELECT id FROM public.employer_profiles WHERE user_id = auth.uid())
    OR public.current_user_is_college_admin(college_id)
  );

DROP POLICY IF EXISTS jobs_insert_own ON public.jobs;
CREATE POLICY jobs_insert_own ON public.jobs
  FOR INSERT TO authenticated
  WITH CHECK (employer_id IN (SELECT id FROM public.employer_profiles WHERE user_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- applications
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS applications_select ON public.applications;
CREATE POLICY applications_select ON public.applications
  FOR SELECT TO authenticated
  USING (
    -- the student who applied
    EXISTS (
      SELECT 1 FROM public.student_profiles sp
      WHERE sp.id = applications.student_id AND sp.user_id = auth.uid()
    )
    -- the employer who owns the job
    OR EXISTS (
      SELECT 1 FROM public.jobs j
      JOIN public.employer_profiles ep ON ep.id = j.employer_id
      WHERE j.id = applications.job_id AND ep.user_id = auth.uid()
    )
    -- college admins / committee for that college
    OR EXISTS (
      SELECT 1 FROM public.student_profiles sp
      WHERE sp.id = applications.student_id
        AND public.current_user_is_college_admin(sp.college_id)
    )
  );

DROP POLICY IF EXISTS applications_insert_own ON public.applications;
CREATE POLICY applications_insert_own ON public.applications
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.student_profiles sp
      WHERE sp.id = applications.student_id AND sp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS applications_update ON public.applications;
CREATE POLICY applications_update ON public.applications
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.student_profiles sp
      WHERE sp.id = applications.student_id AND sp.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.jobs j
      JOIN public.employer_profiles ep ON ep.id = j.employer_id
      WHERE j.id = applications.job_id AND ep.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- offers
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS offers_select ON public.offers;
CREATE POLICY offers_select ON public.offers
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.student_profiles sp
      WHERE sp.id = offers.student_id AND sp.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.employer_profiles ep
      WHERE ep.id = offers.employer_id AND ep.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.student_profiles sp
      WHERE sp.id = offers.student_id
        AND public.current_user_is_college_admin(sp.college_id)
    )
  );

DROP POLICY IF EXISTS offers_update ON public.offers;
CREATE POLICY offers_update ON public.offers
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.student_profiles sp
      WHERE sp.id = offers.student_id AND sp.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.employer_profiles ep
      WHERE ep.id = offers.employer_id AND ep.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- placement_drives
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS placement_drives_select_own ON public.placement_drives;
CREATE POLICY placement_drives_select_own ON public.placement_drives
  FOR SELECT TO authenticated
  USING (
    employer_id IN (SELECT id FROM public.employer_profiles WHERE user_id = auth.uid())
    OR public.current_user_is_college_admin(college_id)
    OR college_id IS NULL
    OR college_id = public.current_user_college_id()
  );

DROP POLICY IF EXISTS placement_drives_update_own ON public.placement_drives;
CREATE POLICY placement_drives_update_own ON public.placement_drives
  FOR UPDATE TO authenticated
  USING (employer_id IN (SELECT id FROM public.employer_profiles WHERE user_id = auth.uid()))
  WITH CHECK (employer_id IN (SELECT id FROM public.employer_profiles WHERE user_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- student_skills
-- ---------------------------------------------------------------------------
ALTER TABLE public.student_skills ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS student_skills_select ON public.student_skills;
CREATE POLICY student_skills_select ON public.student_skills
  FOR SELECT TO authenticated
  USING (
    student_id IN (SELECT id FROM public.student_profiles WHERE user_id = auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.student_profiles sp
      WHERE sp.id = student_skills.student_id
        AND public.current_user_is_college_admin(sp.college_id)
    )
  );

DROP POLICY IF EXISTS student_skills_all_own ON public.student_skills;
CREATE POLICY student_skills_all_own ON public.student_skills
  FOR ALL TO authenticated
  USING (student_id IN (SELECT id FROM public.student_profiles WHERE user_id = auth.uid()))
  WITH CHECK (student_id IN (SELECT id FROM public.student_profiles WHERE user_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- announcements
-- ---------------------------------------------------------------------------
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS announcements_select ON public.announcements;
CREATE POLICY announcements_select ON public.announcements
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_user_college_id()
    OR target_roles @> ARRAY[
      COALESCE((SELECT role FROM public.users WHERE id = auth.uid()), 'student')
    ]::TEXT[]
  );

DROP POLICY IF EXISTS announcements_manage ON public.announcements;
CREATE POLICY announcements_manage ON public.announcements
  FOR ALL TO authenticated
  USING (author_id = auth.uid() OR public.current_user_is_college_admin(tenant_id))
  WITH CHECK (author_id = auth.uid() OR public.current_user_is_college_admin(tenant_id));

-- ---------------------------------------------------------------------------
-- feedback
-- ---------------------------------------------------------------------------
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS feedback_own ON public.feedback;
CREATE POLICY feedback_own ON public.feedback
  FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.current_user_is_college_admin(tenant_id))
  WITH CHECK (user_id = auth.uid());

-- Done.
