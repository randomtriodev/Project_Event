import { Router, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import { createUserSupabaseClient } from "../../lib/supabase.js";
import { writeRateLimiter } from "../../middleware/rate-limit.middleware.js";
import { validateBody } from "../../middleware/validate.middleware.js";
import { HttpErrors, mapDatabaseError } from "../../utils/errors.js";

const notificationIdParamSchema = z.object({
  notificationId: z.string().uuid("Invalid notification ID."),
});

const registerPushTokenSchema = z.object({
  expoPushToken: z.string().trim().min(10).max(300),
  platform: z.enum(["ios", "android", "web"]),
});

export function createNotificationRoutes(requireAuth: RequestHandler) {
  const router = Router();

  router.get(
    "/notifications",
    requireAuth,
    async (req: Request, res: Response) => {
      const auth = req.auth!;
      const client = createUserSupabaseClient(auth.accessToken);

      const { data, error } = await client
        .from("notifications")
        .select("*")
        .eq("recipient_id", auth.userId)
        .order("created_at", { ascending: false })
        .limit(60);

      if (error) {
        throw mapDatabaseError(error, "Failed to load notifications.");
      }

      const items = data ?? [];
      const unreadCount = items.filter((n) => !n.is_read).length;

      res.json({
        success: true,
        data: { items, unreadCount },
      });
    }
  );

  router.post(
    "/notifications/:notificationId/read",
    requireAuth,
    writeRateLimiter,
    async (req: Request, res: Response) => {
      const parsed = notificationIdParamSchema.safeParse(req.params);
      if (!parsed.success) {
        throw HttpErrors.badRequest("Invalid notification ID.");
      }

      const auth = req.auth!;
      const client = createUserSupabaseClient(auth.accessToken);

      const { data, error } = await client
        .from("notifications")
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq("id", parsed.data.notificationId)
        .eq("recipient_id", auth.userId)
        .select("*")
        .maybeSingle();

      if (error) {
        throw mapDatabaseError(error, "Failed to mark notification read.");
      }
      if (!data) {
        throw HttpErrors.notFound("Notification not found.");
      }

      res.json({ success: true, data });
    }
  );

  router.post(
    "/notifications/read-all",
    requireAuth,
    writeRateLimiter,
    async (req: Request, res: Response) => {
      const auth = req.auth!;
      const client = createUserSupabaseClient(auth.accessToken);

      const { error } = await client
        .from("notifications")
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq("recipient_id", auth.userId)
        .eq("is_read", false);

      if (error) {
        throw mapDatabaseError(error, "Failed to mark all notifications read.");
      }

      res.json({ success: true, data: { updated: true } });
    }
  );

  router.post(
    "/notifications/push-token",
    requireAuth,
    writeRateLimiter,
    validateBody(registerPushTokenSchema),
    async (req: Request, res: Response) => {
      const auth = req.auth!;
      const client = createUserSupabaseClient(auth.accessToken);

      const { error } = await client.from("device_push_tokens").upsert(
        {
          user_id: auth.userId,
          expo_push_token: req.body.expoPushToken,
          platform: req.body.platform,
        },
        { onConflict: "user_id,expo_push_token" }
      );

      if (error) {
        throw mapDatabaseError(error, "Failed to register push token.");
      }

      res.json({ success: true, data: { registered: true } });
    }
  );

  return router;
}
