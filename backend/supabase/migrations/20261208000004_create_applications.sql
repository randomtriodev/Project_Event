-- =============================================================================
-- Migration: 20261208000004_create_applications.sql
-- Phase:     Phase 2 (Migration 003 of Phase 2; depends on 20261208000003_create_job_roles.sql)
-- Purpose:   Create `public.applications` table tracking worker applications,
--            uniqueness constraint, indexes, and capacity-protection triggers.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_role_id UUID NOT NULL REFERENCES public.job_roles(id) ON DELETE RESTRICT,
  worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE RESTRICT,
  application_message TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT applications_message_length_chk
    CHECK (application_message IS NULL OR char_length(application_message) <= 500),
  CONSTRAINT applications_status_allowed_chk
    CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn')),
  CONSTRAINT applications_unique_worker_role
    UNIQUE (job_role_id, worker_id)
);

COMMENT ON TABLE public.applications IS
  'Worker applications for event job roles. ON DELETE RESTRICT preserves historical records.';

CREATE INDEX IF NOT EXISTS idx_applications_job_role_id
  ON public.applications (job_role_id);

CREATE INDEX IF NOT EXISTS idx_applications_worker_id
  ON public.applications (worker_id);

CREATE INDEX IF NOT EXISTS idx_applications_status
  ON public.applications (status);

CREATE INDEX IF NOT EXISTS idx_applications_role_status
  ON public.applications (job_role_id, status);

-- Prevent reducing job_roles.required_workers below existing approved applications
CREATE OR REPLACE FUNCTION public.prevent_unsafe_worker_capacity_reduction()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_approved_count INTEGER;
BEGIN
  IF NEW.required_workers < OLD.required_workers THEN
    SELECT COUNT(*)
    INTO v_approved_count
    FROM public.applications
    WHERE job_role_id = OLD.id
      AND status = 'approved';

    IF NEW.required_workers < v_approved_count THEN
      RAISE EXCEPTION 'Cannot reduce required_workers below already approved count (%).', v_approved_count;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_job_roles_capacity_guard ON public.job_roles;
CREATE TRIGGER trg_job_roles_capacity_guard
  BEFORE UPDATE OF required_workers ON public.job_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_unsafe_worker_capacity_reduction();

-- Protect immutable columns on applications
CREATE OR REPLACE FUNCTION public.handle_applications_before_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Application id cannot be modified.';
  END IF;

  IF NEW.job_role_id IS DISTINCT FROM OLD.job_role_id AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Application job_role_id cannot be modified.';
  END IF;

  IF NEW.worker_id IS DISTINCT FROM OLD.worker_id AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Application worker_id cannot be modified.';
  END IF;

  IF NEW.applied_at IS DISTINCT FROM OLD.applied_at AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Application applied_at cannot be modified.';
  END IF;

  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_applications_before_update ON public.applications;
CREATE TRIGGER trg_applications_before_update
  BEFORE UPDATE ON public.applications
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_applications_before_update();
