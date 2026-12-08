import "dotenv/config";

function parseCorsOrigins(raw: string | undefined): string[] {
  if (!raw) return ["http://localhost:8081"];
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function isValidHttpUrl(value: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const portRaw = Number.parseInt(process.env.PORT ?? "4000", 10);
const supabaseUrl = (process.env.SUPABASE_URL ?? "").trim();
const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY ?? "").trim();

export const env = {
  port: Number.isFinite(portRaw) && portRaw > 0 ? portRaw : 4000,
  supabaseUrl,
  supabaseAnonKey,
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGINS),
  isSupabaseConfigured:
    isValidHttpUrl(supabaseUrl) && supabaseAnonKey.length > 0,
} as const;
