import crypto from "node:crypto";
import { Router, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import { createUserSupabaseClient } from "../../lib/supabase.js";
import { requireRole } from "../../middleware/auth.middleware.js";
import { writeRateLimiter } from "../../middleware/rate-limit.middleware.js";
import { validateBody } from "../../middleware/validate.middleware.js";
import { HttpErrors, mapDatabaseError } from "../../utils/errors.js";

const eventIdParamSchema = z.object({
  eventId: z.string().uuid("Invalid event ID."),
});

const assignmentIdParamSchema = z.object({
  assignmentId: z.string().uuid("Invalid assignment ID."),
});

const workerCheckinSchema = z
  .object({
    qrToken: z.string().trim().min(10).max(200).optional(),
    shortCode: z.string().trim().min(4).max(16).optional(),
  })
  .refine((v) => Boolean(v.qrToken || v.shortCode), {
    message: "Provide a QR token or manual check-in code.",
  });

const recruiterAttendanceSchema = z.object({
  status: z.enum(["present", "absent", "checked_in", "completed"]),
  reason: z.string().trim().max(300).optional().nullable(),
});

function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function generateShortCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i += 1) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

export function createAttendanceRoutes(requireAuth: RequestHandler) {
  const router = Router();

  // Recruiter generates a time-limited (15 min) event-specific QR check-in token
  router.post(
    "/recruiter/events/:eventId/checkin-token",
    requireAuth,
    requireRole("recruiter"),
    writeRateLimiter,
    async (req: Request, res: Response) => {
      const parsed = eventIdParamSchema.safeParse(req.params);
      if (!parsed.success) {
        throw HttpErrors.badRequest("Invalid event ID.");
      }

      const auth = req.auth!;
      const client = createUserSupabaseClient(auth.accessToken);
      const { data: ev, error: evErr } = await client
        .from("events")
        .select("id, recruiter_id, status")
        .eq("id", parsed.data.eventId)
        .eq("recruiter_id", auth.userId)
        .maybeSingle();

      if (evErr || !ev) {
        throw HttpErrors.notFound("Event not found or access denied.");
      }
      if (ev.status !== "published") {
        throw HttpErrors.conflict(
          "Check-in QR tokens can only be generated for published events."
        );
      }

      const rawToken = crypto.randomBytes(24).toString("hex");
      const tokenHash = hashToken(rawToken);
      const shortCode = generateShortCode();
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

      // Revoke older active tokens for this event
      await client
        .from("event_checkin_tokens")
        .update({ is_revoked: true })
        .eq("event_id", ev.id)
        .eq("recruiter_id", auth.userId)
        .eq("is_revoked", false);

      const { error: insErr } = await client
        .from("event_checkin_tokens")
        .insert({
          event_id: ev.id,
          recruiter_id: auth.userId,
          token_hash: tokenHash,
          short_code: shortCode,
          expires_at: expiresAt,
        });

      if (insErr) {
        throw mapDatabaseError(insErr, "Failed to generate check-in token.");
      }

      // QR payload contains ONLY eventId + cryptographic token (never worker PII)
      const qrPayload = JSON.stringify({
        type: "crewstage_checkin",
        eventId: ev.id,
        token: rawToken,
      });

      res.status(201).json({
        success: true,
        data: {
          eventId: ev.id,
          qrPayload,
          rawToken,
          shortCode,
          expiresAt,
        },
      });
    }
  );

  // Recruiter views confirmed/completed/no-show workers & attendance summary for an event
  router.get(
    "/recruiter/events/:eventId/attendance",
    requireAuth,
    requireRole("recruiter"),
    async (req: Request, res: Response) => {
      const parsed = eventIdParamSchema.safeParse(req.params);
      if (!parsed.success) {
        throw HttpErrors.badRequest("Invalid event ID.");
      }

      const auth = req.auth!;
      const client = createUserSupabaseClient(auth.accessToken);

      const { data: assignments, error } = await client
        .from("assignments")
        .select(
          "id, worker_id, job_role_id, status, agreed_pay, confirmed_at, job_roles!inner(role_title), workers!inner(full_name, location, age)"
        )
        .eq("event_id", parsed.data.eventId)
        .eq("recruiter_id", auth.userId)
        .in("status", ["confirmed", "completed", "no_show"]);

      if (error) {
        throw mapDatabaseError(error, "Failed to load attendance roster.");
      }

      const assignmentIds = (assignments ?? []).map((a) => a.id);
      const attMap = new Map<
        string,
        {
          id: string;
          status: string;
          check_in_method: string | null;
          checked_in_at: string | null;
          checked_out_at: string | null;
          correction_reason: string | null;
        }
      >();

      if (assignmentIds.length > 0) {
        const { data: records } = await client
          .from("attendance_records")
          .select("*")
          .in("assignment_id", assignmentIds);
        for (const r of records ?? []) {
          attMap.set(r.assignment_id, r);
        }
      }

      type JoinedRow = {
        id: string;
        worker_id: string;
        job_role_id: string;
        status: string;
        agreed_pay: number;
        confirmed_at: string | null;
        job_roles: { role_title: string };
        workers: { full_name: string; location: string; age: number };
      };

      const items = ((assignments ?? []) as JoinedRow[]).map((a) => {
        const att = attMap.get(a.id);
        return {
          assignment_id: a.id,
          worker_id: a.worker_id,
          worker_name: a.workers.full_name,
          worker_location: a.workers.location,
          worker_age: a.workers.age,
          role_title: a.job_roles.role_title,
          assignment_status: a.status,
          attendance_status: att?.status ?? "pending",
          check_in_method: att?.check_in_method ?? null,
          checked_in_at: att?.checked_in_at ?? null,
          checked_out_at: att?.checked_out_at ?? null,
          correction_reason: att?.correction_reason ?? null,
        };
      });

      const summary = {
        totalWorkers: items.length,
        pending: items.filter((i) => i.attendance_status === "pending").length,
        checkedIn: items.filter(
          (i) =>
            i.attendance_status === "checked_in" ||
            i.attendance_status === "present"
        ).length,
        completed: items.filter((i) => i.attendance_status === "completed")
          .length,
        absent: items.filter((i) => i.attendance_status === "absent").length,
      };

      res.json({ success: true, data: { summary, items } });
    }
  );

  // Recruiter manual mark / correction
  router.post(
    "/recruiter/assignments/:assignmentId/attendance",
    requireAuth,
    requireRole("recruiter"),
    writeRateLimiter,
    validateBody(recruiterAttendanceSchema),
    async (req: Request, res: Response) => {
      const parsed = assignmentIdParamSchema.safeParse(req.params);
      if (!parsed.success) {
        throw HttpErrors.badRequest("Invalid assignment ID.");
      }

      const client = createUserSupabaseClient(req.auth!.accessToken);
      const { data, error } = await client.rpc("recruiter_mark_attendance", {
        p_assignment_id: parsed.data.assignmentId,
        p_status: req.body.status,
        p_reason: req.body.reason ?? null,
      });

      if (error || !data) {
        throw mapDatabaseError(error, "Failed to update attendance.");
      }
      res.json({ success: true, data });
    }
  );

  // Worker QR or manual check-in
  router.post(
    "/worker/events/:eventId/checkin",
    requireAuth,
    requireRole("worker"),
    writeRateLimiter,
    validateBody(workerCheckinSchema),
    async (req: Request, res: Response) => {
      const parsed = eventIdParamSchema.safeParse(req.params);
      if (!parsed.success) {
        throw HttpErrors.badRequest("Invalid event ID.");
      }

      const client = createUserSupabaseClient(req.auth!.accessToken);
      let tokenHash = "";
      let method: "qr" | "manual" = "qr";

      if (req.body.qrToken) {
        let rawToken = String(req.body.qrToken).trim();
        if (rawToken.startsWith("{")) {
          try {
            const payload = JSON.parse(rawToken) as {
              eventId?: string;
              token?: string;
            };
            if (payload.eventId && payload.eventId !== parsed.data.eventId) {
              throw HttpErrors.forbidden(
                "This QR code belongs to a different event."
              );
            }
            rawToken = payload.token ?? rawToken;
          } catch (err) {
            if (err instanceof Error && err.message.includes("different event")) {
              throw err;
            }
          }
        }
        tokenHash = hashToken(rawToken);
      } else if (req.body.shortCode) {
        method = "manual";
        tokenHash = String(req.body.shortCode).trim().toUpperCase();
      }

      const { data, error } = await client.rpc("worker_qr_checkin", {
        p_event_id: parsed.data.eventId,
        p_token_hash: tokenHash,
        p_method: method,
      });

      if (error || !data) {
        throw mapDatabaseError(error, "Check-in failed.");
      }
      res.json({ success: true, data });
    }
  );

  // Worker checkout
  router.post(
    "/worker/assignments/:assignmentId/checkout",
    requireAuth,
    requireRole("worker"),
    writeRateLimiter,
    async (req: Request, res: Response) => {
      const parsed = assignmentIdParamSchema.safeParse(req.params);
      if (!parsed.success) {
        throw HttpErrors.badRequest("Invalid assignment ID.");
      }

      const client = createUserSupabaseClient(req.auth!.accessToken);
      const { data, error } = await client.rpc("worker_checkout", {
        p_assignment_id: parsed.data.assignmentId,
      });

      if (error || !data) {
        throw mapDatabaseError(error, "Check-out failed.");
      }
      res.json({ success: true, data });
    }
  );

  return router;
}
