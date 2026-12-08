import { z } from "zod";

export const roleIdParamSchema = z.object({
  roleId: z.string().uuid("Invalid job role ID."),
});

export const applicationIdParamSchema = z.object({
  applicationId: z.string().uuid("Invalid application ID."),
});

export const submitApplicationSchema = z.object({
  applicationMessage: z
    .string()
    .trim()
    .max(500, "Application message must be 500 characters or fewer.")
    .optional()
    .nullable(),
});

export const recruiterApplicationsQuerySchema = z.object({
  eventId: z.string().uuid("Invalid event ID filter.").optional(),
  status: z
    .enum(["pending", "approved", "rejected", "withdrawn"])
    .optional(),
});

export type SubmitApplicationInput = z.infer<typeof submitApplicationSchema>;
export type RecruiterApplicationsQueryInput = z.infer<
  typeof recruiterApplicationsQuerySchema
>;
