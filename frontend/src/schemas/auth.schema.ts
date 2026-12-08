import { z } from "zod";
import { isValidPhoneNumber } from "../utils/validation.utils";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Enter a valid email address."),
  password: z
    .string()
    .min(1, "Password is required."),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    role: z.enum(["worker", "recruiter"]),
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(120, "Full name must be 120 characters or fewer.")
      .refine((val) => /[A-Za-z]/.test(val), {
        message: "Full name must contain letters.",
      }),
    email: z
      .string()
      .trim()
      .min(1, "Email address is required.")
      .email("Enter a valid email address."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(72, "Password must be 72 characters or fewer.")
      .refine((val) => /[A-Za-z]/.test(val) && /[0-9]/.test(val), {
        message: "Password must include at least one letter and one number.",
      }),
    confirmPassword: z
      .string()
      .min(1, "Please confirm your password."),
    phoneNumber: z
      .string()
      .trim()
      .min(1, "Phone number is required.")
      .refine((val) => isValidPhoneNumber(val), {
        message:
          "Enter a valid 10-digit mobile number or international number (e.g. +919876543210).",
      }),
    age: z
      .string()
      .trim()
      .min(1, "Age is required.")
      .refine((val) => /^\d+$/.test(val), {
        message: "Age must be a valid whole number.",
      })
      .refine(
        (val) => {
          const parsed = Number.parseInt(val, 10);
          return parsed >= 18 && parsed <= 120;
        },
        {
          message: "You must be at least 18 years old to register.",
        }
      ),
    location: z
      .string()
      .trim()
      .min(2, "Please select or detect your location.")
      .max(160, "Location name is too long."),
  })
  .superRefine((values, ctx) => {
    if (values.password !== values.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "Passwords do not match.",
      });
    }
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;
