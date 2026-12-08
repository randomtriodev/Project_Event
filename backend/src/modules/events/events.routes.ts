import { Router, type RequestHandler } from "express";
import { requireRole } from "../../middleware/auth.middleware.js";
import { writeRateLimiter } from "../../middleware/rate-limit.middleware.js";
import { validateBody } from "../../middleware/validate.middleware.js";
import {
  handleCancelEvent,
  handleCompleteEvent,
  handleCreateEvent,
  handleGetPublishedEvent,
  handleGetRecruiterEvent,
  handleListPublishedEvents,
  handleListRecruiterEvents,
  handlePublishEvent,
  handleUpdateEvent,
} from "./events.controller.js";
import { createEventSchema, updateEventSchema } from "./events.schema.js";

export function createEventRoutes(requireAuth: RequestHandler) {
  const router = Router();

  router.get("/events", handleListPublishedEvents);
  router.get("/events/:eventId", handleGetPublishedEvent);

  router.get(
    "/recruiter/events",
    requireAuth,
    requireRole("recruiter"),
    handleListRecruiterEvents
  );
  router.get(
    "/recruiter/events/:eventId",
    requireAuth,
    requireRole("recruiter"),
    handleGetRecruiterEvent
  );
  router.post(
    "/recruiter/events",
    requireAuth,
    requireRole("recruiter"),
    writeRateLimiter,
    validateBody(createEventSchema),
    handleCreateEvent
  );
  router.patch(
    "/recruiter/events/:eventId",
    requireAuth,
    requireRole("recruiter"),
    writeRateLimiter,
    validateBody(updateEventSchema),
    handleUpdateEvent
  );
  router.post(
    "/recruiter/events/:eventId/publish",
    requireAuth,
    requireRole("recruiter"),
    writeRateLimiter,
    handlePublishEvent
  );
  router.post(
    "/recruiter/events/:eventId/cancel",
    requireAuth,
    requireRole("recruiter"),
    writeRateLimiter,
    handleCancelEvent
  );
  router.post(
    "/recruiter/events/:eventId/complete",
    requireAuth,
    requireRole("recruiter"),
    writeRateLimiter,
    handleCompleteEvent
  );

  return router;
}
