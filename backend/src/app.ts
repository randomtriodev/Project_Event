import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import {
  createAuthMiddleware,
  type TokenVerifier,
} from "./middleware/auth.middleware.js";
import { errorMiddleware } from "./middleware/error.middleware.js";
import { apiRateLimiter } from "./middleware/rate-limit.middleware.js";
import { createApplicationRoutes } from "./modules/applications/applications.routes.js";
import { createAssignmentRoutes } from "./modules/assignments/assignments.routes.js";
import { createAttendanceRoutes } from "./modules/attendance/attendance.routes.js";
import { createEventRoutes } from "./modules/events/events.routes.js";
import { createJobRoutes } from "./modules/jobs/jobs.routes.js";
import { createNotificationRoutes } from "./modules/notifications/notifications.routes.js";
import { createPaymentRoutes } from "./modules/payments/payments.routes.js";
import { createProfileRoutes } from "./modules/profiles/profiles.routes.js";
import { createReviewRoutes } from "./modules/reviews/reviews.routes.js";
import { HttpErrors } from "./utils/errors.js";

export interface AppDependencies {
  verifyToken?: TokenVerifier;
}

export function createApp(deps: AppDependencies = {}) {
  const app = express();
  const requireAuth = createAuthMiddleware(deps.verifyToken);

  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (
          env.corsOrigins.includes("*") ||
          env.corsOrigins.includes(origin)
        ) {
          callback(null, true);
          return;
        }
        callback(HttpErrors.forbidden("CORS origin not allowed."));
      },
      credentials: false,
    })
  );
  app.use(express.json({ limit: "256kb" }));
  app.use("/api", apiRateLimiter);

  app.get("/health", (_req, res) => {
    res.json({
      success: true,
      data: {
        status: "ok",
        supabaseConfigured: env.isSupabaseConfigured,
      },
    });
  });

  app.use("/api", createEventRoutes(requireAuth));
  app.use("/api", createJobRoutes(requireAuth));
  app.use("/api", createApplicationRoutes(requireAuth));
  app.use("/api", createAssignmentRoutes(requireAuth));
  app.use("/api", createAttendanceRoutes(requireAuth));
  app.use("/api", createNotificationRoutes(requireAuth));
  app.use("/api", createPaymentRoutes(requireAuth));
  app.use("/api", createReviewRoutes(requireAuth));
  app.use("/api", createProfileRoutes(requireAuth));

  app.use((_req, _res, next) => {
    next(HttpErrors.notFound("Route not found."));
  });

  app.use(errorMiddleware);
  return app;
}
