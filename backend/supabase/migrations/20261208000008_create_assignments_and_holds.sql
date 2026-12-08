-- =============================================================================
-- Migration: 20261208000008_create_assignments_and_holds.sql
-- Phase:     Phase 3 (Migration 002 of Phase 3; depends on 20261208000007)
-- Purpose:   Create `public.assignments` with 5-minute temporary acceptance holds,
--            atomic capacity reservation, expiration enforcement, and confirmation.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL UNIQUE REFERENCES public.applications(id) ON DELETE RESTRICT,
  job_role_id UUID NOT NULL REFERENCES public.job_roles(id) ON DELETE RESTRICT,
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE RESTRICT,
  worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE RESTRICT,
  recruiter_id UUID NOT NULL REFERENCES public.recruiters(id) ON DELETE RESTRICT,
  agreed_pay NUMERIC(10, 2) NOT NULL CHECK (agreed_pay >= 0),
  status TEXT NOT NULL DEFAULT 'awaiting_confirmation' CHECK (
    status IN (
      'awaiting_confirmation',
      'confirmed',
      'declined',
      'cancelled',
      'completed',
      'no_show',
      'expired'
    )
  ),
  hold_expires_at TIMESTAMPTZ NOT NULL,
  confirmed_at TIMESTAMPTZ,
  declined_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  worker_acknowledged_change_revision INTEGER NOT NULL DEFAULT 0,
  requires_change_acknowledgement BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.assignments IS
  'Worker shift assignments created when a recruiter approves an application (with a 5-minute acceptance hold).';

-- Prevent duplicate active/confirmed assignments for the same worker + job_role
CREATE UNIQUE INDEX IF NOT EXISTS idx_assignments_active_worker_role
  ON public.assignments (worker_id, job_role_id)
  WHERE status IN ('awaiting_confirmation', 'confirmed');

CREATE INDEX IF NOT EXISTS idx_assignments_worker_id
  ON public.assignments (worker_id, status);

CREATE INDEX IF NOT EXISTS idx_assignments_recruiter_id
  ON public.assignments (recruiter_id, status);

CREATE INDEX IF NOT EXISTS idx_assignments_event_id
  ON public.assignments (event_id, status);

CREATE INDEX IF NOT EXISTS idx_assignments_role_hold
  ON public.assignments (job_role_id, status, hold_expires_at);

CREATE OR REPLACE FUNCTION public.handle_assignments_before_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Assignment id cannot be modified.';
  END IF;
  IF NEW.worker_id IS DISTINCT FROM OLD.worker_id AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Assignment worker_id cannot be reassigned.';
  END IF;
  IF NEW.recruiter_id IS DISTINCT FROM OLD.recruiter_id AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Assignment recruiter_id cannot be reassigned.';
  END IF;
  IF NEW.agreed_pay IS DISTINCT FROM OLD.agreed_pay AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Assignment agreed_pay cannot be altered after creation.';
  END IF;

  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_assignments_before_update ON public.assignments;
CREATE TRIGGER trg_assignments_before_update
  BEFORE UPDATE ON public.assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_assignments_before_update();

-- Update vacancy counts helper to count active holds + confirmed assignments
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
    COUNT(asn.id) FILTER (
      WHERE asn.status = 'confirmed'
         OR (asn.status = 'awaiting_confirmation' AND asn.hold_expires_at > NOW())
    ) AS approved_count
  FROM public.job_roles AS jr
  JOIN public.events AS e ON e.id = jr.event_id
  LEFT JOIN public.assignments AS asn ON asn.job_role_id = jr.id
  WHERE jr.id = ANY(p_role_ids)
    AND (
      e.status = 'published'
      OR e.recruiter_id = auth.uid()
    )
  GROUP BY jr.id;
$$;
