import { z } from "zod";

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const jobRoleFormSchema = z.object({
  roleTitle: z
    .string()
    .trim()
    .min(2, "Role title must be at least 2 characters.")
    .max(120, "Role title is too long."),
  roleDescription: z
    .string()
    .trim()
    .max(600, "Description must be 600 characters or fewer.")
    .optional(),
  requiredWorkers: z
    .string()
    .trim()
    .refine((v) => /^\d+$/.test(v) && Number.parseInt(v, 10) >= 1, {
      message: "Workers required must be at least 1.",
    }),
  payAmount: z
    .string()
    .trim()
    .refine(
      (v) => /^\d+(\.\d{1,2})?$/.test(v) && Number.parseFloat(v) >= 0,
      {
        message: "Enter a valid INR pay amount (0 or higher).",
      }
    ),
  skillsText: z.string().trim().max(300).optional(),
});

export type JobRoleFormValues = z.infer<typeof jobRoleFormSchema>;

export const eventFormSchema = z
  .object({
    eventName: z
      .string()
      .trim()
      .min(2, "Event name is required (at least 2 characters).")
      .max(160, "Event name is too long."),
    description: z.string().trim().max(2000).optional(),
    eventCategory: z.string().trim().max(80).optional(),
    venueName: z.string().trim().max(160).optional(),
    address: z
      .string()
      .trim()
      .min(3, "Full address is required.")
      .max(300, "Address is too long."),
    city: z
      .string()
      .trim()
      .min(2, "City is required.")
      .max(120, "City name is too long."),
    district: z.string().trim().max(120).optional(),
    eventDate: z
      .string()
      .trim()
      .regex(DATE_REGEX, "Use YYYY-MM-DD format (e.g. 2027-02-20)."),
    startTime: z
      .string()
      .trim()
      .regex(TIME_REGEX, "Use 24-hour HH:MM format (e.g. 09:00)."),
    endTime: z
      .string()
      .trim()
      .regex(TIME_REGEX, "Use 24-hour HH:MM format (e.g. 18:00)."),
    eventImagePath: z.string().trim().max(500).optional(),
  })
  .superRefine((values, ctx) => {
    if (values.endTime <= values.startTime) {
      ctx.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "End time must be after start time.",
      });
    }
  });

export type EventFormValues = z.infer<typeof eventFormSchema>;

export const applicationMessageSchema = z.object({
  applicationMessage: z
    .string()
    .trim()
    .max(500, "Message must be 500 characters or fewer.")
    .optional(),
});

export type ApplicationMessageValues = z.infer<typeof applicationMessageSchema>;
