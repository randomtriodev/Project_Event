import type { NextFunction, Request, Response } from "express";
import {
  createAnonSupabaseClient,
  createUserSupabaseClient,
} from "../lib/supabase.js";
import { resolveTrustedUserProfile } from "../modules/profiles/profiles.service.js";
import type {
  AuthenticatedUserContext,
  UserRole,
} from "../types/marketplace.types.js";
import { HttpErrors } from "../utils/errors.js";

export type TokenVerifier = (
  accessToken: string
) => Promise<AuthenticatedUserContext>;

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedUserContext;
    }
  }
}

export async function defaultTokenVerifier(
  accessToken: string
): Promise<AuthenticatedUserContext> {
  const anonClient = createAnonSupabaseClient();
  const { data, error } = await anonClient.auth.getUser(accessToken);

  if (error || !data.user) {
    throw HttpErrors.unauthorized("Invalid or expired authentication token.");
  }

  const userClient = createUserSupabaseClient(accessToken);
  const profile = await resolveTrustedUserProfile(userClient, data.user.id);

  return {
    userId: profile.userId,
    email: profile.email,
    role: profile.role,
    fullName: profile.fullName,
    location: profile.location,
    accessToken,
  };
}

export function createAuthMiddleware(
  verifyToken: TokenVerifier = defaultTokenVerifier
) {
  return async function requireAuth(
    req: Request,
    _res: Response,
    next: NextFunction
  ): Promise<void> {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      next(HttpErrors.unauthorized("Missing Bearer authorization token."));
      return;
    }

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) {
      next(HttpErrors.unauthorized("Empty Bearer authorization token."));
      return;
    }

    try {
      req.auth = await verifyToken(token);
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireRole(expectedRole: UserRole) {
  return function checkRole(
    req: Request,
    _res: Response,
    next: NextFunction
  ): void {
    if (!req.auth) {
      next(HttpErrors.unauthorized());
      return;
    }
    if (req.auth.role !== expectedRole) {
      next(
        HttpErrors.forbidden(
          `This action is restricted to ${expectedRole} accounts.`
        )
      );
      return;
    }
    next();
  };
}
