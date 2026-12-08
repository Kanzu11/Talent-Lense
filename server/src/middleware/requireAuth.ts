import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { UserModel } from "../models/User.js";

export interface AuthContext {
  userId: mongoose.Types.ObjectId;
  orgId: mongoose.Types.ObjectId;
  role: "superadmin" | "admin" | "member";
  email: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export const ACCESS_COOKIE = "tl_access";
export const REFRESH_COOKIE = "tl_refresh";

interface TokenPayload {
  sub: string;
  orgId: string;
  role: "superadmin" | "admin" | "member";
  email: string;
  type: "access" | "refresh";
}

export function signAccessToken(ctx: AuthContext): string {
  const payload: TokenPayload = {
    sub: String(ctx.userId),
    orgId: String(ctx.orgId),
    role: ctx.role,
    email: ctx.email,
    type: "access",
  };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    algorithm: "HS256",
    expiresIn: "15m",
  });
}

export function signRefreshToken(ctx: AuthContext): string {
  const payload: TokenPayload = {
    sub: String(ctx.userId),
    orgId: String(ctx.orgId),
    role: ctx.role,
    email: ctx.email,
    type: "refresh",
  };
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    algorithm: "HS256",
    expiresIn: "7d",
  });
}

/**
 * In production the client and API are deployed separately (different origins),
 * so cookies must be SameSite=None + Secure to be sent on cross-site fetches.
 */
function baseCookieOptions() {
  const isProd = env.NODE_ENV === "production";
  return {
    httpOnly: true,
    sameSite: (isProd ? "none" : "lax") as "none" | "lax",
    secure: isProd,
    path: "/",
  };
}

export function setAuthCookies(res: Response, ctx: AuthContext): void {
  res.cookie(ACCESS_COOKIE, signAccessToken(ctx), {
    ...baseCookieOptions(),
    maxAge: 15 * 60 * 1000,
  });
  res.cookie(REFRESH_COOKIE, signRefreshToken(ctx), {
    ...baseCookieOptions(),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE, baseCookieOptions());
  res.clearCookie(REFRESH_COOKIE, baseCookieOptions());
}

export function orgScope(req: Request): { orgId: mongoose.Types.ObjectId } {
  if (!req.auth) {
    throw new Error("orgScope called on unauthenticated request");
  }
  return { orgId: req.auth.orgId };
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const accessRaw = req.cookies?.[ACCESS_COOKIE] as string | undefined;
  const refreshRaw = req.cookies?.[REFRESH_COOKIE] as string | undefined;

  if (accessRaw) {
    try {
      const decoded = jwt.verify(accessRaw, env.JWT_ACCESS_SECRET, {
        algorithms: ["HS256"],
      }) as TokenPayload;
      if (
        decoded.type === "access" &&
        mongoose.isValidObjectId(decoded.sub) &&
        mongoose.isValidObjectId(decoded.orgId)
      ) {
        req.auth = {
          userId: new mongoose.Types.ObjectId(decoded.sub),
          orgId: new mongoose.Types.ObjectId(decoded.orgId),
          role: decoded.role,
          email: decoded.email,
        };
        next();
        return;
      }
    } catch {
      // Fall through to refresh token check
    }
  }

  if (refreshRaw) {
    try {
      const decoded = jwt.verify(refreshRaw, env.JWT_REFRESH_SECRET, {
        algorithms: ["HS256"],
      }) as TokenPayload;
      if (
        decoded.type === "refresh" &&
        mongoose.isValidObjectId(decoded.sub) &&
        mongoose.isValidObjectId(decoded.orgId)
      ) {
        const user = await UserModel.findById(decoded.sub);
        if (user) {
          const ctx: AuthContext = {
            userId: user._id,
            orgId: user.orgId,
            role: user.role,
            email: user.email,
          };
          setAuthCookies(res, ctx);
          req.auth = ctx;
          next();
          return;
        }
      }
    } catch {
      // Invalid refresh token
    }
  }

  res.status(401).json({ error: "Authentication required. Please sign in." });
}

