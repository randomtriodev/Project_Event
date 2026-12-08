-- =============================================================================
-- Migration: 20261208000011_create_payments_and_reviews.sql
-- Phase:     Phase 3 (Migration 005 of Phase 3; depends on 20261208000008)
-- Purpose:   Create payment tracking records, immutable payment audit logs,
--            and 2-way assignment reviews with moderation fields.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.payment_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL UNIQUE REFERENCES public.assignments(id) ON DELETE RESTRICT,
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE RESTRICT,
  worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE RESTRICT,
  recruiter_id UUID NOT NULL REFERENCES public.recruiters(id) ON DELETE RESTRICT,
  agreed_amount NUMERIC(10, 2) NOT NULL CHECK (agreed_amount >= 0),
  status TEXT NOT NULL DEFAULT 'not_due' CHECK (
    status IN ('not_due', 'pending', 'processing', 'paid', 'failed', 'refunded')
  ),
  reference_note TEXT,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_records_worker_id
  ON public.payment_records (worker_id, status);

CREATE INDEX IF NOT EXISTS idx_payment_records_recruiter_event
  ON public.payment_records (recruiter_id, event_id, status);

CREATE TABLE IF NOT EXISTS public.payment_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_record_id UUID NOT NULL REFERENCES public.payment_records(id) ON DELETE RESTRICT,
  changed_by UUID NOT NULL REFERENCES auth.users(id),
  previous_status TEXT,
  new_status TEXT NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_audit_logs_payment_id
  ON public.payment_audit_logs (payment_record_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.handle_payment_before_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Payment record id cannot be modified.';
  END IF;
  IF NEW.agreed_amount IS DISTINCT FROM OLD.agreed_amount AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Agreed payment snapshot cannot be changed by users.';
  END IF;
  IF NEW.worker_id IS DISTINCT FROM OLD.worker_id OR NEW.recruiter_id IS DISTINCT FROM OLD.recruiter_id THEN
    RAISE EXCEPTION 'Payment participants cannot be changed.';
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_payment_before_update ON public.payment_records;
CREATE TRIGGER trg_payment_before_update
  BEFORE UPDATE ON public.payment_records
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_payment_before_update();

-- -----------------------------------------------------------------------------
-- Two-way ratings & reviews for completed assignments
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE RESTRICT,
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE RESTRICT,
  reviewer_id UUID NOT NULL REFERENCES auth.users(id),
  reviewee_id UUID NOT NULL REFERENCES auth.users(id),
  direction TEXT NOT NULL CHECK (direction IN ('worker_to_recruiter', 'recruiter_to_worker')),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT CHECK (comment IS NULL OR char_length(comment) <= 1000),
  is_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  moderation_status TEXT NOT NULL DEFAULT 'active' CHECK (moderation_status IN ('active', 'flagged', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT reviews_no_self_review_chk CHECK (reviewer_id <> reviewee_id),
  CONSTRAINT reviews_unique_per_assignment_direction UNIQUE (assignment_id, direction)
);

CREATE INDEX IF NOT EXISTS idx_reviews_reviewee_id
  ON public.reviews (reviewee_id, moderation_status);

CREATE INDEX IF NOT EXISTS idx_reviews_event_id
  ON public.reviews (event_id);
