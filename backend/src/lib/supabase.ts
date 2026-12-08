import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "../config/env.js";
import type { Database } from "../types/marketplace.types.js";
import { HttpErrors } from "../utils/errors.js";

function assertSupabaseEnv() {
  if (!env.isSupabaseConfigured) {
    throw HttpErrors.serviceUnavailable(
      "Backend Supabase credentials are not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY in backend/.env."
    );
  }
}

export function createAnonSupabaseClient(): SupabaseClient<Database> {
  assertSupabaseEnv();
  return createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Creates a per-request Supabase client scoped to the caller's JWT so
 * PostgreSQL Row Level Security (auth.uid()) enforces all permissions.
 */
export function createUserSupabaseClient(
  accessToken: string
): SupabaseClient<Database> {
  assertSupabaseEnv();
  return createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}
