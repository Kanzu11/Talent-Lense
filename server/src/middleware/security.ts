import type { NextFunction, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";

export interface RateLimiterOptions {
  windowMs: number;
  limit: number;
  message: string;
  forceEnableInTest?: boolean;
}

export function createRateLimiter(opts: RateLimiterOptions) {
  const effectiveLimit =
    env.NODE_ENV === "test" && !opts.forceEnableInTest
      ? Math.max(opts.limit, 1000)
      : opts.limit;

  return rateLimit({
    windowMs: opts.windowMs,
    limit: effectiveLimit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: opts.message },
  });
}

// 1. General API browsing & polling
export const apiGlobalLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  message: "Too many API requests. Please wait a moment and try again.",
});

// 2. Authentication, OTP verification & password reset endpoints
export const authStrictLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  message: "Too many authentication attempts. Try again in 15 minutes.",
});

// 3. Email-dispatching endpoints (OTP resend, forgot password, team invites)
export const emailDispatchLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 6,
  message: "Too many email requests. Wait 15 minutes before sending another.",
});

// 4. Expensive AI / bulk CV upload endpoints
export const aiAndUploadLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: "Rate limit reached for AI evaluations and uploads. Try again shortly.",
});

const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Recursively strips MongoDB operator keys (`$...`), dotted keys (`a.b`),
 * and prototype-pollution keys from untrusted JSON bodies and query objects.
 */
export function sanitizeObjectInPlace(value: unknown): unknown {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      sanitizeObjectInPlace(value[i]);
    }
    return value;
  }

  if (value !== null && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    for (const key of Object.keys(obj)) {
      if (key.startsWith("$") || key.includes(".") || BLOCKED_KEYS.has(key)) {
        delete obj[key];
        continue;
      }
      sanitizeObjectInPlace(obj[key]);
    }
  }
  return value;
}

export function sanitizeRequestInput(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (req.body && typeof req.body === "object") {
    sanitizeObjectInPlace(req.body);
  }
  if (req.query && typeof req.query === "object") {
    sanitizeObjectInPlace(req.query);
  }
  next();
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Defense-in-depth CSRF protection for cookie-authenticated APIs:
 * - Verifies `Origin` on all state-changing requests (POST/PUT/PATCH/DELETE).
 * - In production, if `Origin` is omitted on a mutating request, requires our
 *   non-simple custom header `X-Requested-With: TalentLens`, blocking HTML `<form>` posts.
 */
export function createCsrfOriginGuard(allowedOrigins: Set<string>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (SAFE_METHODS.has(req.method.toUpperCase())) {
      next();
      return;
    }

    const origin = req.headers.origin?.trim().replace(/\/+$/, "");
    if (origin) {
      if (!allowedOrigins.has(origin)) {
        res.status(403).json({ error: "Cross-origin request blocked by CSRF policy." });
        return;
      }
      next();
      return;
    }

    if (env.NODE_ENV === "production") {
      if (req.headers["x-requested-with"] !== "TalentLens") {
        res.status(403).json({ error: "Missing required CSRF protection header." });
        return;
      }
    }

    next();
  };
}
