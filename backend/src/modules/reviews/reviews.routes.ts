import { Router, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import { createUserSupabaseClient } from "../../lib/supabase.js";
import { writeRateLimiter } from "../../middleware/rate-limit.middleware.js";
import { validateBody } from "../../middleware/validate.middleware.js";
import { HttpErrors, mapDatabaseError } from "../../utils/errors.js";

const userIdParamSchema = z.object({
  userId: z.string().uuid("Invalid user ID."),
});

const submitReviewSchema = z.object({
  assignmentId: z.string().uuid("Invalid assignment ID."),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional().nullable(),
});

export function createReviewRoutes(requireAuth: RequestHandler) {
  const router = Router();

  router.post(
    "/reviews",
    requireAuth,
    writeRateLimiter,
    validateBody(submitReviewSchema),
    async (req: Request, res: Response) => {
      const client = createUserSupabaseClient(req.auth!.accessToken);
      const { data, error } = await client.rpc("submit_assignment_review", {
        p_assignment_id: req.body.assignmentId,
        p_rating: req.body.rating,
        p_comment: req.body.comment ?? null,
      });

      if (error || !data) {
        throw mapDatabaseError(error, "Failed to submit review.");
      }

      res.status(201).json({ success: true, data });
    }
  );

  router.get(
    "/reviews/my",
    requireAuth,
    async (req: Request, res: Response) => {
      const auth = req.auth!;
      const client = createUserSupabaseClient(auth.accessToken);

      const { data, error } = await client
        .from("reviews")
        .select("*")
        .or(`reviewer_id.eq.${auth.userId},reviewee_id.eq.${auth.userId}`)
        .order("created_at", { ascending: false });

      if (error) {
        throw mapDatabaseError(error, "Failed to load reviews.");
      }

      const items = data ?? [];
      const received = items.filter(
        (r) => r.reviewee_id === auth.userId && r.moderation_status === "active"
      );
      const avg =
        received.length > 0
          ? Number(
              (
                received.reduce((sum, r) => sum + r.rating, 0) / received.length
              ).toFixed(1)
            )
          : null;

      res.json({
        success: true,
        data: {
          averageRating: avg,
          receivedCount: received.length,
          written: items.filter((r) => r.reviewer_id === auth.userId),
          received,
        },
      });
    }
  );

  router.get(
    "/reviews/summary/:userId",
    requireAuth,
    async (req: Request, res: Response) => {
      const parsed = userIdParamSchema.safeParse(req.params);
      if (!parsed.success) {
        throw HttpErrors.badRequest("Invalid user ID.");
      }

      const client = createUserSupabaseClient(req.auth!.accessToken);
      const { data, error } = await client
        .from("reviews")
        .select("id, rating, comment, direction, created_at")
        .eq("reviewee_id", parsed.data.userId)
        .eq("moderation_status", "active")
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) {
        throw mapDatabaseError(error, "Failed to load rating summary.");
      }

      const rows = data ?? [];
      const averageRating =
        rows.length > 0
          ? Number(
              (
                rows.reduce((sum, r) => sum + r.rating, 0) / rows.length
              ).toFixed(1)
            )
          : null;

      res.json({
        success: true,
        data: {
          averageRating,
          totalReviews: rows.length,
          reviews: rows,
        },
      });
    }
  );

  return router;
}
