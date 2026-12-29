import { createClient, SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "";
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || "";
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

const supabaseKey = supabaseServiceKey || supabaseAnonKey;

export const supabaseAdmin: SupabaseClient | null =
  supabaseUrl && supabaseKey
    ? createClient(supabaseUrl, supabaseKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      })
    : null;

export interface EnvStatus {
  supabaseConfigured: boolean;
  hasServiceRoleKey: boolean;
  missingSupabaseVars: string[];
  githubTokenConfigured: boolean;
  geminiKeyConfigured: boolean;
  openaiKeyConfigured: boolean;
  githubModel: string;
}

/**
 * Returns safe boolean/name-only environment diagnostics (never exposes secret values).
 */
export function getEnvStatus(): EnvStatus {
  const missingSupabaseVars: string[] = [];
  if (!supabaseUrl) missingSupabaseVars.push("VITE_SUPABASE_URL");
  if (!supabaseAnonKey && !supabaseServiceKey) {
    missingSupabaseVars.push("VITE_SUPABASE_ANON_KEY");
  }

  return {
    supabaseConfigured: Boolean(supabaseAdmin),
    hasServiceRoleKey: Boolean(supabaseServiceKey),
    missingSupabaseVars,
    githubTokenConfigured: Boolean(process.env.GITHUB_TOKEN),
    geminiKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
    openaiKeyConfigured: Boolean(process.env.OPENAI_API_KEY),
    githubModel: process.env.GITHUB_MODEL || "openai/gpt-4o-mini",
  };
}

/**
 * Creates a Supabase client scoped to the caller's verified JWT so Row-Level Security (RLS)
 * is enforced even when SUPABASE_SERVICE_ROLE_KEY is not set on the server.
 */
export function createUserScopedClient(accessToken: string): SupabaseClient | null {
  if (!supabaseUrl || !supabaseAnonKey) {
    return supabaseAdmin;
  }
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

export function getSupabaseConfig() {
  return {
    supabaseUrl,
    supabaseAnonKey,
    hasServiceRoleKey: Boolean(supabaseServiceKey),
    isConfigured: Boolean(supabaseAdmin),
  };
}

if (!supabaseAdmin) {
  console.warn(
    `[server] Supabase is not configured. Missing env vars: ${getEnvStatus().missingSupabaseVars.join(", ")}. Protected database routes will return HTTP 503.`
  );
} else if (!supabaseServiceKey) {
  console.warn(
    "[server] SUPABASE_SERVICE_ROLE_KEY is not set. Server queries will run through the caller's verified JWT under Supabase RLS."
  );
}
