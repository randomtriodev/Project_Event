import { z } from "zod";

export const eventIdParamSchema = z.object({
  eventId: z.string().uuid("Invalid event ID."),
});

export const roleIdParamSchema = z.object({
  roleId: z.string().uuid("Invalid job role ID."),
});

export const createJobRoleSchema = z.object({
  roleTitle: z
    .string()
    .trim()
    .min(2, "Role title must be at least 2 characters.")
    .max(120, "Role title must be 120 characters or fewer."),
  roleDescription: z
    .string()
    .trim()
    .max(600, "Role description must be 600 characters or fewer.")
    .optional()
    .nullable(),
  requiredWorkers: z
    .number()
    .int("Required workers must be a whole number.")
    .min(1, "Required workers must be greater than zero.")
    .max(10000, "Required workers cannot exceed 10,000."),
  payAmount: z
    .number()
    .min(0, "Pay amount cannot be negative.")
    .max(1000000, "Pay amount is too large."),
  skillsRequired: z
    .array(z.string().trim().min(1).max(60))
    .max(20)
    .optional()
    .default([]),
});

export const updateJobRoleSchema = z.object({
  roleTitle: z.string().trim().min(2).max(120).optional(),
  roleDescription: z.string().trim().max(600).optional().nullable(),
  requiredWorkers: z.number().int().min(1).max(10000).optional(),
  payAmount: z.number().min(0).max(1000000).optional(),
  skillsRequired: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
});

export type CreateJobRoleInput = z.infer<typeof createJobRoleSchema>;
export type UpdateJobRoleInput = z.infer<typeof updateJobRoleSchema>;
