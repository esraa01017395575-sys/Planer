import { supabase } from "./supabase";

/**
 * Performs an authenticated request to backend /api/* endpoints using the caller's
 * real Supabase JWT access token (never spoofable headers like x-user-id).
 */
export async function authFetch(
  input: string,
  init: RequestInit = {}
): Promise<Response> {
  const { data } = await supabase.auth.getSession();
  const accessToken = data.session?.access_token;

  const headers = new Headers(init.headers || {});
  if (accessToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  return fetch(input, {
    ...init,
    headers,
  });
}
