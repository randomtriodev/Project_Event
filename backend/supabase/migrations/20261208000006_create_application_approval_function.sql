-- =============================================================================
-- Migration: 20261208000006_create_application_approval_function.sql
-- Phase:     Phase 2 (Migration 005 of Phase 2; depends on migrations 002-005)
-- Purpose:   Provide atomic row-locked PostgreSQL functions for:
--            1. approve_job_application (prevents over-approval under concurrency)
--            2. reject_job_application (recruiter-only decision)
--            3. get_job_role_vacancy_counts (safe aggregate counts without leaking PII)
--            4. get_recruiter_applications (authorized non-sensitive applicant view)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Atomic application approval with `FOR UPDATE` row lock on `job_roles`
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.approve_job_application(p_application_id UUID)
RETURNS public.applications
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recruiter_id UUID;
  v_app public.applications%ROWTYPE;
  v_job_role_id UUID;
  v_event_recruiter_id UUID;
  v_event_status TEXT;
  v_required_workers INTEGER;
  v_approved_count INTEGER;
BEGIN
  v_recruiter_id := auth.uid();
  IF v_recruiter_id IS NULL OR NOT public.is_existing_recruiter(v_recruiter_id) THEN
    RAISE EXCEPTION 'Only authenticated recruiters can approve applications.';
  END IF;

  -- Locate application's job role and parent event ownership
  SELECT
    a.job_role_id,
    e.recruiter_id,
    e.status
  INTO
    v_job_role_id,
    v_event_recruiter_id,
    v_event_status
  FROM public.applications AS a
  JOIN public.job_roles AS jr ON jr.id = a.job_role_id
  JOIN public.events AS e ON e.id = jr.event_id
  WHERE a.id = p_application_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Application not found.';
  END IF;

  IF v_event_recruiter_id IS DISTINCT FROM v_recruiter_id THEN
    RAISE EXCEPTION 'Only the recruiter who owns this event can approve applications.';
  END IF;

  -- Lock the job role row first to serialize concurrent approvals for the same role
  SELECT jr.required_workers
  INTO v_required_workers
  FROM public.job_roles AS jr
  WHERE jr.id = v_job_role_id
  FOR UPDATE;

  -- Lock the application row and re-check status
  SELECT *
  INTO v_app
  FROM public.applications AS a
  WHERE a.id = p_application_id
  FOR UPDATE;

  IF v_event_status <> 'published' THEN
    RAISE EXCEPTION 'Applications can only be approved while the event is published.';
  END IF;

  IF v_app.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending applications can be approved (current status: %).', v_app.status;
  END IF;

  SELECT COUNT(*)
  INTO v_approved_count
  FROM public.applications AS a
  WHERE a.job_role_id = v_app.job_role_id
    AND a.status = 'approved';

  IF v_approved_count >= v_required_workers THEN
    RAISE EXCEPTION 'Vacancy limit reached: all % positions for this role are already approved.', v_required_workers;
  END IF;

  UPDATE public.applications
  SET
    status = 'approved',
    reviewed_at = NOW(),
    updated_at = NOW()
  WHERE id = p_application_id
  RETURNING * INTO v_app;

  RETURN v_app;
END;
$$;

REVOKE ALL ON FUNCTION public.approve_job_application(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.approve_job_application(UUID) TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. Recruiter-only atomic application rejection
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reject_job_application(p_application_id UUID)
RETURNS public.applications
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recruiter_id UUID;
  v_app public.applications%ROWTYPE;
  v_event_recruiter_id UUID;
BEGIN
  v_recruiter_id := auth.uid();
  IF v_recruiter_id IS NULL OR NOT public.is_existing_recruiter(v_recruiter_id) THEN
    RAISE EXCEPTION 'Only authenticated recruiters can reject applications.';
  END IF;

  SELECT
    e.recruiter_id
  INTO
    v_event_recruiter_id
  FROM public.applications AS a
  JOIN public.job_roles AS jr ON jr.id = a.job_role_id
  JOIN public.events AS e ON e.id = jr.event_id
  WHERE a.id = p_application_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Application not found.';
  END IF;

  IF v_event_recruiter_id IS DISTINCT FROM v_recruiter_id THEN
    RAISE EXCEPTION 'Only the recruiter who owns this event can reject applications.';
  END IF;

  SELECT *
  INTO v_app
  FROM public.applications AS a
  WHERE a.id = p_application_id
  FOR UPDATE;

  IF v_app.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending applications can be rejected (current status: %).', v_app.status;
  END IF;

  UPDATE public.applications
  SET
    status = 'rejected',
    reviewed_at = NOW(),
    updated_at = NOW()
  WHERE id = p_application_id
  RETURNING * INTO v_app;

  RETURN v_app;
END;
$$;

REVOKE ALL ON FUNCTION public.reject_job_application(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reject_job_application(UUID) TO authenticated;

-- -----------------------------------------------------------------------------
-- 3. Safe aggregate vacancy counts for job roles (exposes zero worker PII)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_job_role_vacancy_counts(p_role_ids UUID[])
RETURNS TABLE (
  job_role_id UUID,
  approved_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    jr.id AS job_role_id,
    COUNT(a.id) FILTER (WHERE a.status = 'approved') AS approved_count
  FROM public.job_roles AS jr
  JOIN public.events AS e ON e.id = jr.event_id
  LEFT JOIN public.applications AS a ON a.job_role_id = jr.id
  WHERE jr.id = ANY(p_role_ids)
    AND (
      e.status = 'published'
      OR e.recruiter_id = auth.uid()
    )
  GROUP BY jr.id;
$$;

REVOKE ALL ON FUNCTION public.get_job_role_vacancy_counts(UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_job_role_vacancy_counts(UUID[]) TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4. Recruiter applicant listing (returns only recruitment-safe worker fields)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_recruiter_applications(
  p_event_id UUID DEFAULT NULL,
  p_status TEXT DEFAULT NULL
)
RETURNS TABLE (
  application_id UUID,
  job_role_id UUID,
  role_title TEXT,
  required_workers INTEGER,
  pay_amount NUMERIC(10, 2),
  event_id UUID,
  event_name TEXT,
  event_date DATE,
  worker_id UUID,
  worker_name TEXT,
  worker_location TEXT,
  worker_age INTEGER,
  application_message TEXT,
  status TEXT,
  applied_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recruiter_id UUID;
BEGIN
  v_recruiter_id := auth.uid();
  IF v_recruiter_id IS NULL OR NOT public.is_existing_recruiter(v_recruiter_id) THEN
    RAISE EXCEPTION 'Only authenticated recruiters can view event applicants.';
  END IF;

  RETURN QUERY
  SELECT
    a.id AS application_id,
    jr.id AS job_role_id,
    jr.role_title,
    jr.required_workers,
    jr.pay_amount,
    e.id AS event_id,
    e.event_name,
    e.event_date,
    w.id AS worker_id,
    w.full_name AS worker_name,
    w.location AS worker_location,
    w.age AS worker_age,
    a.application_message,
    a.status,
    a.applied_at,
    a.reviewed_at
  FROM public.applications AS a
  JOIN public.job_roles AS jr ON jr.id = a.job_role_id
  JOIN public.events AS e ON e.id = jr.event_id
  JOIN public.workers AS w ON w.id = a.worker_id
  WHERE e.recruiter_id = v_recruiter_id
    AND (p_event_id IS NULL OR e.id = p_event_id)
    AND (p_status IS NULL OR a.status = p_status)
  ORDER BY jr.role_title ASC, a.applied_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_recruiter_applications(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_recruiter_applications(UUID, TEXT) TO authenticated;
