import { requireSupabaseClient } from "../lib/supabase";
import type {
  CreateProfilePayload,
  Database,
  RoleAccountRow,
  UserProfile,
  UserRole,
} from "../types/auth.types";

const PROFILE_RETRY_DELAY_MS = 450;

const ACCOUNT_COLUMNS =
  "id, full_name, email, phone_number, age, location, created_at, updated_at" as const;

type RoleAccountInsert = Database["public"]["Tables"]["workers"]["Insert"];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isTransientProfileError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("network") ||
    lower.includes("fetch") ||
    lower.includes("timeout") ||
    lower.includes("temporarily")
  );
}

async function fetchRoleRecord(
  role: UserRole,
  userId: string
): Promise<RoleAccountRow | null> {
  const client = requireSupabaseClient();
  const query =
    role === "worker"
      ? client.from("workers").select(ACCOUNT_COLUMNS).eq("id", userId).maybeSingle()
      : client.from("recruiters").select(ACCOUNT_COLUMNS).eq("id", userId).maybeSingle();

  const { data, error } = await query;

  if (error) {
    throw new Error(
      `Unable to load your ${role} profile: ${error.message}`
    );
  }

  return data;
}

async function insertRoleRecord(role: UserRole, row: RoleAccountInsert) {
  const client = requireSupabaseClient();
  if (role === "worker") {
    return client.from("workers").insert(row).select(ACCOUNT_COLUMNS).single();
  }
  return client.from("recruiters").insert(row).select(ACCOUNT_COLUMNS).single();
}

/**
 * Resolves the authenticated user's profile from `public.workers` or
 * `public.recruiters`. Returns `null` when no record exists in either table.
 */
export async function fetchOwnProfile(
  userId: string
): Promise<UserProfile | null> {
  const [workerRecord, recruiterRecord] = await Promise.all([
    fetchRoleRecord("worker", userId),
    fetchRoleRecord("recruiter", userId),
  ]);

  if (workerRecord && recruiterRecord) {
    throw new Error(
      "Account conflict detected across worker and recruiter records. Please contact support."
    );
  }

  if (workerRecord) {
    return { ...workerRecord, role: "worker" };
  }

  if (recruiterRecord) {
    return { ...recruiterRecord, role: "recruiter" };
  }

  return null;
}

/**
 * Creates the user record in `public.workers` or `public.recruiters` based on
 * the registered role, retrying once automatically on transient network errors.
 */
export async function createOwnProfileWithRetry(
  payload: CreateProfilePayload,
  maxAttempts = 2
): Promise<UserProfile> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const { data, error } = await insertRoleRecord(payload.role, {
      id: payload.id,
      full_name: payload.full_name,
      email: payload.email,
      phone_number: payload.phone_number,
      age: payload.age,
      location: payload.location,
    });

    if (!error && data) {
      return { ...data, role: payload.role };
    }

    const message = error?.message ?? "Unknown database error.";
    lastError = new Error(message);

    if (error?.code === "23505") {
      const existing = await fetchOwnProfile(payload.id);
      if (existing) {
        if (existing.role !== payload.role) {
          throw new Error(
            `This account is already registered as a ${existing.role} and cannot register as a ${payload.role}.`
          );
        }
        return existing;
      }
    }

    if (attempt < maxAttempts && isTransientProfileError(message)) {
      await sleep(PROFILE_RETRY_DELAY_MS);
      continue;
    }

    break;
  }

  throw lastError ?? new Error(`Failed to save ${payload.role} record.`);
}
