-- =============================================================================
-- Migration: 20261208000003_create_job_roles.sql
-- Phase:     Phase 2 (Migration 002 of Phase 2; depends on 20261208000002_create_events.sql)
-- Purpose:   Create `public.job_roles` table storing staffing requirements per event.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.job_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  role_title TEXT NOT NULL,
  role_description TEXT,
  required_workers INTEGER NOT NULL,
  pay_amount NUMERIC(10, 2) NOT NULL,
  skills_required TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT job_roles_title_length_chk
    CHECK (char_length(btrim(role_title)) BETWEEN 2 AND 120),
  CONSTRAINT job_roles_required_workers_positive_chk
    CHECK (required_workers > 0 AND required_workers <= 10000),
  CONSTRAINT job_roles_pay_amount_non_negative_chk
    CHECK (pay_amount >= 0)
);

COMMENT ON TABLE public.job_roles IS
  'Individual staffing roles belonging to an event (e.g., Serving Staff, Decoration Workers).';

CREATE INDEX IF NOT EXISTS idx_job_roles_event_id
  ON public.job_roles (event_id);

CREATE INDEX IF NOT EXISTS idx_job_roles_pay_amount
  ON public.job_roles (pay_amount);

-- Trigger: prevent changing parent event_id and keep updated_at current
CREATE OR REPLACE FUNCTION public.handle_job_roles_before_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Job role id cannot be modified.';
  END IF;

  IF NEW.event_id IS DISTINCT FROM OLD.event_id AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Job role cannot be moved to a different event.';
  END IF;

  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_job_roles_before_update ON public.job_roles;
CREATE TRIGGER trg_job_roles_before_update
  BEFORE UPDATE ON public.job_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_job_roles_before_update();
