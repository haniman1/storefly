import type { Request, Response, NextFunction } from "express";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { findNeonUser } from "../services/neonUser.js";
import { prisma } from "../config/prisma.js";

// 1. Authenticated user structure
export interface AuthUser {
  id: string;
  name: string | null;
  email: string;
  role: "admin" | "merchant" | "customer";
  store_id: number | null;
}

// 2. Extend Express Request
export interface AuthenticateRequest extends Request {
  user?: AuthUser;
}

// 3. Neon Auth configuration
const NEON_AUTH_JWKS_URL = process.env.NEON_AUTH_JWKS_URL;
const NEON_AUTH_BASE_URL = process.env.NEON_AUTH_BASE_URL;

let neonIssuer: string | null = null;

let neonJWKS: ReturnType<typeof createRemoteJWKSet> | null = null;

// 4. Initialize Neon Auth
try {
  if (NEON_AUTH_JWKS_URL && NEON_AUTH_BASE_URL) {
    neonJWKS = createRemoteJWKSet(new URL(NEON_AUTH_JWKS_URL));

    neonIssuer = NEON_AUTH_BASE_URL.replace(/\/$/, "");
  }
} catch (error) {
  console.error("Neon Auth initialization error:", error);
}

// 5. Verify JWT and identify user
export const verifyAuthToken = async (
  token: string,
): Promise<AuthUser | null> => {
  if (!token || !neonJWKS || !neonIssuer) {
    return null;
  }

  try {
    // Verify token signature, issuer and expiration
    const { payload } = await jwtVerify(token, neonJWKS, {
      issuer: neonIssuer,
    });

    // Extract user information
    const userId = String(payload.sub || payload.id || "");

    const userEmail = String(payload.email || "")
      .trim()
      .toLowerCase();

    if (!userId && !userEmail) {
      return null;
    }

    // Find user in Neon Auth database
    const user = await findNeonUser({
      ...(userId ? { id: userId } : {}),
      ...(userEmail ? { email: userEmail } : {}),
    });

    if (!user || !user.id || !user.email) {
      return null;
    }

    // User information
    const effectiveId = user.id;

    const effectiveName =
      user.name || String(payload.name || user.email.split("@")[0]);

    const effectiveEmail = user.email;

    // Validate user role
    const allowedRoles = ["admin", "merchant", "customer"] as const;

    if (
      user.role &&
      !allowedRoles.includes(user.role as (typeof allowedRoles)[number])
    ) {
      return null;
    }

    const role: AuthUser["role"] =
      (user.role as AuthUser["role"]) || "customer";

    // Find merchant store
    let store_id: number | null = null;

    if (role === "merchant") {
      const store = await prisma.stores.findFirst({
        where: {
          merchant_id: effectiveId,
        },
        select: {
          id: true,
        },
      });

      store_id = store?.id ?? null;
    }

    // Return authenticated user
    return {
      id: effectiveId,
      name: effectiveName,
      email: effectiveEmail,
      role,
      store_id,
    };
  } catch (error) {
    console.error("Token verification failed:", error);
    return null;
  }
};

// 6. Express authentication middleware
export const requireAuth = async (
  req: AuthenticateRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    // Get authorization header
    const authHeader = req.headers.authorization;

    // Check Bearer token format
    const match = authHeader?.match(/^Bearer\s+(.+)$/i);

    if (!match) {
      res.status(401).json({
        success: false,
        message: "Authentication required. Please login.",
      });
      return;
    }

    // Extract token
    const token = match[1];

    // Verify token
    const user = await verifyAuthToken(token);

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Invalid or expired authentication token.",
      });
      return;
    }

    // Attach user to request
    req.user = user;

    // Continue to next middleware
    next();
  } catch (error) {
    next(error);
  }
};

// 7. Optional authentication middleware
export const optionalAuth = async (
  req: AuthenticateRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    const match = authHeader?.match(/^Bearer\s+(.+)$/i);

    // No token? Continue as a guest.
    if (!match) {
      next();
      return;
    }

    const token = match[1];

    // Verify token
    const user = await verifyAuthToken(token);

    // Attach user only if token is valid
    if (user) {
      req.user = user;
    }

    next();
  } catch (error) {
    next(error);
  }
};

// 8. Role-based authorization middleware
export const requireRole = (
  allowedRoles: Array<"admin" | "merchant" | "customer">,
) => {
  return (
    req: AuthenticateRequest,
    res: Response,
    next: NextFunction,
  ): void => {
    // Check whether the user is authenticated
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Authentication required. Please login.",
      });
      return;
    }

    // Check whether the user's role is allowed
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: "Access denied. You do not have permission.",
      });
      return;
    }

    // User has permission
    next();
  };
};
