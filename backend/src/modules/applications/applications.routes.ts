import { Router, type RequestHandler } from "express";
import { requireRole } from "../../middleware/auth.middleware.js";
import { writeRateLimiter } from "../../middleware/rate-limit.middleware.js";
import { validateBody } from "../../middleware/validate.middleware.js";
import {
  handleApproveApplication,
  handleListRecruiterApplications,
  handleListWorkerApplications,
  handleRejectApplication,
  handleSubmitApplication,
  handleWithdrawApplication,
} from "./applications.controller.js";
import { submitApplicationSchema } from "./applications.schema.js";

export function createApplicationRoutes(requireAuth: RequestHandler) {
  const router = Router();

  // Worker endpoints
  router.post(
    "/worker/roles/:roleId/applications",
    requireAuth,
    requireRole("worker"),
    writeRateLimiter,
    validateBody(submitApplicationSchema),
    handleSubmitApplication
  );

  router.get(
    "/worker/applications",
    requireAuth,
    requireRole("worker"),
    handleListWorkerApplications
  );

  router.post(
    "/worker/applications/:applicationId/withdraw",
    requireAuth,
    requireRole("worker"),
    writeRateLimiter,
    handleWithdrawApplication
  );

  // Recruiter endpoints
  router.get(
    "/recruiter/applications",
    requireAuth,
    requireRole("recruiter"),
    handleListRecruiterApplications
  );

  router.post(
    "/recruiter/applications/:applicationId/approve",
    requireAuth,
    requireRole("recruiter"),
    writeRateLimiter,
    handleApproveApplication
  );

  router.post(
    "/recruiter/applications/:applicationId/reject",
    requireAuth,
    requireRole("recruiter"),
    writeRateLimiter,
    handleRejectApplication
  );

  return router;
}
