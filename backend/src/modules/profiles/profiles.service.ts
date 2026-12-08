import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Database,
  UserRole,
} from "../../types/marketplace.types.js";
import { HttpErrors } from "../../utils/errors.js";

export interface TrustedProfile {
  userId: string;
  role: UserRole;
  fullName: string;
  email: string;
  location: string;
}

/**
 * Resolves the authenticated user's trusted role and profile strictly from
 * PostgreSQL (`public.workers` / `public.recruiters`), never from client claims.
 */
export async function resolveTrustedUserProfile(
  client: SupabaseClient<Database>,
  userId: string
): Promise<TrustedProfile> {
  const [workerRes, recruiterRes] = await Promise.all([
    client
      .from("workers")
      .select("id, full_name, email, location")
      .eq("id", userId)
      .maybeSingle(),
    client
      .from("recruiters")
      .select("id, full_name, email, location")
      .eq("id", userId)
      .maybeSingle(),
  ]);

  if (workerRes.error || recruiterRes.error) {
    throw HttpErrors.unauthorized("Unable to verify user profile.");
  }

  if (workerRes.data && recruiterRes.data) {
    throw HttpErrors.forbidden("Account has conflicting role records.");
  }

  if (workerRes.data) {
    return {
      userId: workerRes.data.id,
      role: "worker",
      fullName: workerRes.data.full_name,
      email: workerRes.data.email,
      location: workerRes.data.location,
    };
  }

  if (recruiterRes.data) {
    return {
      userId: recruiterRes.data.id,
      role: "recruiter",
      fullName: recruiterRes.data.full_name,
      email: recruiterRes.data.email,
      location: recruiterRes.data.location,
    };
  }

  throw HttpErrors.forbidden(
    "Authenticated account has no Worker or Recruiter profile."
  );
}
