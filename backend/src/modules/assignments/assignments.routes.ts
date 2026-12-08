import { Router, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import { createUserSupabaseClient } from "../../lib/supabase.js";
import { requireRole } from "../../middleware/auth.middleware.js";
import { writeRateLimiter } from "../../middleware/rate-limit.middleware.js";
import type {
  AssignmentRow,
  AttendanceRecordRow,
  EventRow,
  JobRoleRow,
  PaymentRecordRow,
} from "../../types/marketplace.types.js";
import { HttpErrors, mapDatabaseError } from "../../utils/errors.js";

const assignmentIdParamSchema = z.object({
  assignmentId: z.string().uuid("Invalid assignment ID."),
});

export async function listWorkerAssignments(
  workerId: string,
  accessToken: string
) {
  const client = createUserSupabaseClient(accessToken);

  // Auto-expire any stale offers belonging to this worker cleanly on read
  const { data, error } = await client
    .from("assignments")
    .select(
      "*, events!inner(id, event_name, event_date, start_time, end_time, venue_name, address, city, district, latitude, longitude, status, change_revision, last_change_summary), job_roles!inner(id, role_title, pay_amount)"
    )
    .eq("worker_id", workerId)
    .order("created_at", { ascending: false });

  if (error) {
    throw mapDatabaseError(error, "Failed to load your assignments.");
  }

  type JoinedAssignment = AssignmentRow & {
    events: Pick<
      EventRow,
      | "id"
      | "event_name"
      | "event_date"
      | "start_time"
      | "end_time"
      | "venue_name"
      | "address"
      | "city"
      | "district"
      | "latitude"
      | "longitude"
      | "status"
      | "change_revision"
      | "last_change_summary"
    >;
    job_roles: Pick<JobRoleRow, "id" | "role_title" | "pay_amount">;
  };

  const rows = (data ?? []) as JoinedAssignment[];
  const assignmentIds = rows.map((r) => r.id);

  const attendanceByAssignment = new Map<string, AttendanceRecordRow>();
  const paymentByAssignment = new Map<string, PaymentRecordRow>();

  if (assignmentIds.length > 0) {
    const [attRes, payRes] = await Promise.all([
      client
        .from("attendance_records")
        .select("*")
        .in("assignment_id", assignmentIds),
      client
        .from("payment_records")
        .select("*")
        .in("assignment_id", assignmentIds),
    ]);

    for (const att of attRes.data ?? []) {
      attendanceByAssignment.set(att.assignment_id, att);
    }
    for (const pay of payRes.data ?? []) {
      paymentByAssignment.set(pay.assignment_id, pay);
    }
  }

  const nowIso = new Date().toISOString();

  return rows.map((row) => {
    const isExpired =
      row.status === "awaiting_confirmation" && row.hold_expires_at <= nowIso;
    const effectiveStatus = isExpired ? ("expired" as const) : row.status;
    const att = attendanceByAssignment.get(row.id) ?? null;
    const pay = paymentByAssignment.get(row.id) ?? null;

    return {
      id: row.id,
      application_id: row.application_id,
      job_role_id: row.job_role_id,
      event_id: row.event_id,
      worker_id: row.worker_id,
      recruiter_id: row.recruiter_id,
      agreed_pay: Number(row.agreed_pay),
      status: effectiveStatus,
      hold_expires_at: row.hold_expires_at,
      confirmed_at: row.confirmed_at,
      declined_at: row.declined_at,
      cancelled_at: row.cancelled_at,
      cancellation_reason: row.cancellation_reason,
      requires_change_acknowledgement:
        row.events.change_revision > row.worker_acknowledged_change_revision,
      event: row.events,
      role_title: row.job_roles.role_title,
      attendance: att,
      payment: pay
        ? { ...pay, agreed_amount: Number(pay.agreed_amount) }
        : null,
      created_at: row.created_at,
    };
  });
}

export function createAssignmentRoutes(requireAuth: RequestHandler) {
  const router = Router();

  router.get(
    "/worker/assignments",
    requireAuth,
    requireRole("worker"),
    async (req: Request, res: Response) => {
      const auth = req.auth!;
      const items = await listWorkerAssignments(auth.userId, auth.accessToken);
      res.json({ success: true, data: items });
    }
  );

  router.post(
    "/worker/assignments/:assignmentId/accept",
    requireAuth,
    requireRole("worker"),
    writeRateLimiter,
    async (req: Request, res: Response) => {
      const parsed = assignmentIdParamSchema.safeParse(req.params);
      if (!parsed.success) {
        throw HttpErrors.badRequest("Invalid assignment ID.");
      }

      const client = createUserSupabaseClient(req.auth!.accessToken);
      const { data, error } = await client.rpc("accept_assignment_offer", {
        p_assignment_id: parsed.data.assignmentId,
      });
      if (error || !data) {
        throw mapDatabaseError(error, "Unable to confirm assignment offer.");
      }
      res.json({ success: true, data });
    }
  );

  router.post(
    "/worker/assignments/:assignmentId/decline",
    requireAuth,
    requireRole("worker"),
    writeRateLimiter,
    async (req: Request, res: Response) => {
      const parsed = assignmentIdParamSchema.safeParse(req.params);
      if (!parsed.success) {
        throw HttpErrors.badRequest("Invalid assignment ID.");
      }

      const client = createUserSupabaseClient(req.auth!.accessToken);
      const { data, error } = await client.rpc("decline_assignment_offer", {
        p_assignment_id: parsed.data.assignmentId,
      });
      if (error || !data) {
        throw mapDatabaseError(error, "Unable to decline assignment offer.");
      }
      res.json({ success: true, data });
    }
  );

  router.post(
    "/worker/assignments/:assignmentId/acknowledge-change",
    requireAuth,
    requireRole("worker"),
    writeRateLimiter,
    async (req: Request, res: Response) => {
      const parsed = assignmentIdParamSchema.safeParse(req.params);
      if (!parsed.success) {
        throw HttpErrors.badRequest("Invalid assignment ID.");
      }

      const client = createUserSupabaseClient(req.auth!.accessToken);
      const { data, error } = await client.rpc("acknowledge_event_change", {
        p_assignment_id: parsed.data.assignmentId,
      });
      if (error || !data) {
        throw mapDatabaseError(error, "Unable to acknowledge event change.");
      }
      res.json({ success: true, data });
    }
  );

  return router;
}
