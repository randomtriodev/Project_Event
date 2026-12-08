import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../types/auth.types";

const CHUNK_SIZE = 1800;

function sanitizeStorageKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9._-]/g, "_");
}

/**
 * Chunked Expo SecureStore adapter so Supabase Auth sessions exceeding
 * SecureStore's 2048-byte entry guideline persist reliably on Android and iOS.
 */
const secureStoreAdapter = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === "web") {
      try {
        return typeof window !== "undefined" ? window.localStorage.getItem(key) : null;
      } catch {
        return null;
      }
    }
    try {
      const safeKey = sanitizeStorageKey(key);
      const countRaw = await SecureStore.getItemAsync(`${safeKey}__count`);
      if (!countRaw) {
        return await SecureStore.getItemAsync(safeKey);
      }

      const chunkCount = Number.parseInt(countRaw, 10);
      if (!Number.isFinite(chunkCount) || chunkCount <= 0) {
        return null;
      }

      const chunks: string[] = [];
      for (let i = 0; i < chunkCount; i += 1) {
        const chunk = await SecureStore.getItemAsync(`${safeKey}__chunk_${i}`);
        if (chunk === null) {
          return null;
        }
        chunks.push(chunk);
      }
      return chunks.join("");
    } catch {
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === "web") {
      try {
        if (typeof window !== "undefined") {
          window.localStorage.setItem(key, value);
        }
      } catch {
        // Ignore storage quota errors in browser
      }
      return;
    }
    const safeKey = sanitizeStorageKey(key);
    await this.removeItem(key);

    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(safeKey, value);
      return;
    }

    const totalChunks = Math.ceil(value.length / CHUNK_SIZE);
    await SecureStore.setItemAsync(`${safeKey}__count`, String(totalChunks));
    for (let i = 0; i < totalChunks; i += 1) {
      const slice = value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
      await SecureStore.setItemAsync(`${safeKey}__chunk_${i}`, slice);
    }
  },

  async removeItem(key: string): Promise<void> {
    if (Platform.OS === "web") {
      try {
        if (typeof window !== "undefined") {
          window.localStorage.removeItem(key);
        }
      } catch {
        // Ignore storage errors in browser
      }
      return;
    }
    const safeKey = sanitizeStorageKey(key);
    try {
      const countRaw = await SecureStore.getItemAsync(`${safeKey}__count`);
      if (countRaw) {
        const chunkCount = Number.parseInt(countRaw, 10);
        if (Number.isFinite(chunkCount) && chunkCount > 0) {
          for (let i = 0; i < chunkCount; i += 1) {
            await SecureStore.deleteItemAsync(`${safeKey}__chunk_${i}`);
          }
        }
        await SecureStore.deleteItemAsync(`${safeKey}__count`);
      }
      await SecureStore.deleteItemAsync(safeKey);
    } catch {
      // Ignore cleanup failures for missing keys
    }
  },
};

function readSupabaseConfig(): {
  url: string;
  anonKey: string;
  isConfigured: boolean;
  errorMessage: string | null;
} {
  const rawUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? "").trim();
  const rawAnonKey = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();

  if (!rawUrl || !rawAnonKey) {
    return {
      url: rawUrl,
      anonKey: rawAnonKey,
      isConfigured: false,
      errorMessage:
        "Supabase credentials are not configured yet. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to frontend/.env and restart Expo.",
    };
  }

  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return {
        url: rawUrl,
        anonKey: rawAnonKey,
        isConfigured: false,
        errorMessage:
          "EXPO_PUBLIC_SUPABASE_URL must start with https:// or http://.",
      };
    }
  } catch {
    return {
      url: rawUrl,
      anonKey: rawAnonKey,
      isConfigured: false,
      errorMessage:
        "EXPO_PUBLIC_SUPABASE_URL is not a valid URL. Check frontend/.env.",
    };
  }

  return {
    url: rawUrl,
    anonKey: rawAnonKey,
    isConfigured: true,
    errorMessage: null,
  };
}

const config = readSupabaseConfig();

export const isSupabaseConfigured: boolean = config.isConfigured;
export const supabaseConfigError: string | null = config.errorMessage;

export const supabase: SupabaseClient<Database> | null = config.isConfigured
  ? createClient<Database>(config.url, config.anonKey, {
      auth: {
        storage: secureStoreAdapter,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

/**
 * Returns the initialized Supabase client or throws a clear configuration error
 * when credentials are missing from `.env`.
 */
export function requireSupabaseClient(): SupabaseClient<Database> {
  if (!supabase) {
    throw new Error(
      supabaseConfigError ??
        "Supabase client is not initialized. Check your .env configuration."
    );
  }
  return supabase;
}
