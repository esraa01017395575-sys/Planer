import type { Request, Response, NextFunction } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createUserScopedClient, getEnvStatus, supabaseAdmin } from "../services/supabase";

export interface AuthenticatedUser {
  id: string;
  email: string | null;
  token: string;
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthenticatedUser;
  userDb?: SupabaseClient;
}

/**
 * Verifies the caller's Supabase JWT from Authorization: Bearer <token>.
 * Never trusts spoofable headers such as x-user-id and never falls back to a default UUID.
 */
export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!supabaseAdmin) {
    const status = getEnvStatus();
    res.status(503).json({
      error: "Supabase is not configured on the server.",
      code: "SUPABASE_UNCONFIGURED",
      missingEnv: status.missingSupabaseVars,
    });
    return;
  }

  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      error: "Authentication required. Please sign in and retry.",
      code: "UNAUTHORIZED",
    });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({
      error: "Missing access token.",
      code: "UNAUTHORIZED",
    });
    return;
  }

  try {
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data?.user?.id) {
      res.status(401).json({
        error: "Invalid or expired access token.",
        code: "INVALID_TOKEN",
      });
      return;
    }

    const userDb = createUserScopedClient(token) || supabaseAdmin;
    req.authUser = {
      id: data.user.id,
      email: data.user.email || null,
      token,
    };
    req.userDb = userDb;
    next();
  } catch (err: any) {
    console.error("[auth] Failed to verify JWT:", err?.message || err);
    res.status(401).json({
      error: "Failed to verify authentication token.",
      code: "AUTH_ERROR",
    });
  }
}

export function getAuthContext(req: AuthenticatedRequest): {
  userId: string;
  db: SupabaseClient;
  token: string;
} {
  if (!req.authUser || !req.userDb) {
    throw new Error("requireAuth middleware was not executed for this route.");
  }
  return {
    userId: req.authUser.id,
    db: req.userDb,
    token: req.authUser.token,
  };
}
