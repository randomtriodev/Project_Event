-- =============================================================================
-- Migration: 20261208000009_create_attendance_and_qr_tokens.sql
-- Phase:     Phase 3 (Migration 003 of Phase 3; depends on 20261208000008)
-- Purpose:   Create attendance records, event-specific QR check-in tokens,
--            and anti-replay token use tracking.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.event_checkin_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  recruiter_id UUID NOT NULL REFERENCES public.recruiters(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  short_code TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_event_checkin_tokens_event_expires
  ON public.event_checkin_tokens (event_id, expires_at DESC);

CREATE TABLE IF NOT EXISTS public.attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL UNIQUE REFERENCES public.assignments(id) ON DELETE RESTRICT,
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE RESTRICT,
  job_role_id UUID NOT NULL REFERENCES public.job_roles(id) ON DELETE RESTRICT,
  worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'checked_in', 'present', 'absent', 'completed')
  ),
  check_in_method TEXT CHECK (check_in_method IN ('qr', 'manual', 'recruiter')),
  checked_in_at TIMESTAMPTZ,
  checked_out_at TIMESTAMPTZ,
  marked_by_recruiter_id UUID REFERENCES public.recruiters(id),
  correction_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attendance_event_id
  ON public.attendance_records (event_id, status);

CREATE INDEX IF NOT EXISTS idx_attendance_worker_id
  ON public.attendance_records (worker_id, status);

CREATE TABLE IF NOT EXISTS public.checkin_token_uses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_id UUID NOT NULL REFERENCES public.event_checkin_tokens(id) ON DELETE CASCADE,
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE CASCADE,
  used_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT checkin_token_uses_unique_assignment UNIQUE (token_id, assignment_id)
);

CREATE OR REPLACE FUNCTION public.handle_attendance_before_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Attendance id cannot be modified.';
  END IF;
  IF NEW.assignment_id IS DISTINCT FROM OLD.assignment_id THEN
    RAISE EXCEPTION 'Attendance assignment_id cannot be modified.';
  END IF;
  IF NEW.worker_id IS DISTINCT FROM OLD.worker_id THEN
    RAISE EXCEPTION 'Attendance worker_id cannot be modified.';
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_attendance_before_update ON public.attendance_records;
CREATE TRIGGER trg_attendance_before_update
  BEFORE UPDATE ON public.attendance_records
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_attendance_before_update();
