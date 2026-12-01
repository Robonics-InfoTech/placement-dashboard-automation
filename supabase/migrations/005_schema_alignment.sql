-- =============================================================================
-- 005_schema_alignment.sql
--
-- Reconciles the database with what the application actually reads/writes.
--
-- Migrations 001-003 trimmed several "add-on" columns; the employer portal,
-- student portal and admin panel still use them. This migration restores the
-- superset in an idempotent, non-destructive way so that:
--   * a brand-new project (dump + 001..005) has every column the app needs
--   * an existing project can be upgraded in place without data loss
--
-- Every statement is guarded, so running it twice is safe.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. jobs — richer posting fields used by the employer portal
-- ---------------------------------------------------------------------------
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS college_id       UUID REFERENCES public.colleges(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS ctc_min          NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS ctc_max          NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS openings         INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS selection_rounds JSONB   NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.jobs
  DROP CONSTRAINT IF EXISTS jobs_status_check;

ALTER TABLE public.jobs
  ADD CONSTRAINT jobs_status_check
  CHECK (status IN ('draft','pending','approved','published','active','closed','rejected','cancelled'));

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public'
      AND tablename='jobs' AND indexname='idx_jobs_college') THEN
    CREATE INDEX idx_jobs_college ON public.jobs(college_id);
  END IF;
END $$;


-- ---------------------------------------------------------------------------
-- 2. placement_drives — scheduling fields used by the employer portal
-- ---------------------------------------------------------------------------
ALTER TABLE public.placement_drives
  ADD COLUMN IF NOT EXISTS college_id       UUID REFERENCES public.colleges(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS rounds_schedule  JSONB,
  ADD COLUMN IF NOT EXISTS max_students     INTEGER;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public'
      AND tablename='placement_drives' AND indexname='idx_placement_drives_college') THEN
    CREATE INDEX idx_placement_drives_college ON public.placement_drives(college_id);
  END IF;
END $$;


-- ---------------------------------------------------------------------------
-- 3. applications — per-round tracking used by the employer applicants screen
-- ---------------------------------------------------------------------------
ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS current_round    INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

ALTER TABLE public.applications
  DROP CONSTRAINT IF EXISTS applications_application_status_check;

ALTER TABLE public.applications
  ADD CONSTRAINT applications_application_status_check
  CHECK (application_status IN (
    'applied','shortlisted','assessment','interview','selected','rejected','withdrawn',
    -- granular round flow used by the employer applicants board
    'round_1','round_2','round_3','round_4',
    'offer_extended','offer_accepted','offer_declined'
  ));


-- ---------------------------------------------------------------------------
-- 4. offers — offer letter / bond metadata used by the employer portal
-- ---------------------------------------------------------------------------
ALTER TABLE public.offers
  ADD COLUMN IF NOT EXISTS role_confirmed    TEXT,
  ADD COLUMN IF NOT EXISTS location          TEXT,
  ADD COLUMN IF NOT EXISTS bond_clause       TEXT,
  ADD COLUMN IF NOT EXISTS offer_letter_path TEXT;

ALTER TABLE public.offers
  DROP CONSTRAINT IF EXISTS offers_offer_status_check;

ALTER TABLE public.offers
  ADD CONSTRAINT offers_offer_status_check
  CHECK (offer_status IN ('issued','accepted','declined','expired','withdrawn','pending','released'));


-- ---------------------------------------------------------------------------
-- 5. notifications — deep link back into the app
-- ---------------------------------------------------------------------------
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS link TEXT;

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS action_url TEXT;


-- ---------------------------------------------------------------------------
-- 6. audit_logs — transition logging used by employer/admin actions
-- ---------------------------------------------------------------------------
ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS from_status TEXT,
  ADD COLUMN IF NOT EXISTS to_status   TEXT,
  ADD COLUMN IF NOT EXISTS notes       TEXT;


-- ---------------------------------------------------------------------------
-- 7. employer_profiles — explicit college link used by tenant scoping
-- ---------------------------------------------------------------------------
ALTER TABLE public.employer_profiles
  ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES public.colleges(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public'
      AND tablename='employer_profiles' AND indexname='idx_employer_profiles_college') THEN
    CREATE INDEX idx_employer_profiles_college ON public.employer_profiles(college_id);
  END IF;
END $$;

-- Keep college_id in sync with tenant_id (004 adds tenant_id) when feasible.
UPDATE public.employer_profiles
   SET college_id = tenant_id
 WHERE college_id IS NULL AND tenant_id IS NOT NULL;


-- ---------------------------------------------------------------------------
-- 8. student_profiles — explicit tenant alias used by some queries
-- ---------------------------------------------------------------------------
ALTER TABLE public.student_profiles
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.colleges(id) ON DELETE SET NULL;

UPDATE public.student_profiles
   SET tenant_id = college_id
 WHERE tenant_id IS NULL AND college_id IS NOT NULL;


-- ---------------------------------------------------------------------------
-- 9. jobs — keep college_id aligned with the owning employer, when known
-- ---------------------------------------------------------------------------
UPDATE public.jobs j
   SET college_id = e.college_id
  FROM public.employer_profiles e
 WHERE j.college_id IS NULL
   AND j.employer_id = e.id
   AND e.college_id IS NOT NULL;


-- ---------------------------------------------------------------------------
-- 10. Storage bucket for resumes / offer letters / logos
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('documents', 'documents', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('resumes', 'resumes', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('logos', 'logos', true)
ON CONFLICT (id) DO NOTHING;

-- Done.
