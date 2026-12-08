-- =============================================================================
-- Migration: 20261208000012_create_phase3_discovery_and_rls.sql
-- Phase:     Phase 3 (Migration 006 of Phase 3; depends on migrations 007-011)
-- Purpose:   1. Atomic RPCs for 5-minute holds, assignment accept/decline,
--               QR attendance check-in/out, payment updates, reviews,
--               and safe event completion/cancellation.
--            2. Haversine distance SQL helper.
--            3. Row Level Security across all Phase 3 tables.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Pure SQL Haversine distance (kilometers)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.haversine_km(
  lat1 DOUBLE PRECISION,
  lon1 DOUBLE PRECISION,
  lat2 DOUBLE PRECISION,
  lon2 DOUBLE PRECISION
)
RETURNS DOUBLE PRECISION
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN lat1 IS NULL OR lon1 IS NULL OR lat2 IS NULL OR lon2 IS NULL THEN NULL
    ELSE 6371.0 * 2 * ASIN(
      SQRT(
        POWER(SIN(RADIANS((lat2 - lat1) / 2)), 2) +
        COS(RADIANS(lat1)) * COS(RADIANS(lat2)) *
        POWER(SIN(RADIANS((lon2 - lon1) / 2)), 2)
      )
    )
  END;
$$;

-- -----------------------------------------------------------------------------
-- 2. Upgrade `approve_job_application` with 5-minute hold + capacity check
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
  v_event_id UUID;
  v_event_name TEXT;
  v_event_recruiter_id UUID;
  v_event_status TEXT;
  v_event_change_rev INTEGER;
  v_role_title TEXT;
  v_required_workers INTEGER;
  v_pay_amount NUMERIC(10, 2);
  v_reserved_count INTEGER;
BEGIN
  v_recruiter_id := auth.uid();
  IF v_recruiter_id IS NULL OR NOT public.is_existing_recruiter(v_recruiter_id) THEN
    RAISE EXCEPTION 'Only authenticated recruiters can approve applications.';
  END IF;

  SELECT
    a.job_role_id,
    jr.event_id,
    jr.role_title,
    e.event_name,
    e.recruiter_id,
    e.status,
    e.change_revision
  INTO
    v_job_role_id,
    v_event_id,
    v_role_title,
    v_event_name,
    v_event_recruiter_id,
    v_event_status,
    v_event_change_rev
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

  -- Lock the job_roles row to serialize concurrent offers & acceptances
  SELECT jr.required_workers, jr.pay_amount
  INTO v_required_workers, v_pay_amount
  FROM public.job_roles AS jr
  WHERE jr.id = v_job_role_id
  FOR UPDATE;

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

  -- Expire any timed-out holds on this job role before checking capacity
  UPDATE public.assignments
  SET
    status = 'expired',
    updated_at = NOW()
  WHERE job_role_id = v_job_role_id
    AND status = 'awaiting_confirmation'
    AND hold_expires_at <= NOW();

  -- Count confirmed + active 5-minute holds
  SELECT COUNT(*)
  INTO v_reserved_count
  FROM public.assignments AS asn
  WHERE asn.job_role_id = v_job_role_id
    AND (
      asn.status = 'confirmed'
      OR (asn.status = 'awaiting_confirmation' AND asn.hold_expires_at > NOW())
    );

  IF v_reserved_count >= v_required_workers THEN
    RAISE EXCEPTION 'Vacancy limit reached: all % positions for this role are currently filled or reserved.', v_required_workers;
  END IF;

  UPDATE public.applications
  SET
    status = 'approved',
    reviewed_at = NOW(),
    updated_at = NOW()
  WHERE id = p_application_id
  RETURNING * INTO v_app;

  -- Issue 5-minute temporary acceptance hold
  INSERT INTO public.assignments (
    application_id,
    job_role_id,
    event_id,
    worker_id,
    recruiter_id,
    agreed_pay,
    status,
    hold_expires_at,
    worker_acknowledged_change_revision
  )
  VALUES (
    v_app.id,
    v_job_role_id,
    v_event_id,
    v_app.worker_id,
    v_recruiter_id,
    v_pay_amount,
    'awaiting_confirmation',
    NOW() + INTERVAL '5 minutes',
    v_event_change_rev
  );

  PERFORM public.create_system_notification(
    v_app.worker_id,
    'worker',
    'assignment_offer',
    'Shift Offer Received — 5 Min Hold',
    format('You were approved for %s at %s. Confirm within 5 minutes to lock your booking.', v_role_title, v_event_name),
    jsonb_build_object('event_id', v_event_id, 'job_role_id', v_job_role_id, 'application_id', v_app.id)
  );

  RETURN v_app;
END;
$$;

-- Notify worker when recruiter rejects an application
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
  v_role_title TEXT;
  v_event_name TEXT;
BEGIN
  v_recruiter_id := auth.uid();
  IF v_recruiter_id IS NULL OR NOT public.is_existing_recruiter(v_recruiter_id) THEN
    RAISE EXCEPTION 'Only authenticated recruiters can reject applications.';
  END IF;

  SELECT
    e.recruiter_id,
    jr.role_title,
    e.event_name
  INTO
    v_event_recruiter_id,
    v_role_title,
    v_event_name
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

  PERFORM public.create_system_notification(
    v_app.worker_id,
    'worker',
    'application_rejected',
    'Application Update',
    format('Your application for %s at %s was not selected.', v_role_title, v_event_name),
    jsonb_build_object('application_id', v_app.id)
  );

  RETURN v_app;
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. Atomic worker assignment confirmation & decline RPCs
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.accept_assignment_offer(p_assignment_id UUID)
RETURNS public.assignments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_worker_id UUID;
  v_asn public.assignments%ROWTYPE;
  v_event_status TEXT;
  v_event_name TEXT;
  v_role_title TEXT;
  v_worker_name TEXT;
BEGIN
  v_worker_id := auth.uid();
  IF v_worker_id IS NULL OR NOT public.is_existing_worker(v_worker_id) THEN
    RAISE EXCEPTION 'Only authenticated workers can confirm assignments.';
  END IF;

  SELECT *
  INTO v_asn
  FROM public.assignments
  WHERE id = p_assignment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Assignment offer not found.';
  END IF;

  IF v_asn.worker_id IS DISTINCT FROM v_worker_id THEN
    RAISE EXCEPTION 'You can only confirm your own assignment offers.';
  END IF;

  IF v_asn.status <> 'awaiting_confirmation' THEN
    RAISE EXCEPTION 'This offer is no longer awaiting confirmation (status: %).', v_asn.status;
  END IF;

  -- Lock job_role to avoid race with concurrent capacity release/checks
  PERFORM 1 FROM public.job_roles WHERE id = v_asn.job_role_id FOR UPDATE;

  IF v_asn.hold_expires_at <= NOW() THEN
    UPDATE public.assignments
    SET status = 'expired', updated_at = NOW()
    WHERE id = p_assignment_id;
    RAISE EXCEPTION 'Offer expired: the 5-minute acceptance window has ended.';
  END IF;

  SELECT e.status, e.event_name, jr.role_title
  INTO v_event_status, v_event_name, v_role_title
  FROM public.events AS e
  JOIN public.job_roles AS jr ON jr.id = v_asn.job_role_id
  WHERE e.id = v_asn.event_id;

  IF v_event_status <> 'published' THEN
    RAISE EXCEPTION 'Cannot confirm assignment because the event is no longer active.';
  END IF;

  UPDATE public.assignments
  SET
    status = 'confirmed',
    confirmed_at = NOW(),
    updated_at = NOW()
  WHERE id = p_assignment_id
  RETURNING * INTO v_asn;

  -- Initialize attendance record and payment snapshot atomically
  INSERT INTO public.attendance_records (
    assignment_id,
    event_id,
    job_role_id,
    worker_id,
    status
  )
  VALUES (
    v_asn.id,
    v_asn.event_id,
    v_asn.job_role_id,
    v_asn.worker_id,
    'pending'
  )
  ON CONFLICT (assignment_id) DO NOTHING;

  INSERT INTO public.payment_records (
    assignment_id,
    event_id,
    worker_id,
    recruiter_id,
    agreed_amount,
    status
  )
  VALUES (
    v_asn.id,
    v_asn.event_id,
    v_asn.worker_id,
    v_asn.recruiter_id,
    v_asn.agreed_pay,
    'not_due'
  )
  ON CONFLICT (assignment_id) DO NOTHING;

  SELECT full_name INTO v_worker_name FROM public.workers WHERE id = v_worker_id;

  PERFORM public.create_system_notification(
    v_worker_id,
    'worker',
    'assignment_confirmed',
    'Booking Confirmed',
    format('Your shift for %s at %s is confirmed.', v_role_title, v_event_name),
    jsonb_build_object('assignment_id', v_asn.id, 'event_id', v_asn.event_id)
  );

  PERFORM public.create_system_notification(
    v_asn.recruiter_id,
    'recruiter',
    'worker_confirmed',
    'Worker Confirmed Shift',
    format('%s confirmed the %s shift for %s.', COALESCE(v_worker_name, 'A worker'), v_role_title, v_event_name),
    jsonb_build_object('assignment_id', v_asn.id, 'event_id', v_asn.event_id)
  );

  RETURN v_asn;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_assignment_offer(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_assignment_offer(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.decline_assignment_offer(p_assignment_id UUID)
RETURNS public.assignments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_worker_id UUID;
  v_asn public.assignments%ROWTYPE;
  v_worker_name TEXT;
  v_event_name TEXT;
  v_role_title TEXT;
BEGIN
  v_worker_id := auth.uid();
  IF v_worker_id IS NULL OR NOT public.is_existing_worker(v_worker_id) THEN
    RAISE EXCEPTION 'Only authenticated workers can decline offers.';
  END IF;

  SELECT *
  INTO v_asn
  FROM public.assignments
  WHERE id = p_assignment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Assignment offer not found.';
  END IF;

  IF v_asn.worker_id IS DISTINCT FROM v_worker_id THEN
    RAISE EXCEPTION 'You can only decline your own assignment offers.';
  END IF;

  IF v_asn.status <> 'awaiting_confirmation' THEN
    RAISE EXCEPTION 'Only pending offers can be declined (status: %).', v_asn.status;
  END IF;

  UPDATE public.assignments
  SET
    status = 'declined',
    declined_at = NOW(),
    updated_at = NOW()
  WHERE id = p_assignment_id
  RETURNING * INTO v_asn;

  SELECT full_name INTO v_worker_name FROM public.workers WHERE id = v_worker_id;
  SELECT e.event_name, jr.role_title
  INTO v_event_name, v_role_title
  FROM public.events AS e
  JOIN public.job_roles AS jr ON jr.id = v_asn.job_role_id
  WHERE e.id = v_asn.event_id;

  PERFORM public.create_system_notification(
    v_asn.recruiter_id,
    'recruiter',
    'worker_declined',
    'Worker Declined Offer',
    format('%s declined the %s offer for %s. The spot is open again.', COALESCE(v_worker_name, 'A worker'), v_role_title, v_event_name),
    jsonb_build_object('assignment_id', v_asn.id, 'event_id', v_asn.event_id)
  );

  RETURN v_asn;
END;
$$;

REVOKE ALL ON FUNCTION public.decline_assignment_offer(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.decline_assignment_offer(UUID) TO authenticated;

-- -----------------------------------------------------------------------------
-- 4. Attendance & QR Check-In / Check-Out RPCs
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.worker_qr_checkin(
  p_event_id UUID,
  p_token_hash TEXT,
  p_method TEXT DEFAULT 'qr'
)
RETURNS public.attendance_records
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_worker_id UUID;
  v_token public.event_checkin_tokens%ROWTYPE;
  v_asn public.assignments%ROWTYPE;
  v_att public.attendance_records%ROWTYPE;
  v_has_att BOOLEAN := FALSE;
  v_worker_name TEXT;
BEGIN
  v_worker_id := auth.uid();
  IF v_worker_id IS NULL OR NOT public.is_existing_worker(v_worker_id) THEN
    RAISE EXCEPTION 'Only authenticated workers can check in.';
  END IF;

  SELECT *
  INTO v_token
  FROM public.event_checkin_tokens
  WHERE event_id = p_event_id
    AND is_revoked = FALSE
    AND (
      token_hash = p_token_hash
      OR (p_method = 'manual' AND upper(short_code) = upper(p_token_hash))
    )
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid check-in token for this event.';
  END IF;

  IF v_token.expires_at <= NOW() THEN
    RAISE EXCEPTION 'Check-in QR token has expired. Ask the recruiter for a fresh code.';
  END IF;

  SELECT *
  INTO v_asn
  FROM public.assignments
  WHERE event_id = p_event_id
    AND worker_id = v_worker_id
    AND status = 'confirmed'
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'You do not have a confirmed assignment for this event.';
  END IF;

  -- Prevent token replay for the same assignment
  IF EXISTS (
    SELECT 1 FROM public.checkin_token_uses
    WHERE token_id = v_token.id AND assignment_id = v_asn.id
  ) THEN
    RAISE EXCEPTION 'This QR check-in token has already been used.';
  END IF;

  SELECT *
  INTO v_att
  FROM public.attendance_records
  WHERE assignment_id = v_asn.id
  FOR UPDATE;

  v_has_att := FOUND;

  IF v_has_att AND v_att.checked_in_at IS NOT NULL THEN
    RAISE EXCEPTION 'You have already checked in for this shift.';
  END IF;

  INSERT INTO public.checkin_token_uses (token_id, assignment_id, worker_id)
  VALUES (v_token.id, v_asn.id, v_worker_id);

  IF v_has_att THEN
    UPDATE public.attendance_records
    SET
      status = 'checked_in',
      check_in_method = CASE WHEN p_method = 'manual' THEN 'manual' ELSE 'qr' END,
      checked_in_at = NOW(),
      updated_at = NOW()
    WHERE id = v_att.id
    RETURNING * INTO v_att;
  ELSE
    INSERT INTO public.attendance_records (
      assignment_id, event_id, job_role_id, worker_id, status, check_in_method, checked_in_at
    )
    VALUES (
      v_asn.id, v_asn.event_id, v_asn.job_role_id, v_worker_id, 'checked_in',
      CASE WHEN p_method = 'manual' THEN 'manual' ELSE 'qr' END, NOW()
    )
    RETURNING * INTO v_att;
  END IF;

  SELECT full_name INTO v_worker_name FROM public.workers WHERE id = v_worker_id;

  PERFORM public.create_system_notification(
    v_asn.recruiter_id,
    'recruiter',
    'attendance_update',
    'Worker Checked In',
    format('%s checked in for their shift.', COALESCE(v_worker_name, 'A worker')),
    jsonb_build_object('event_id', v_asn.event_id, 'assignment_id', v_asn.id)
  );

  RETURN v_att;
END;
$$;

REVOKE ALL ON FUNCTION public.worker_qr_checkin(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.worker_qr_checkin(UUID, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.worker_checkout(p_assignment_id UUID)
RETURNS public.attendance_records
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_worker_id UUID;
  v_att public.attendance_records%ROWTYPE;
BEGIN
  v_worker_id := auth.uid();
  IF v_worker_id IS NULL OR NOT public.is_existing_worker(v_worker_id) THEN
    RAISE EXCEPTION 'Only authenticated workers can check out.';
  END IF;

  SELECT *
  INTO v_att
  FROM public.attendance_records
  WHERE assignment_id = p_assignment_id
    AND worker_id = v_worker_id
  FOR UPDATE;

  IF NOT FOUND OR v_att.checked_in_at IS NULL THEN
    RAISE EXCEPTION 'You must check in before checking out.';
  END IF;

  IF v_att.checked_out_at IS NOT NULL THEN
    RAISE EXCEPTION 'You have already checked out for this shift.';
  END IF;

  UPDATE public.attendance_records
  SET
    status = 'completed',
    checked_out_at = NOW(),
    updated_at = NOW()
  WHERE id = v_att.id
  RETURNING * INTO v_att;

  RETURN v_att;
END;
$$;

REVOKE ALL ON FUNCTION public.worker_checkout(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.worker_checkout(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.recruiter_mark_attendance(
  p_assignment_id UUID,
  p_status TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS public.attendance_records
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recruiter_id UUID;
  v_asn public.assignments%ROWTYPE;
  v_att public.attendance_records%ROWTYPE;
BEGIN
  v_recruiter_id := auth.uid();
  IF v_recruiter_id IS NULL OR NOT public.is_existing_recruiter(v_recruiter_id) THEN
    RAISE EXCEPTION 'Only authenticated recruiters can update attendance.';
  END IF;

  IF p_status NOT IN ('present', 'absent', 'checked_in', 'completed') THEN
    RAISE EXCEPTION 'Invalid attendance status.';
  END IF;

  SELECT *
  INTO v_asn
  FROM public.assignments
  WHERE id = p_assignment_id
  FOR UPDATE;

  IF NOT FOUND OR v_asn.recruiter_id IS DISTINCT FROM v_recruiter_id THEN
    RAISE EXCEPTION 'Assignment not found or access denied.';
  END IF;

  SELECT *
  INTO v_att
  FROM public.attendance_records
  WHERE assignment_id = p_assignment_id
  FOR UPDATE;

  IF FOUND THEN
    IF v_att.status IN ('present', 'absent', 'completed') AND (p_reason IS NULL OR char_length(btrim(p_reason)) < 3) THEN
      RAISE EXCEPTION 'A correction reason is required when modifying a recorded attendance status.';
    END IF;

    UPDATE public.attendance_records
    SET
      status = p_status,
      check_in_method = COALESCE(check_in_method, 'recruiter'),
      checked_in_at = CASE WHEN p_status IN ('present', 'checked_in', 'completed') THEN COALESCE(checked_in_at, NOW()) ELSE checked_in_at END,
      checked_out_at = CASE WHEN p_status = 'completed' THEN COALESCE(checked_out_at, NOW()) ELSE checked_out_at END,
      marked_by_recruiter_id = v_recruiter_id,
      correction_reason = COALESCE(NULLIF(btrim(p_reason), ''), correction_reason),
      updated_at = NOW()
    WHERE id = v_att.id
    RETURNING * INTO v_att;
  ELSE
    INSERT INTO public.attendance_records (
      assignment_id, event_id, job_role_id, worker_id, status, check_in_method,
      checked_in_at, checked_out_at, marked_by_recruiter_id, correction_reason
    )
    VALUES (
      v_asn.id, v_asn.event_id, v_asn.job_role_id, v_asn.worker_id, p_status, 'recruiter',
      CASE WHEN p_status IN ('present', 'checked_in', 'completed') THEN NOW() ELSE NULL END,
      CASE WHEN p_status = 'completed' THEN NOW() ELSE NULL END,
      v_recruiter_id, NULLIF(btrim(p_reason), '')
    )
    RETURNING * INTO v_att;
  END IF;

  IF p_status = 'absent' THEN
    UPDATE public.assignments
    SET status = 'no_show', updated_at = NOW()
    WHERE id = v_asn.id AND status = 'confirmed';
  END IF;

  RETURN v_att;
END;
$$;

REVOKE ALL ON FUNCTION public.recruiter_mark_attendance(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recruiter_mark_attendance(UUID, TEXT, TEXT) TO authenticated;

-- -----------------------------------------------------------------------------
-- 5. Event Completion, Cancellation & Change Acknowledgement RPCs
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.complete_event_and_mark_assignments(p_event_id UUID)
RETURNS public.events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recruiter_id UUID;
  v_event public.events%ROWTYPE;
BEGIN
  v_recruiter_id := auth.uid();
  IF v_recruiter_id IS NULL OR NOT public.is_existing_recruiter(v_recruiter_id) THEN
    RAISE EXCEPTION 'Only authenticated recruiters can complete events.';
  END IF;

  SELECT *
  INTO v_event
  FROM public.events
  WHERE id = p_event_id AND recruiter_id = v_recruiter_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found or access denied.';
  END IF;

  IF v_event.status <> 'published' THEN
    RAISE EXCEPTION 'Only published events can be marked completed.';
  END IF;

  UPDATE public.events
  SET status = 'completed', updated_at = NOW()
  WHERE id = p_event_id
  RETURNING * INTO v_event;

  UPDATE public.assignments
  SET status = 'completed', updated_at = NOW()
  WHERE event_id = p_event_id
    AND status = 'confirmed';

  UPDATE public.assignments
  SET status = 'expired', updated_at = NOW()
  WHERE event_id = p_event_id
    AND status = 'awaiting_confirmation';

  UPDATE public.payment_records
  SET status = 'pending', updated_at = NOW()
  WHERE event_id = p_event_id
    AND status = 'not_due'
    AND assignment_id IN (
      SELECT id FROM public.assignments WHERE event_id = p_event_id AND status = 'completed'
    );

  INSERT INTO public.event_change_logs (event_id, recruiter_id, change_type, summary)
  VALUES (p_event_id, v_recruiter_id, 'completed', 'Event marked as completed by recruiter.');

  RETURN v_event;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_event_and_mark_assignments(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_event_and_mark_assignments(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.cancel_event_safely(
  p_event_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS public.events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recruiter_id UUID;
  v_event public.events%ROWTYPE;
  v_asn RECORD;
BEGIN
  v_recruiter_id := auth.uid();
  IF v_recruiter_id IS NULL OR NOT public.is_existing_recruiter(v_recruiter_id) THEN
    RAISE EXCEPTION 'Only authenticated recruiters can cancel events.';
  END IF;

  SELECT *
  INTO v_event
  FROM public.events
  WHERE id = p_event_id AND recruiter_id = v_recruiter_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found or access denied.';
  END IF;

  IF v_event.status = 'completed' THEN
    RAISE EXCEPTION 'Completed events cannot be cancelled.';
  END IF;

  UPDATE public.events
  SET
    status = 'cancelled',
    cancelled_at = NOW(),
    cancellation_reason = NULLIF(btrim(p_reason), ''),
    updated_at = NOW()
  WHERE id = p_event_id
  RETURNING * INTO v_event;

  FOR v_asn IN
    SELECT id, worker_id
    FROM public.assignments
    WHERE event_id = p_event_id
      AND status IN ('awaiting_confirmation', 'confirmed')
  LOOP
    UPDATE public.assignments
    SET
      status = 'cancelled',
      cancelled_at = NOW(),
      cancellation_reason = COALESCE(NULLIF(btrim(p_reason), ''), 'Event cancelled by recruiter'),
      updated_at = NOW()
    WHERE id = v_asn.id;

    PERFORM public.create_system_notification(
      v_asn.worker_id,
      'worker',
      'event_cancelled',
      'Event Cancelled',
      format('%s has been cancelled by the recruiter.', v_event.event_name),
      jsonb_build_object('event_id', p_event_id, 'assignment_id', v_asn.id)
    );
  END LOOP;

  INSERT INTO public.event_change_logs (event_id, recruiter_id, change_type, summary)
  VALUES (
    p_event_id,
    v_recruiter_id,
    'cancelled',
    COALESCE(NULLIF(btrim(p_reason), ''), 'Event cancelled by recruiter.')
  );

  RETURN v_event;
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_event_safely(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_event_safely(UUID, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.acknowledge_event_change(p_assignment_id UUID)
RETURNS public.assignments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_worker_id UUID;
  v_asn public.assignments%ROWTYPE;
  v_rev INTEGER;
BEGIN
  v_worker_id := auth.uid();
  IF v_worker_id IS NULL OR NOT public.is_existing_worker(v_worker_id) THEN
    RAISE EXCEPTION 'Only workers can acknowledge assignment updates.';
  END IF;

  SELECT * INTO v_asn FROM public.assignments WHERE id = p_assignment_id FOR UPDATE;
  IF NOT FOUND OR v_asn.worker_id IS DISTINCT FROM v_worker_id THEN
    RAISE EXCEPTION 'Assignment not found.';
  END IF;

  SELECT change_revision INTO v_rev FROM public.events WHERE id = v_asn.event_id;

  UPDATE public.assignments
  SET
    worker_acknowledged_change_revision = COALESCE(v_rev, 0),
    requires_change_acknowledgement = FALSE,
    updated_at = NOW()
  WHERE id = p_assignment_id
  RETURNING * INTO v_asn;

  RETURN v_asn;
END;
$$;

REVOKE ALL ON FUNCTION public.acknowledge_event_change(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.acknowledge_event_change(UUID) TO authenticated;

-- -----------------------------------------------------------------------------
-- 6. Payment Status Tracking & Audit Log RPC
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_payment_status(
  p_payment_id UUID,
  p_new_status TEXT,
  p_note TEXT DEFAULT NULL
)
RETURNS public.payment_records
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recruiter_id UUID;
  v_pay public.payment_records%ROWTYPE;
  v_prev_status TEXT;
  v_event_name TEXT;
BEGIN
  v_recruiter_id := auth.uid();
  IF v_recruiter_id IS NULL OR NOT public.is_existing_recruiter(v_recruiter_id) THEN
    RAISE EXCEPTION 'Only authenticated recruiters can update payment status.';
  END IF;

  IF p_new_status NOT IN ('not_due', 'pending', 'processing', 'paid', 'failed', 'refunded') THEN
    RAISE EXCEPTION 'Invalid payment status.';
  END IF;

  SELECT *
  INTO v_pay
  FROM public.payment_records
  WHERE id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND OR v_pay.recruiter_id IS DISTINCT FROM v_recruiter_id THEN
    RAISE EXCEPTION 'Payment record not found or access denied.';
  END IF;

  v_prev_status := v_pay.status;

  UPDATE public.payment_records
  SET
    status = p_new_status,
    reference_note = COALESCE(NULLIF(btrim(p_note), ''), reference_note),
    paid_at = CASE WHEN p_new_status = 'paid' THEN COALESCE(paid_at, NOW()) ELSE paid_at END,
    updated_at = NOW()
  WHERE id = p_payment_id
  RETURNING * INTO v_pay;

  INSERT INTO public.payment_audit_logs (
    payment_record_id, changed_by, previous_status, new_status, note
  )
  VALUES (
    p_payment_id, v_recruiter_id, v_prev_status, p_new_status, NULLIF(btrim(p_note), '')
  );

  SELECT event_name INTO v_event_name FROM public.events WHERE id = v_pay.event_id;

  PERFORM public.create_system_notification(
    v_pay.worker_id,
    'worker',
    'payment_updated',
    'Payment Status Updated',
    format('Payment for %s is now marked as %s.', COALESCE(v_event_name, 'your shift'), p_new_status),
    jsonb_build_object('payment_id', v_pay.id, 'status', p_new_status)
  );

  RETURN v_pay;
END;
$$;

REVOKE ALL ON FUNCTION public.update_payment_status(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_payment_status(UUID, TEXT, TEXT) TO authenticated;

-- -----------------------------------------------------------------------------
-- 7. Two-Way Review Submission RPC
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_assignment_review(
  p_assignment_id UUID,
  p_rating INTEGER,
  p_comment TEXT DEFAULT NULL
)
RETURNS public.reviews
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_asn public.assignments%ROWTYPE;
  v_direction TEXT;
  v_reviewee_id UUID;
  v_review public.reviews%ROWTYPE;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'Rating must be between 1 and 5.';
  END IF;

  SELECT * INTO v_asn FROM public.assignments WHERE id = p_assignment_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Assignment not found.';
  END IF;

  IF v_asn.status <> 'completed' THEN
    RAISE EXCEPTION 'Reviews can only be submitted for completed assignments.';
  END IF;

  IF v_user_id = v_asn.worker_id THEN
    v_direction := 'worker_to_recruiter';
    v_reviewee_id := v_asn.recruiter_id;
  ELSIF v_user_id = v_asn.recruiter_id THEN
    v_direction := 'recruiter_to_worker';
    v_reviewee_id := v_asn.worker_id;
  ELSE
    RAISE EXCEPTION 'You are not a participant in this assignment.';
  END IF;

  INSERT INTO public.reviews (
    assignment_id, event_id, reviewer_id, reviewee_id, direction, rating, comment
  )
  VALUES (
    v_asn.id, v_asn.event_id, v_user_id, v_reviewee_id, v_direction, p_rating, NULLIF(btrim(p_comment), '')
  )
  RETURNING * INTO v_review;

  IF v_direction = 'recruiter_to_worker' THEN
    PERFORM public.create_system_notification(
      v_asn.worker_id,
      'worker',
      'new_review',
      'New Review Received',
      format('You received a %s/5 rating from the recruiter.', p_rating),
      jsonb_build_object('review_id', v_review.id, 'assignment_id', v_asn.id)
    );
  END IF;

  RETURN v_review;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_assignment_review(UUID, INTEGER, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_assignment_review(UUID, INTEGER, TEXT) TO authenticated;

-- -----------------------------------------------------------------------------
-- 8. Row Level Security on all Phase 3 Tables
-- -----------------------------------------------------------------------------
ALTER TABLE public.event_change_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_change_logs FORCE ROW LEVEL SECURITY;

ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments FORCE ROW LEVEL SECURITY;

ALTER TABLE public.event_checkin_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_checkin_tokens FORCE ROW LEVEL SECURITY;

ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records FORCE ROW LEVEL SECURITY;

ALTER TABLE public.checkin_token_uses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkin_token_uses FORCE ROW LEVEL SECURITY;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications FORCE ROW LEVEL SECURITY;

ALTER TABLE public.device_push_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_push_tokens FORCE ROW LEVEL SECURITY;

ALTER TABLE public.payment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_records FORCE ROW LEVEL SECURITY;

ALTER TABLE public.payment_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_audit_logs FORCE ROW LEVEL SECURITY;

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews FORCE ROW LEVEL SECURITY;

-- Revoke anon access on all private Phase 3 tables
REVOKE ALL ON public.event_change_logs FROM anon;
REVOKE ALL ON public.assignments FROM anon;
REVOKE ALL ON public.event_checkin_tokens FROM anon;
REVOKE ALL ON public.attendance_records FROM anon;
REVOKE ALL ON public.checkin_token_uses FROM anon;
REVOKE ALL ON public.notifications FROM anon;
REVOKE ALL ON public.device_push_tokens FROM anon;
REVOKE ALL ON public.payment_records FROM anon;
REVOKE ALL ON public.payment_audit_logs FROM anon;
REVOKE ALL ON public.reviews FROM anon;

-- Event Change Logs
GRANT SELECT, INSERT ON public.event_change_logs TO authenticated;
DROP POLICY IF EXISTS "Participants can read event change logs" ON public.event_change_logs;
CREATE POLICY "Participants can read event change logs"
  ON public.event_change_logs FOR SELECT TO authenticated
  USING (
    recruiter_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.assignments AS a
      WHERE a.event_id = event_change_logs.event_id
        AND a.worker_id = auth.uid()
    )
  );
DROP POLICY IF EXISTS "Recruiters can log changes for own events" ON public.event_change_logs;
CREATE POLICY "Recruiters can log changes for own events"
  ON public.event_change_logs FOR INSERT TO authenticated
  WITH CHECK (recruiter_id = auth.uid() AND public.is_existing_recruiter(auth.uid()));

-- Assignments (mutations go through SECURITY DEFINER RPCs)
GRANT SELECT ON public.assignments TO authenticated;
DROP POLICY IF EXISTS "Workers can read own assignments" ON public.assignments;
CREATE POLICY "Workers can read own assignments"
  ON public.assignments FOR SELECT TO authenticated
  USING (worker_id = auth.uid());
DROP POLICY IF EXISTS "Recruiters can read own event assignments" ON public.assignments;
CREATE POLICY "Recruiters can read own event assignments"
  ON public.assignments FOR SELECT TO authenticated
  USING (recruiter_id = auth.uid());

-- Checkin tokens (recruiters manage own event tokens)
GRANT SELECT, INSERT, UPDATE ON public.event_checkin_tokens TO authenticated;
DROP POLICY IF EXISTS "Recruiters manage own checkin tokens" ON public.event_checkin_tokens;
CREATE POLICY "Recruiters manage own checkin tokens"
  ON public.event_checkin_tokens FOR ALL TO authenticated
  USING (recruiter_id = auth.uid())
  WITH CHECK (recruiter_id = auth.uid() AND public.is_existing_recruiter(auth.uid()));

-- Attendance records (mutations go through RPCs)
GRANT SELECT ON public.attendance_records TO authenticated;
DROP POLICY IF EXISTS "Workers read own attendance" ON public.attendance_records;
CREATE POLICY "Workers read own attendance"
  ON public.attendance_records FOR SELECT TO authenticated
  USING (worker_id = auth.uid());
DROP POLICY IF EXISTS "Recruiters read own event attendance" ON public.attendance_records;
CREATE POLICY "Recruiters read own event attendance"
  ON public.attendance_records FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.events AS e
      WHERE e.id = attendance_records.event_id
        AND e.recruiter_id = auth.uid()
    )
  );

-- Notifications
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (is_read, read_at) ON public.notifications TO authenticated;
DROP POLICY IF EXISTS "Users read own notifications" ON public.notifications;
CREATE POLICY "Users read own notifications"
  ON public.notifications FOR SELECT TO authenticated
  USING (recipient_id = auth.uid());
DROP POLICY IF EXISTS "Users mark own notifications read" ON public.notifications;
CREATE POLICY "Users mark own notifications read"
  ON public.notifications FOR UPDATE TO authenticated
  USING (recipient_id = auth.uid())
  WITH CHECK (recipient_id = auth.uid());

-- Device push tokens
GRANT SELECT, INSERT, UPDATE, DELETE ON public.device_push_tokens TO authenticated;
DROP POLICY IF EXISTS "Users manage own push tokens" ON public.device_push_tokens;
CREATE POLICY "Users manage own push tokens"
  ON public.device_push_tokens FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Payment records & audit logs
GRANT SELECT ON public.payment_records TO authenticated;
DROP POLICY IF EXISTS "Workers read own payments" ON public.payment_records;
CREATE POLICY "Workers read own payments"
  ON public.payment_records FOR SELECT TO authenticated
  USING (worker_id = auth.uid());
DROP POLICY IF EXISTS "Recruiters read own event payments" ON public.payment_records;
CREATE POLICY "Recruiters read own event payments"
  ON public.payment_records FOR SELECT TO authenticated
  USING (recruiter_id = auth.uid());

GRANT SELECT ON public.payment_audit_logs TO authenticated;
DROP POLICY IF EXISTS "Participants read own payment audit logs" ON public.payment_audit_logs;
CREATE POLICY "Participants read own payment audit logs"
  ON public.payment_audit_logs FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.payment_records AS p
      WHERE p.id = payment_audit_logs.payment_record_id
        AND (p.worker_id = auth.uid() OR p.recruiter_id = auth.uid())
    )
  );

-- Reviews (inserts go through submit_assignment_review RPC)
GRANT SELECT ON public.reviews TO authenticated;
DROP POLICY IF EXISTS "Authenticated users read active reviews" ON public.reviews;
CREATE POLICY "Authenticated users read active reviews"
  ON public.reviews FOR SELECT TO authenticated
  USING (
    moderation_status = 'active'
    OR reviewer_id = auth.uid()
    OR reviewee_id = auth.uid()
  );
