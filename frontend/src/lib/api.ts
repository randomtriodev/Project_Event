import { Platform } from "react-native";
import { supabase } from "./supabase";

function resolveApiBaseUrl(): string {
  const configured = (process.env.EXPO_PUBLIC_API_URL ?? "").trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  return Platform.OS === "android"
    ? "http://10.0.2.2:4000"
    : "http://localhost:4000";
}

export const API_BASE_URL = resolveApiBaseUrl();

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 500, code = "API_ERROR") {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
  }
}

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: {
    code?: string;
    message?: string;
  };
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
    requireAuth?: boolean;
  } = {}
): Promise<T> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    } else if (options.requireAuth) {
      throw new ApiRequestError(
        "Your session has expired. Please log in again.",
        401,
        "UNAUTHORIZED"
      );
    }
  } else if (options.requireAuth) {
    throw new ApiRequestError(
      "Supabase is not configured. Add credentials to frontend/.env.",
      503,
      "CONFIG_MISSING"
    );
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiRequestError(
      `Cannot reach the CrewStage backend API at ${API_BASE_URL}. Start the backend server (npm run dev in backend/) and try again.`,
      503,
      "NETWORK_UNAVAILABLE"
    );
  }

  let json: ApiEnvelope<T> | null = null;
  try {
    json = (await response.json()) as ApiEnvelope<T>;
  } catch {
    json = null;
  }

  if (!response.ok || !json?.success) {
    const message =
      json?.error?.message ??
      `Request failed with status ${response.status}.`;
    const code = json?.error?.code ?? "API_ERROR";
    throw new ApiRequestError(message, response.status, code);
  }

  return json.data as T;
}
