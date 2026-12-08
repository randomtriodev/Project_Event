import { Router, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import { createUserSupabaseClient } from "../../lib/supabase.js";
import { requireRole } from "../../middleware/auth.middleware.js";
import { writeRateLimiter } from "../../middleware/rate-limit.middleware.js";
import { validateBody } from "../../middleware/validate.middleware.js";
import type { WorkerRow } from "../../types/marketplace.types.js";
import { HttpErrors, mapDatabaseError } from "../../utils/errors.js";

const updateWorkerProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  location: z.string().trim().min(2).max(160).optional(),
  avatarPath: z.string().trim().max(400).optional().nullable(),
  skills: z.array(z.string().trim().min(1).max(60)).max(25).optional(),
  experienceYears: z.number().int().min(0).max(70).optional(),
  experienceSummary: z.string().trim().max(600).optional().nullable(),
  languagesKnown: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
  preferredRoles: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  preferredLocations: z
    .array(z.string().trim().min(1).max(120))
    .max(20)
    .optional(),
  preferredShiftTimes: z
    .array(z.enum(["morning", "afternoon", "evening", "night"]))
    .max(4)
    .optional(),
  bio: z.string().trim().max(600).optional().nullable(),
  emergencyContactName: z.string().trim().max(120).optional().nullable(),
  emergencyContactPhone: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^\+?[1-9][0-9]{9,14}$/.test(v),
      "Invalid emergency contact phone number."
    )
    .optional()
    .nullable(),
});

function computeProfileCompletion(w: WorkerRow): number {
  const checks = [
    Boolean(w.full_name),
    Boolean(w.location),
    Boolean(w.avatar_path),
    w.skills.length > 0,
    Boolean(w.experience_summary) || w.experience_years > 0,
    w.languages_known.length > 0,
    w.preferred_roles.length > 0,
    w.preferred_locations.length > 0,
    w.preferred_shift_times.length > 0,
    Boolean(w.bio),
  ];
  const passed = checks.filter(Boolean).length;
  return Math.round((passed / checks.length) * 100);
}

export function createProfileRoutes(requireAuth: RequestHandler) {
  const router = Router();

  router.get(
    "/worker/profile",
    requireAuth,
    requireRole("worker"),
    async (req: Request, res: Response) => {
      const auth = req.auth!;
      const client = createUserSupabaseClient(auth.accessToken);
      const { data, error } = await client
        .from("workers")
        .select("*")
        .eq("id", auth.userId)
        .maybeSingle();

      if (error || !data) {
        throw HttpErrors.notFound("Worker profile not found.");
      }

      res.json({
        success: true,
        data: {
          profile: data,
          completionPercent: computeProfileCompletion(data),
        },
      });
    }
  );

  router.patch(
    "/worker/profile",
    requireAuth,
    requireRole("worker"),
    writeRateLimiter,
    validateBody(updateWorkerProfileSchema),
    async (req: Request, res: Response) => {
      const auth = req.auth!;
      const client = createUserSupabaseClient(auth.accessToken);
      const b = req.body;

      const { data, error } = await client
        .from("workers")
        .update({
          ...(b.fullName !== undefined ? { full_name: b.fullName } : {}),
          ...(b.location !== undefined ? { location: b.location } : {}),
          ...(b.avatarPath !== undefined ? { avatar_path: b.avatarPath } : {}),
          ...(b.skills !== undefined ? { skills: b.skills } : {}),
          ...(b.experienceYears !== undefined
            ? { experience_years: b.experienceYears }
            : {}),
          ...(b.experienceSummary !== undefined
            ? { experience_summary: b.experienceSummary }
            : {}),
          ...(b.languagesKnown !== undefined
            ? { languages_known: b.languagesKnown }
            : {}),
          ...(b.preferredRoles !== undefined
            ? { preferred_roles: b.preferredRoles }
            : {}),
          ...(b.preferredLocations !== undefined
            ? { preferred_locations: b.preferredLocations }
            : {}),
          ...(b.preferredShiftTimes !== undefined
            ? { preferred_shift_times: b.preferredShiftTimes }
            : {}),
          ...(b.bio !== undefined ? { bio: b.bio } : {}),
          ...(b.emergencyContactName !== undefined
            ? { emergency_contact_name: b.emergencyContactName }
            : {}),
          ...(b.emergencyContactPhone !== undefined
            ? {
                emergency_contact_phone:
                  b.emergencyContactPhone === ""
                    ? null
                    : b.emergencyContactPhone,
              }
            : {}),
        })
        .eq("id", auth.userId)
        .select("*")
        .single();

      if (error || !data) {
        throw mapDatabaseError(error, "Failed to update worker profile.");
      }

      res.json({
        success: true,
        data: {
          profile: data,
          completionPercent: computeProfileCompletion(data),
        },
      });
    }
  );

  return router;
}
