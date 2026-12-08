export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: unknown
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export const HttpErrors = {
  badRequest: (message: string, details?: unknown) =>
    new AppError(400, "BAD_REQUEST", message, details),
  unauthorized: (message = "Authentication required.") =>
    new AppError(401, "UNAUTHORIZED", message),
  forbidden: (message = "You do not have permission to perform this action.") =>
    new AppError(403, "FORBIDDEN", message),
  notFound: (message = "Requested resource was not found.") =>
    new AppError(404, "NOT_FOUND", message),
  conflict: (message: string) => new AppError(409, "CONFLICT", message),
  serviceUnavailable: (message: string) =>
    new AppError(503, "SERVICE_UNAVAILABLE", message),
};

/**
 * Translates known PostgreSQL / Supabase RPC error messages into clean HTTP errors
 * without leaking raw internal SQL or schema details.
 */
export function mapDatabaseError(
  error: { code?: string; message?: string } | null | undefined,
  fallbackMessage = "Database request failed."
): AppError {
  if (!error) {
    return new AppError(500, "INTERNAL_ERROR", fallbackMessage);
  }

  const message = (error.message ?? "").trim();
  const lower = message.toLowerCase();

  if (
    error.code === "23505" ||
    lower.includes("applications_unique_worker_role")
  ) {
    if (lower.includes("reviews_unique_per_assignment_direction")) {
      return HttpErrors.conflict(
        "You have already submitted a review for this assignment."
      );
    }
    if (lower.includes("idx_assignments_active_worker_role")) {
      return HttpErrors.conflict(
        "You already have an active assignment or offer for this job role."
      );
    }
    if (lower.includes("checkin_token_uses_unique_assignment")) {
      return HttpErrors.conflict("This QR check-in token has already been used.");
    }
    return HttpErrors.conflict("You have already applied for this job role.");
  }

  if (
    lower.includes("vacancy limit reached") ||
    lower.includes("already approved") ||
    lower.includes("only pending") ||
    lower.includes("cannot reduce required_workers") ||
    lower.includes("offer expired") ||
    lower.includes("already been used") ||
    lower.includes("already checked in") ||
    lower.includes("already checked out") ||
    lower.includes("no longer awaiting confirmation") ||
    lower.includes("no longer active") ||
    lower.includes("completed assignments") ||
    lower.includes("must check in before")
  ) {
    return HttpErrors.conflict(message);
  }

  if (
    lower.includes("only authenticated") ||
    lower.includes("only the recruiter who owns this event") ||
    lower.includes("only confirm your own") ||
    lower.includes("only decline your own") ||
    lower.includes("not a participant") ||
    lower.includes("do not have a confirmed assignment") ||
    lower.includes("row-level security")
  ) {
    return HttpErrors.forbidden(
      lower.includes("row-level security")
        ? "You do not have permission to modify this resource."
        : message
    );
  }

  if (lower.includes("not found")) {
    return HttpErrors.notFound(message);
  }

  if (
    error.code === "22P02" ||
    error.code === "23514" ||
    lower.includes("only be approved while") ||
    lower.includes("invalid") ||
    lower.includes("rating must be") ||
    lower.includes("correction reason is required")
  ) {
    return HttpErrors.badRequest(message || fallbackMessage);
  }

  return new AppError(500, "INTERNAL_ERROR", fallbackMessage);
}
