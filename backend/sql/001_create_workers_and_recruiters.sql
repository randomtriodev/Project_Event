-- =============================================================================
-- Reference SQL: 001_create_workers_and_recruiters.sql
-- Run this script in the Supabase Dashboard -> SQL Editor to create the
-- separate `workers` and `recruiters` tables, constraints, triggers, and RLS.
-- Matches backend/supabase/migrations/20261203000001_create_workers_and_recruiters.sql.
-- =============================================================================

-- Optional cleanup only if you previously ran an earlier `profiles` table setup:
-- DROP TABLE IF EXISTS public.profiles CASCADE;

-- -----------------------------------------------------------------------------
-- 1. Create `public.workers` table
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workers (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  age INTEGER NOT NULL,
  location TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT workers_full_name_length_chk
    CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 120),
  CONSTRAINT workers_email_unique
    UNIQUE (email),
  CONSTRAINT workers_email_format_chk
    CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
  CONSTRAINT workers_phone_format_chk
    CHECK (phone_number ~ '^\+?[1-9][0-9]{9,14}$'),
  CONSTRAINT workers_age_adult_chk
    CHECK (age >= 18 AND age <= 120),
  CONSTRAINT workers_location_length_chk
    CHECK (char_length(btrim(location)) BETWEEN 2 AND 160)
);

COMMENT ON TABLE public.workers IS
  'Registered Worker accounts for Event Staffing Marketplace. Passwords are never stored here; Supabase Auth manages credentials.';

CREATE INDEX IF NOT EXISTS idx_workers_location
  ON public.workers (location);

-- -----------------------------------------------------------------------------
-- 2. Create `public.recruiters` table
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.recruiters (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  age INTEGER NOT NULL,
  location TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT recruiters_full_name_length_chk
    CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 120),
  CONSTRAINT recruiters_email_unique
    UNIQUE (email),
  CONSTRAINT recruiters_email_format_chk
    CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
  CONSTRAINT recruiters_phone_format_chk
    CHECK (phone_number ~ '^\+?[1-9][0-9]{9,14}$'),
  CONSTRAINT recruiters_age_adult_chk
    CHECK (age >= 18 AND age <= 120),
  CONSTRAINT recruiters_location_length_chk
    CHECK (char_length(btrim(location)) BETWEEN 2 AND 160)
);

COMMENT ON TABLE public.recruiters IS
  'Registered Recruiter accounts for Event Staffing Marketplace. Passwords are never stored here; Supabase Auth manages credentials.';

CREATE INDEX IF NOT EXISTS idx_recruiters_location
  ON public.recruiters (location);

-- -----------------------------------------------------------------------------
-- 3. Cross-role exclusivity helpers (prevent a user from holding both roles)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_existing_worker(user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workers AS w WHERE w.id = user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.is_existing_recruiter(user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.recruiters AS r WHERE r.id = user_id
  );
$$;

REVOKE ALL ON FUNCTION public.is_existing_worker(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_existing_recruiter(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_existing_worker(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_existing_recruiter(UUID) TO authenticated;

-- -----------------------------------------------------------------------------
-- 4. Triggers for mutual role exclusivity & immutable identity columns
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_worker_if_recruiter()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.recruiters WHERE id = NEW.id) THEN
    RAISE EXCEPTION 'This account is already registered as a recruiter and cannot also register as a worker.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_recruiter_if_worker()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.workers WHERE id = NEW.id) THEN
    RAISE EXCEPTION 'This account is already registered as a worker and cannot also register as a recruiter.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_account_before_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Account id cannot be modified.';
  END IF;

  IF NEW.email IS DISTINCT FROM OLD.email AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Account email cannot be changed directly.';
  END IF;

  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_workers_before_insert ON public.workers;
CREATE TRIGGER trg_workers_before_insert
  BEFORE INSERT ON public.workers
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_worker_if_recruiter();

DROP TRIGGER IF EXISTS trg_recruiters_before_insert ON public.recruiters;
CREATE TRIGGER trg_recruiters_before_insert
  BEFORE INSERT ON public.recruiters
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_recruiter_if_worker();

DROP TRIGGER IF EXISTS trg_workers_before_update ON public.workers;
CREATE TRIGGER trg_workers_before_update
  BEFORE UPDATE ON public.workers
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_account_before_update();

DROP TRIGGER IF EXISTS trg_recruiters_before_update ON public.recruiters;
CREATE TRIGGER trg_recruiters_before_update
  BEFORE UPDATE ON public.recruiters
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_account_before_update();

-- -----------------------------------------------------------------------------
-- 5. Enable and enforce Row Level Security (RLS) on both tables
-- -----------------------------------------------------------------------------
ALTER TABLE public.workers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workers FORCE ROW LEVEL SECURITY;

ALTER TABLE public.recruiters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recruiters FORCE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 6. Column-level permissions (no anon access, immutable id/email/created_at)
-- -----------------------------------------------------------------------------
REVOKE ALL ON public.workers FROM anon;
REVOKE ALL ON public.workers FROM authenticated;
GRANT SELECT, INSERT ON public.workers TO authenticated;
GRANT UPDATE (full_name, phone_number, age, location) ON public.workers TO authenticated;

REVOKE ALL ON public.recruiters FROM anon;
REVOKE ALL ON public.recruiters FROM authenticated;
GRANT SELECT, INSERT ON public.recruiters TO authenticated;
GRANT UPDATE (full_name, phone_number, age, location) ON public.recruiters TO authenticated;

-- -----------------------------------------------------------------------------
-- 7. Row Level Security Policies — `public.workers`
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Workers can read own record" ON public.workers;
CREATE POLICY "Workers can read own record"
  ON public.workers
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Workers can create own record" ON public.workers;
CREATE POLICY "Workers can create own record"
  ON public.workers
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = id
    AND lower(btrim(email)) = lower(coalesce(auth.jwt() ->> 'email', ''))
    AND NOT public.is_existing_recruiter(auth.uid())
  );

DROP POLICY IF EXISTS "Workers can update own permitted fields" ON public.workers;
CREATE POLICY "Workers can update own permitted fields"
  ON public.workers
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- -----------------------------------------------------------------------------
-- 8. Row Level Security Policies — `public.recruiters`
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Recruiters can read own record" ON public.recruiters;
CREATE POLICY "Recruiters can read own record"
  ON public.recruiters
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Recruiters can create own record" ON public.recruiters;
CREATE POLICY "Recruiters can create own record"
  ON public.recruiters
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = id
    AND lower(btrim(email)) = lower(coalesce(auth.jwt() ->> 'email', ''))
    AND NOT public.is_existing_worker(auth.uid())
  );

DROP POLICY IF EXISTS "Recruiters can update own permitted fields" ON public.recruiters;
CREATE POLICY "Recruiters can update own permitted fields"
  ON public.recruiters
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);
