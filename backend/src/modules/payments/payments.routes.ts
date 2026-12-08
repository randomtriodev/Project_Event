import { Router, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import { createUserSupabaseClient } from "../../lib/supabase.js";
import { requireRole } from "../../middleware/auth.middleware.js";
import { writeRateLimiter } from "../../middleware/rate-limit.middleware.js";
import { validateBody } from "../../middleware/validate.middleware.js";
import type { EventRow, PaymentRecordRow } from "../../types/marketplace.types.js";
import { HttpErrors, mapDatabaseError } from "../../utils/errors.js";

const eventIdParamSchema = z.object({
  eventId: z.string().uuid("Invalid event ID."),
});

const paymentIdParamSchema = z.object({
  paymentId: z.string().uuid("Invalid payment ID."),
});

const updatePaymentStatusSchema = z.object({
  status: z.enum([
    "not_due",
    "pending",
    "processing",
    "paid",
    "failed",
    "refunded",
  ]),
  note: z.string().trim().max(300).optional().nullable(),
});

export function createPaymentRoutes(requireAuth: RequestHandler) {
  const router = Router();

  // Worker earnings summary & history
  router.get(
    "/worker/earnings",
    requireAuth,
    requireRole("worker"),
    async (req: Request, res: Response) => {
      const auth = req.auth!;
      const client = createUserSupabaseClient(auth.accessToken);

      const { data, error } = await client
        .from("payment_records")
        .select(
          "*, events!inner(id, event_name, event_date, city), assignments!inner(id, status, job_roles!inner(role_title))"
        )
        .eq("worker_id", auth.userId)
        .order("created_at", { ascending: false });

      if (error) {
        throw mapDatabaseError(error, "Failed to load earnings.");
      }

      type JoinedPayment = PaymentRecordRow & {
        events: Pick<EventRow, "id" | "event_name" | "event_date" | "city">;
        assignments: {
          id: string;
          status: string;
          job_roles: { role_title: string };
        };
      };

      const records = ((data ?? []) as JoinedPayment[]).map((row) => ({
        id: row.id,
        assignment_id: row.assignment_id,
        event_id: row.event_id,
        event_name: row.events.event_name,
        event_date: row.events.event_date,
        city: row.events.city,
        role_title: row.assignments.job_roles.role_title,
        assignment_status: row.assignments.status,
        agreed_amount: Number(row.agreed_amount),
        status: row.status,
        reference_note: row.reference_note,
        paid_at: row.paid_at,
        created_at: row.created_at,
      }));

      const paidAmount = records
        .filter((r) => r.status === "paid")
        .reduce((s, r) => s + r.agreed_amount, 0);

      const pendingAmount = records
        .filter((r) => r.status === "pending" || r.status === "processing")
        .reduce((s, r) => s + r.agreed_amount, 0);

      const totalCompletedEarnings = records
        .filter(
          (r) =>
            r.assignment_status === "completed" || r.status === "paid"
        )
        .reduce((s, r) => s + r.agreed_amount, 0);

      res.json({
        success: true,
        data: {
          summary: {
            totalCompletedEarnings,
            pendingAmount,
            paidAmount,
          },
          records,
        },
      });
    }
  );

  // Recruiter views payment records for an owned event
  router.get(
    "/recruiter/events/:eventId/payments",
    requireAuth,
    requireRole("recruiter"),
    async (req: Request, res: Response) => {
      const parsed = eventIdParamSchema.safeParse(req.params);
      if (!parsed.success) {
        throw HttpErrors.badRequest("Invalid event ID.");
      }

      const auth = req.auth!;
      const client = createUserSupabaseClient(auth.accessToken);

      const { data, error } = await client
        .from("payment_records")
        .select(
          "*, workers!inner(full_name, location), assignments!inner(status, job_roles!inner(role_title))"
        )
        .eq("event_id", parsed.data.eventId)
        .eq("recruiter_id", auth.userId)
        .order("created_at", { ascending: false });

      if (error) {
        throw mapDatabaseError(error, "Failed to load event payments.");
      }

      type JoinedRecruiterPayment = PaymentRecordRow & {
        workers: { full_name: string; location: string };
        assignments: { status: string; job_roles: { role_title: string } };
      };

      const items = ((data ?? []) as JoinedRecruiterPayment[]).map((row) => ({
        id: row.id,
        assignment_id: row.assignment_id,
        worker_id: row.worker_id,
        worker_name: row.workers.full_name,
        worker_location: row.workers.location,
        role_title: row.assignments.job_roles.role_title,
        assignment_status: row.assignments.status,
        agreed_amount: Number(row.agreed_amount),
        status: row.status,
        reference_note: row.reference_note,
        paid_at: row.paid_at,
      }));

      res.json({ success: true, data: items });
    }
  );

  // Recruiter updates payment status via audited RPC
  router.post(
    "/recruiter/payments/:paymentId/status",
    requireAuth,
    requireRole("recruiter"),
    writeRateLimiter,
    validateBody(updatePaymentStatusSchema),
    async (req: Request, res: Response) => {
      const parsed = paymentIdParamSchema.safeParse(req.params);
      if (!parsed.success) {
        throw HttpErrors.badRequest("Invalid payment ID.");
      }

      const client = createUserSupabaseClient(req.auth!.accessToken);
      const { data, error } = await client.rpc("update_payment_status", {
        p_payment_id: parsed.data.paymentId,
        p_new_status: req.body.status,
        p_note: req.body.note ?? null,
      });

      if (error || !data) {
        throw mapDatabaseError(error, "Failed to update payment status.");
      }

      res.json({ success: true, data });
    }
  );

  return router;
}
