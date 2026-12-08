import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import {
  isSupabaseConfigured,
  supabase,
  supabaseConfigError,
} from "../lib/supabase";
import {
  loginAndLoadProfile,
  logoutCurrentSession,
  registerUserWithProfile,
} from "../services/auth.service";
import { fetchOwnProfile } from "../services/profile.service";
import type {
  LoginPayload,
  RegisterPayload,
  UserProfile,
} from "../types/auth.types";

interface AuthContextValue {
  session: Session | null;
  profile: UserProfile | null;
  isInitializing: boolean;
  isConfigured: boolean;
  configError: string | null;
  authError: string | null;
  clearAuthError: () => void;
  register: (payload: RegisterPayload) => Promise<UserProfile>;
  login: (payload: LoginPayload) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  // Prevents onAuthStateChange from prematurely clearing a mid-flight signUp session
  // before `profiles` insert completes.
  const isAuthActionInFlightRef = useRef<boolean>(false);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const hydrateFromSession = useCallback(
    async (nextSession: Session | null): Promise<UserProfile | null> => {
      if (!nextSession) {
        setSession(null);
        setProfile(null);
        return null;
      }

      const loadedProfile = await fetchOwnProfile(nextSession.user.id);
      if (!loadedProfile) {
        if (supabase) {
          await supabase.auth.signOut();
        }
        setSession(null);
        setProfile(null);
        setAuthError(
          "Your previous session did not have a completed profile. Please log in or register again."
        );
        return null;
      }

      setSession(nextSession);
      setProfile(loadedProfile);
      setAuthError(null);
      return loadedProfile;
    },
    []
  );

  useEffect(() => {
    let isMounted = true;

    async function bootstrapSession() {
      if (!isSupabaseConfigured || !supabase) {
        if (isMounted) {
          setIsInitializing(false);
        }
        return;
      }

      try {
        const { data, error } = await supabase.auth.getSession();
        if (!isMounted) return;

        if (error) {
          setAuthError(error.message);
          setSession(null);
          setProfile(null);
        } else {
          await hydrateFromSession(data.session);
        }
      } catch (err) {
        if (!isMounted) return;
        setAuthError(
          err instanceof Error
            ? err.message
            : "Failed to restore your authentication session."
        );
      } finally {
        if (isMounted) {
          setIsInitializing(false);
        }
      }
    }

    void bootstrapSession();

    if (!supabase) {
      return () => {
        isMounted = false;
      };
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return;
      if (isAuthActionInFlightRef.current) return;

      if (event === "SIGNED_OUT" || !nextSession) {
        setSession(null);
        setProfile(null);
        return;
      }

      if (event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
        setSession(nextSession);
        return;
      }

      if (event === "SIGNED_IN") {
        void hydrateFromSession(nextSession).catch((err) => {
          if (!isMounted) return;
          setAuthError(
            err instanceof Error
              ? err.message
              : "Failed to load user profile."
          );
        });
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [hydrateFromSession]);

  const register = useCallback(
    async (payload: RegisterPayload): Promise<UserProfile> => {
      isAuthActionInFlightRef.current = true;
      setAuthError(null);
      try {
        const result = await registerUserWithProfile(payload);
        setSession(result.session);
        setProfile(result.profile);
        return result.profile;
      } finally {
        isAuthActionInFlightRef.current = false;
      }
    },
    []
  );

  const login = useCallback(
    async (payload: LoginPayload): Promise<UserProfile> => {
      isAuthActionInFlightRef.current = true;
      setAuthError(null);
      try {
        const result = await loginAndLoadProfile(payload);
        setSession(result.session);
        setProfile(result.profile);
        return result.profile;
      } finally {
        isAuthActionInFlightRef.current = false;
      }
    },
    []
  );

  const logout = useCallback(async (): Promise<void> => {
    isAuthActionInFlightRef.current = true;
    setAuthError(null);
    try {
      if (isSupabaseConfigured && supabase) {
        await logoutCurrentSession();
      }
      setSession(null);
      setProfile(null);
    } finally {
      isAuthActionInFlightRef.current = false;
    }
  }, []);

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    if (!session) return null;
    const loaded = await fetchOwnProfile(session.user.id);
    setProfile(loaded);
    return loaded;
  }, [session]);

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        isInitializing,
        isConfigured: isSupabaseConfigured,
        configError: supabaseConfigError,
        authError,
        clearAuthError,
        register,
        login,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider.");
  }
  return ctx;
}
