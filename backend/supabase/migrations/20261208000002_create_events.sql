-- =============================================================================
-- Migration: 20261208000002_create_events.sql
-- Phase:     Phase 2 (Migration 001 of Phase 2; depends on 20261203000001_create_workers_and_recruiters.sql)
-- Purpose:   Create `public.events` table for recruiter-managed events,
--            constraints, indexes, and immutability/timestamp triggers.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recruiter_id UUID NOT NULL REFERENCES public.recruiters(id) ON DELETE RESTRICT,
  event_name TEXT NOT NULL,
  description TEXT,
  event_category TEXT,
  venue_name TEXT,
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  district TEXT,
  state TEXT NOT NULL DEFAULT 'Tamil Nadu',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  event_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  event_image_path TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT events_name_length_chk
    CHECK (char_length(btrim(event_name)) BETWEEN 2 AND 160),
  CONSTRAINT events_address_length_chk
    CHECK (char_length(btrim(address)) BETWEEN 3 AND 300),
  CONSTRAINT events_city_length_chk
    CHECK (char_length(btrim(city)) BETWEEN 2 AND 120),
  CONSTRAINT events_state_length_chk
    CHECK (char_length(btrim(state)) BETWEEN 2 AND 80),
  CONSTRAINT events_latitude_range_chk
    CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90)),
  CONSTRAINT events_longitude_range_chk
    CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180)),
  CONSTRAINT events_time_order_chk
    CHECK (end_time > start_time),
  CONSTRAINT events_status_allowed_chk
    CHECK (status IN ('draft', 'published', 'cancelled', 'completed'))
);

COMMENT ON TABLE public.events IS
  'Events posted and managed by verified recruiters in the Event Staffing Marketplace.';

-- Indexes for discovery filtering and recruiter lookups
CREATE INDEX IF NOT EXISTS idx_events_recruiter_id
  ON public.events (recruiter_id);

CREATE INDEX IF NOT EXISTS idx_events_event_date
  ON public.events (event_date);

CREATE INDEX IF NOT EXISTS idx_events_city
  ON public.events (city);

CREATE INDEX IF NOT EXISTS idx_events_status
  ON public.events (status);

CREATE INDEX IF NOT EXISTS idx_events_published_discovery
  ON public.events (status, event_date, city);

-- Trigger: protect immutable ownership columns and update `updated_at`
CREATE OR REPLACE FUNCTION public.handle_events_before_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Event id cannot be modified.';
  END IF;

  IF NEW.recruiter_id IS DISTINCT FROM OLD.recruiter_id AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Event ownership (recruiter_id) cannot be transferred.';
  END IF;

  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_events_before_update ON public.events;
CREATE TRIGGER trg_events_before_update
  BEFORE UPDATE ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_events_before_update();
