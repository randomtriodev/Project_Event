import type { UserRole } from "../types/auth.types";

export const VALID_USER_ROLES: readonly UserRole[] = ["worker", "recruiter"];

export function isValidUserRole(value: unknown): value is UserRole {
  return value === "worker" || value === "recruiter";
}

export function getDashboardRouteForRole(
  role: UserRole
): "/(dashboard)/worker" | "/(dashboard)/recruiter" {
  return role === "worker" ? "/(dashboard)/worker" : "/(dashboard)/recruiter";
}

export class ProfileSetupPendingError extends Error {
  readonly recoverable = true;

  constructor(message: string) {
    super(message);
    this.name = "ProfileSetupPendingError";
  }
}

export function formatAuthErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    const msg = error.message;
    const lower = msg.toLowerCase();

    if (lower.includes("invalid login credentials")) {
      return "Incorrect email address or password.";
    }
    if (lower.includes("email not confirmed")) {
      return "Email confirmation is currently enabled in Supabase. Turn off 'Confirm email' under Authentication -> Providers -> Email for development, or confirm your email before logging in.";
    }
    if (lower.includes("user already registered")) {
      return "An account with this email already exists. Please log in instead.";
    }
    if (lower.includes("network request failed")) {
      return "Network error. Check your internet connection and Supabase URL in frontend/.env.";
    }
    return msg;
  }

  return "An unexpected error occurred. Please try again.";
}
