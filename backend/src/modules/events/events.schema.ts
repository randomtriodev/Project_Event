import { z } from "zod";

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isTimeAfter(startTime: string, endTime: string): boolean {
  return endTime.slice(0, 5) > startTime.slice(0, 5);
}

export const uuidParamSchema = z.object({
  eventId: z.string().uuid("Invalid event ID."),
});

export const initialRoleInputSchema = z.object({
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

export const createEventSchema = z
  .object({
    eventName: z
      .string()
      .trim()
      .min(2, "Event name is required (at least 2 characters).")
      .max(160, "Event name must be 160 characters or fewer."),
    description: z
      .string()
      .trim()
      .max(2000, "Description must be 2000 characters or fewer.")
      .optional()
      .nullable(),
    eventCategory: z
      .string()
      .trim()
      .max(80, "Category must be 80 characters or fewer.")
      .optional()
      .nullable(),
    venueName: z
      .string()
      .trim()
      .max(160, "Venue name must be 160 characters or fewer.")
      .optional()
      .nullable(),
    address: z
      .string()
      .trim()
      .min(3, "Full address is required.")
      .max(300, "Address must be 300 characters or fewer."),
    city: z
      .string()
      .trim()
      .min(2, "City is required.")
      .max(120, "City must be 120 characters or fewer."),
    district: z
      .string()
      .trim()
      .max(120, "District must be 120 characters or fewer.")
      .optional()
      .nullable(),
    state: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .optional()
      .default("Tamil Nadu"),
    latitude: z.number().min(-90).max(90).optional().nullable(),
    longitude: z.number().min(-180).max(180).optional().nullable(),
    eventDate: z
      .string()
      .trim()
      .regex(DATE_REGEX, "Event date must use YYYY-MM-DD format."),
    startTime: z
      .string()
      .trim()
      .regex(TIME_REGEX, "Start time must use HH:MM format."),
    endTime: z
      .string()
      .trim()
      .regex(TIME_REGEX, "End time must use HH:MM format."),
    eventImagePath: z
      .string()
      .trim()
      .max(500)
      .optional()
      .nullable(),
    publishImmediately: z.boolean().optional().default(false),
    roles: z.array(initialRoleInputSchema).max(30).optional().default([]),
  })
  .superRefine((values, ctx) => {
    if (!isTimeAfter(values.startTime, values.endTime)) {
      ctx.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "End time must be after start time.",
      });
    }
    if (values.publishImmediately && values.roles.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["roles"],
        message: "An event must have at least one valid job role before publishing.",
      });
    }
  });

export const updateEventSchema = z
  .object({
    eventName: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().max(2000).optional().nullable(),
    eventCategory: z.string().trim().max(80).optional().nullable(),
    venueName: z.string().trim().max(160).optional().nullable(),
    address: z.string().trim().min(3).max(300).optional(),
    city: z.string().trim().min(2).max(120).optional(),
    district: z.string().trim().max(120).optional().nullable(),
    state: z.string().trim().min(2).max(80).optional(),
    latitude: z.number().min(-90).max(90).optional().nullable(),
    longitude: z.number().min(-180).max(180).optional().nullable(),
    eventDate: z.string().trim().regex(DATE_REGEX).optional(),
    startTime: z.string().trim().regex(TIME_REGEX).optional(),
    endTime: z.string().trim().regex(TIME_REGEX).optional(),
    eventImagePath: z.string().trim().max(500).optional().nullable(),
  })
  .superRefine((values, ctx) => {
    if (
      values.startTime &&
      values.endTime &&
      !isTimeAfter(values.startTime, values.endTime)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "End time must be after start time.",
      });
    }
  });

export const cancelEventBodySchema = z.object({
  reason: z.string().trim().max(400).optional().nullable(),
});

function isValidCalendarDate(dateStr: string): boolean {
  if (!DATE_REGEX.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export const discoveryQuerySchema = z
  .object({
    search: z.string().trim().max(120).optional(),
    city: z.string().trim().max(120).optional(),
    district: z.string().trim().max(120).optional(),
    eventDate: z
      .string()
      .trim()
      .refine(isValidCalendarDate, "Invalid eventDate (expected YYYY-MM-DD).")
      .optional(),
    startDate: z
      .string()
      .trim()
      .refine(isValidCalendarDate, "Invalid startDate (expected YYYY-MM-DD).")
      .optional(),
    endDate: z
      .string()
      .trim()
      .refine(isValidCalendarDate, "Invalid endDate (expected YYYY-MM-DD).")
      .optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    radiusKm: z.coerce.number().min(1).max(500).optional(),
    roleTitle: z.string().trim().max(120).optional(),
    eventCategory: z.string().trim().max(80).optional(),
    minPay: z.coerce.number().min(0).optional(),
    maxPay: z.coerce.number().min(0).optional(),
    preferredTime: z
      .enum(["morning", "afternoon", "evening", "night"])
      .optional(),
    timeStart: z.string().trim().regex(TIME_REGEX).optional(),
    timeEnd: z.string().trim().regex(TIME_REGEX).optional(),
    sortBy: z
      .enum([
        "date_asc",
        "date_desc",
        "pay_desc",
        "pay_asc",
        "nearest",
        "recent",
      ])
      .default("date_asc"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .superRefine((values, ctx) => {
    if (values.startDate && values.endDate && values.endDate < values.startDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "endDate must be on or after startDate.",
      });
    }
    if (
      values.minPay !== undefined &&
      values.maxPay !== undefined &&
      values.maxPay < values.minPay
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["maxPay"],
        message: "maxPay must be greater than or equal to minPay.",
      });
    }
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type DiscoveryQueryInput = z.infer<typeof discoveryQuerySchema>;
