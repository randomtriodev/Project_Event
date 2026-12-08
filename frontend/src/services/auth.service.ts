import type { Session } from "@supabase/supabase-js";
import {
  formatAuthErrorMessage,
  isValidUserRole,
  ProfileSetupPendingError,
} from "../lib/auth";
import { requireSupabaseClient } from "../lib/supabase";
import type {
  LoginPayload,
  RegisterPayload,
  UserProfile,
} from "../types/auth.types";
import { normalizeEmail, normalizePhoneNumber } from "../utils/validation.utils";
import {
  createOwnProfileWithRetry,
  fetchOwnProfile,
} from "./profile.service";

export interface AuthenticatedAccount {
  session: Session;
  profile: UserProfile;
}

/**
 * Registers a user with Supabase Auth and creates their role record in
 * `public.workers` or `public.recruiters`. Includes safe recovery if an
 * Auth account exists without a matching role table row.
 */
export async function registerUserWithProfile(
  payload: RegisterPayload
): Promise<AuthenticatedAccount> {
  const client = requireSupabaseClient();
  const normalizedEmail = normalizeEmail(payload.email);
  const normalizedPhone = normalizePhoneNumber(payload.phoneNumber);
  const trimmedName = payload.fullName.trim();
  const trimmedLocation = payload.location.trim();

  // Recovery path 1: Current session already belongs to this user and lacks a profile
  const { data: currentSessionData } = await client.auth.getSession();
  const activeSession = currentSessionData.session;

  if (
    activeSession &&
    normalizeEmail(activeSession.user.email ?? "") === normalizedEmail
  ) {
    const existingProfile = await fetchOwnProfile(activeSession.user.id);
    if (existingProfile) {
      throw new Error(
        "An account with this email already exists. Please log in instead."
      );
    }

    try {
      const recoveredProfile = await createOwnProfileWithRetry({
        id: activeSession.user.id,
        full_name: trimmedName,
        email: normalizedEmail,
        phone_number: normalizedPhone,
        age: payload.age,
        role: payload.role,
        location: trimmedLocation,
      });
      return { session: activeSession, profile: recoveredProfile };
    } catch (err) {
      throw new ProfileSetupPendingError(
        `Account is authenticated, but saving your profile failed (${formatAuthErrorMessage(err)}). Tap Retry Profile Setup to finish.`
      );
    }
  }

  // Primary path: Create Supabase Auth account
  const { data: signUpData, error: signUpError } = await client.auth.signUp({
    email: normalizedEmail,
    password: payload.password,
    options: {
      data: {
        full_name: trimmedName,
        role: payload.role,
      },
    },
  });

  if (signUpError) {
    const isAlreadyRegistered = signUpError.message
      .toLowerCase()
      .includes("already registered");

    if (isAlreadyRegistered) {
      // Recovery path 2: If an earlier Auth registration succeeded and profile insert failed,
      // authenticate with matching password and complete profile ONLY if no profile exists yet.
      const { data: signInData, error: signInError } =
        await client.auth.signInWithPassword({
          email: normalizedEmail,
          password: payload.password,
        });

      if (signInError || !signInData.session) {
        if (
          signInError?.message.toLowerCase().includes("email not confirmed")
        ) {
          throw new Error(formatAuthErrorMessage(signInError));
        }
        throw new Error(
          "An account with this email already exists. Please log in instead."
        );
      }

      const existingProfile = await fetchOwnProfile(signInData.user.id);
      if (existingProfile) {
        await client.auth.signOut();
        throw new Error(
          "An account with this email already exists. Please log in instead."
        );
      }

      try {
        const recoveredProfile = await createOwnProfileWithRetry({
          id: signInData.user.id,
          full_name: trimmedName,
          email: normalizedEmail,
          phone_number: normalizedPhone,
          age: payload.age,
          role: payload.role,
          location: trimmedLocation,
        });
        return { session: signInData.session, profile: recoveredProfile };
      } catch (err) {
        throw new ProfileSetupPendingError(
          `Your login credentials were verified, but saving your profile failed (${formatAuthErrorMessage(err)}). Tap Retry Profile Setup to finish.`
        );
      }
    }

    throw new Error(formatAuthErrorMessage(signUpError));
  }

  if (!signUpData.user) {
    throw new Error("Registration did not return a user account.");
  }

  if (!signUpData.session) {
    throw new Error(
      "Account created, but email confirmation is enabled in your Supabase project. For this development phase, turn OFF 'Confirm email' in Supabase Dashboard (Authentication -> Providers -> Email) so registration signs in immediately."
    );
  }

  try {
    const createdProfile = await createOwnProfileWithRetry({
      id: signUpData.user.id,
      full_name: trimmedName,
      email: normalizedEmail,
      phone_number: normalizedPhone,
      age: payload.age,
      role: payload.role,
      location: trimmedLocation,
    });

    return {
      session: signUpData.session,
      profile: createdProfile,
    };
  } catch (err) {
    throw new ProfileSetupPendingError(
      `Your account was created, but saving your profile failed (${formatAuthErrorMessage(err)}). Tap Retry Profile Setup below to complete registration.`
    );
  }
}

/**
 * Authenticates via Supabase Auth, resolves the user's record from
 * `public.workers` or `public.recruiters`, and rejects missing/invalid roles.
 */
export async function loginAndLoadProfile(
  payload: LoginPayload
): Promise<AuthenticatedAccount> {
  const client = requireSupabaseClient();
  const normalizedEmail = normalizeEmail(payload.email);

  const { data, error } = await client.auth.signInWithPassword({
    email: normalizedEmail,
    password: payload.password,
  });

  if (error || !data.session || !data.user) {
    throw new Error(
      formatAuthErrorMessage(
        error ?? new Error("Unable to start an authenticated session.")
      )
    );
  }

  let profile: UserProfile | null = null;
  try {
    profile = await fetchOwnProfile(data.user.id);
  } catch (err) {
    await client.auth.signOut();
    throw new Error(formatAuthErrorMessage(err));
  }

  if (!profile) {
    await client.auth.signOut();
    throw new Error(
      "Your account has no profile record yet. Please register again to finish creating your profile before logging in."
    );
  }

  if (!isValidUserRole(profile.role)) {
    await client.auth.signOut();
    throw new Error(
      "Your profile has an unrecognized role and cannot access a dashboard."
    );
  }

  return {
    session: data.session,
    profile,
  };
}

/**
 * Signs out the current Supabase session and clears SecureStore persistence.
 */
export async function logoutCurrentSession(): Promise<void> {
  const client = requireSupabaseClient();
  const { error } = await client.auth.signOut();
  if (error) {
    throw new Error(formatAuthErrorMessage(error));
  }
}
