-- =============================================================================
-- Migration: 20261208000005_add_marketplace_rls.sql
-- Phase:     Phase 2 (Migration 004 of Phase 2; depends on migrations 002-004)
-- Purpose:   Enable Row Level Security (RLS), column grants, and safe read/write
--            policies on `events`, `job_roles`, and `applications`.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Enable & enforce RLS on all Phase 2 tables
-- -----------------------------------------------------------------------------
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events FORCE ROW LEVEL SECURITY;

ALTER TABLE public.job_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_roles FORCE ROW LEVEL SECURITY;

ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications FORCE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 2. Table & column privileges
-- -----------------------------------------------------------------------------
REVOKE ALL ON public.events FROM anon, authenticated;
GRANT SELECT ON public.events TO anon, authenticated;
GRANT INSERT ON public.events TO authenticated;
GRANT UPDATE (
  event_name,
  description,
  event_category,
  venue_name,
  address,
  city,
  district,
  state,
  latitude,
  longitude,
  event_date,
  start_time,
  end_time,
  event_image_path,
  status
) ON public.events TO authenticated;

REVOKE ALL ON public.job_roles FROM anon, authenticated;
GRANT SELECT ON public.job_roles TO anon, authenticated;
GRANT INSERT, DELETE ON public.job_roles TO authenticated;
GRANT UPDATE (
  role_title,
  role_description,
  required_workers,
  pay_amount,
  skills_required
) ON public.job_roles TO authenticated;

REVOKE ALL ON public.applications FROM anon, authenticated;
GRANT SELECT, INSERT ON public.applications TO authenticated;
GRANT UPDATE (status) ON public.applications TO authenticated;

-- -----------------------------------------------------------------------------
-- 3. `public.events` RLS Policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Published events are readable" ON public.events;
CREATE POLICY "Published events are readable"
  ON public.events
  FOR SELECT
  TO anon, authenticated
  USING (status = 'published');

DROP POLICY IF EXISTS "Recruiters can read own events" ON public.events;
CREATE POLICY "Recruiters can read own events"
  ON public.events
  FOR SELECT
  TO authenticated
  USING (
    recruiter_id = auth.uid()
    AND public.is_existing_recruiter(auth.uid())
  );

DROP POLICY IF EXISTS "Recruiters can create own events" ON public.events;
CREATE POLICY "Recruiters can create own events"
  ON public.events
  FOR INSERT
  TO authenticated
  WITH CHECK (
    recruiter_id = auth.uid()
    AND public.is_existing_recruiter(auth.uid())
    AND status IN ('draft', 'published')
  );

DROP POLICY IF EXISTS "Recruiters can update own events" ON public.events;
CREATE POLICY "Recruiters can update own events"
  ON public.events
  FOR UPDATE
  TO authenticated
  USING (
    recruiter_id = auth.uid()
    AND public.is_existing_recruiter(auth.uid())
  )
  WITH CHECK (
    recruiter_id = auth.uid()
    AND public.is_existing_recruiter(auth.uid())
  );

-- -----------------------------------------------------------------------------
-- 4. `public.job_roles` RLS Policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Roles for published events are readable" ON public.job_roles;
CREATE POLICY "Roles for published events are readable"
  ON public.job_roles
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.events AS e
      WHERE e.id = event_id
        AND e.status = 'published'
    )
  );

DROP POLICY IF EXISTS "Recruiters can read own event roles" ON public.job_roles;
CREATE POLICY "Recruiters can read own event roles"
  ON public.job_roles
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.events AS e
      WHERE e.id = event_id
        AND e.recruiter_id = auth.uid()
        AND public.is_existing_recruiter(auth.uid())
    )
  );

DROP POLICY IF EXISTS "Recruiters can insert roles for own events" ON public.job_roles;
CREATE POLICY "Recruiters can insert roles for own events"
  ON public.job_roles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.events AS e
      WHERE e.id = event_id
        AND e.recruiter_id = auth.uid()
        AND public.is_existing_recruiter(auth.uid())
        AND e.status IN ('draft', 'published')
    )
  );

DROP POLICY IF EXISTS "Recruiters can update roles for own events" ON public.job_roles;
CREATE POLICY "Recruiters can update roles for own events"
  ON public.job_roles
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.events AS e
      WHERE e.id = event_id
        AND e.recruiter_id = auth.uid()
        AND public.is_existing_recruiter(auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.events AS e
      WHERE e.id = event_id
        AND e.recruiter_id = auth.uid()
        AND public.is_existing_recruiter(auth.uid())
    )
  );

DROP POLICY IF EXISTS "Recruiters can delete unused roles for own events" ON public.job_roles;
CREATE POLICY "Recruiters can delete unused roles for own events"
  ON public.job_roles
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.events AS e
      WHERE e.id = event_id
        AND e.recruiter_id = auth.uid()
        AND public.is_existing_recruiter(auth.uid())
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.applications AS a
      WHERE a.job_role_id = id
    )
  );

-- -----------------------------------------------------------------------------
-- 5. `public.applications` RLS Policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Workers can read own applications" ON public.applications;
CREATE POLICY "Workers can read own applications"
  ON public.applications
  FOR SELECT
  TO authenticated
  USING (
    worker_id = auth.uid()
    AND public.is_existing_worker(auth.uid())
  );

DROP POLICY IF EXISTS "Recruiters can read applications for own events" ON public.applications;
CREATE POLICY "Recruiters can read applications for own events"
  ON public.applications
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.job_roles AS jr
      JOIN public.events AS e ON e.id = jr.event_id
      WHERE jr.id = job_role_id
        AND e.recruiter_id = auth.uid()
        AND public.is_existing_recruiter(auth.uid())
    )
  );

DROP POLICY IF EXISTS "Workers can apply to open published roles" ON public.applications;
CREATE POLICY "Workers can apply to open published roles"
  ON public.applications
  FOR INSERT
  TO authenticated
  WITH CHECK (
    worker_id = auth.uid()
    AND public.is_existing_worker(auth.uid())
    AND status = 'pending'
    AND EXISTS (
      SELECT 1
      FROM public.job_roles AS jr
      JOIN public.events AS e ON e.id = jr.event_id
      WHERE jr.id = job_role_id
        AND e.status = 'published'
        AND e.event_date >= CURRENT_DATE
    )
  );

-- Workers may only transition their own `pending` application to `withdrawn`.
-- Approvals and rejections MUST go through the atomic PostgreSQL RPC functions.
DROP POLICY IF EXISTS "Workers can withdraw own pending applications" ON public.applications;
CREATE POLICY "Workers can withdraw own pending applications"
  ON public.applications
  FOR UPDATE
  TO authenticated
  USING (
    worker_id = auth.uid()
    AND public.is_existing_worker(auth.uid())
    AND status = 'pending'
  )
  WITH CHECK (
    worker_id = auth.uid()
    AND public.is_existing_worker(auth.uid())
    AND status = 'withdrawn'
  );
