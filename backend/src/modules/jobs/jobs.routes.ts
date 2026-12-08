import { Router, type RequestHandler } from "express";
import { requireRole } from "../../middleware/auth.middleware.js";
import { writeRateLimiter } from "../../middleware/rate-limit.middleware.js";
import { validateBody } from "../../middleware/validate.middleware.js";
import {
  handleAddJobRole,
  handleDeleteJobRole,
  handleGetPublishedJobRole,
  handleUpdateJobRole,
} from "./jobs.controller.js";
import { createJobRoleSchema, updateJobRoleSchema } from "./jobs.schema.js";

export function createJobRoutes(requireAuth: RequestHandler) {
  const router = Router();

  router.get("/jobs/:roleId", handleGetPublishedJobRole);

  router.post(
    "/recruiter/events/:eventId/roles",
    requireAuth,
    requireRole("recruiter"),
    writeRateLimiter,
    validateBody(createJobRoleSchema),
    handleAddJobRole
  );

  router.patch(
    "/recruiter/roles/:roleId",
    requireAuth,
    requireRole("recruiter"),
    writeRateLimiter,
    validateBody(updateJobRoleSchema),
    handleUpdateJobRole
  );

  router.delete(
    "/recruiter/roles/:roleId",
    requireAuth,
    requireRole("recruiter"),
    writeRateLimiter,
    handleDeleteJobRole
  );

  return router;
}
