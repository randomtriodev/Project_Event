-- =============================================================================
-- Migration: 20261208000007_extend_worker_profiles_and_event_changes.sql
-- Phase:     Phase 3 (Migration 001 of Phase 3; depends on Phase 1 & Phase 2)
-- Purpose:   1. Extend `public.workers` with optional Phase 3 profile fields.
--            2. Add event change-tracking columns & `public.event_change_logs`.
--            3. Create private `worker-avatars` Supabase Storage bucket & RLS.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Extend `public.workers` with optional marketplace profile fields
-- -----------------------------------------------------------------------------
ALTER TABLE public.workers
  ADD COLUMN IF NOT EXISTS avatar_path TEXT,
  ADD COLUMN IF NOT EXISTS skills TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  ADD COLUMN IF NOT EXISTS experience_years INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS experience_summary TEXT,
  ADD COLUMN IF NOT EXISTS languages_known TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  ADD COLUMN IF NOT EXISTS preferred_roles TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  ADD COLUMN IF NOT EXISTS preferred_locations TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  ADD COLUMN IF NOT EXISTS preferred_shift_times TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  ADD COLUMN IF NOT EXISTS bio TEXT,
  ADD COLUMN IF NOT EXISTS emergency_contact_name TEXT,
  ADD COLUMN IF NOT EXISTS emergency_contact_phone TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'workers_experience_years_chk'
  ) THEN
    ALTER TABLE public.workers
      ADD CONSTRAINT workers_experience_years_chk
      CHECK (experience_years >= 0 AND experience_years <= 70);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'workers_emergency_phone_chk'
  ) THEN
    ALTER TABLE public.workers
      ADD CONSTRAINT workers_emergency_phone_chk
      CHECK (
        emergency_contact_phone IS NULL
        OR emergency_contact_phone = ''
        OR emergency_contact_phone ~ '^\+?[1-9][0-9]{9,14}$'
      );
  END IF;
END $$;

GRANT UPDATE (
  full_name,
  phone_number,
  age,
  location,
  avatar_path,
  skills,
  experience_years,
  experience_summary,
  languages_known,
  preferred_roles,
  preferred_locations,
  preferred_shift_times,
  bio,
  emergency_contact_name,
  emergency_contact_phone
) ON public.workers TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. Extend `public.events` with change-tracking & cancellation audit columns
-- -----------------------------------------------------------------------------
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS change_revision INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_change_summary TEXT,
  ADD COLUMN IF NOT EXISTS last_changed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;

GRANT UPDATE (
  change_revision,
  last_change_summary,
  last_changed_at,
  cancelled_at,
  cancellation_reason
) ON public.events TO authenticated;

CREATE TABLE IF NOT EXISTS public.event_change_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  recruiter_id UUID NOT NULL REFERENCES public.recruiters(id) ON DELETE RESTRICT,
  change_type TEXT NOT NULL CHECK (change_type IN ('details_updated', 'schedule_changed', 'venue_changed', 'cancelled', 'completed')),
  summary TEXT NOT NULL,
  previous_values JSONB NOT NULL DEFAULT '{}'::JSONB,
  new_values JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_event_change_logs_event_id
  ON public.event_change_logs (event_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 3. Private Storage bucket for worker profile photos (`worker-avatars`)
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'worker-avatars',
  'worker-avatars',
  FALSE,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Workers can upload own avatar" ON storage.objects;
CREATE POLICY "Workers can upload own avatar"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'worker-avatars'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
    AND public.is_existing_worker(auth.uid())
  );

DROP POLICY IF EXISTS "Workers can update own avatar" ON storage.objects;
CREATE POLICY "Workers can update own avatar"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'worker-avatars'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
    AND public.is_existing_worker(auth.uid())
  );

DROP POLICY IF EXISTS "Workers can delete own avatar" ON storage.objects;
CREATE POLICY "Workers can delete own avatar"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'worker-avatars'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
    AND public.is_existing_worker(auth.uid())
  );

DROP POLICY IF EXISTS "Workers can read own avatar" ON storage.objects;
CREATE POLICY "Workers can read own avatar"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'worker-avatars'
    AND (
      (storage.foldername(name))[1] = auth.uid()::TEXT
      OR public.is_existing_recruiter(auth.uid())
    )
  );
