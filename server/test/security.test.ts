import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import {
  createRateLimiter,
  sanitizeObjectInPlace,
} from "../src/middleware/security.js";
import {
  escapeHtml,
  hashOtpCode,
  isSafeEmailAddress,
  timingSafeHashMatch,
} from "../src/utils/mailer.js";

describe("Security utilities & middleware", () => {
  it("escapes HTML special characters in transactional email fields", () => {
    const raw = `<script>alert("xss")</script> & 'Acme'`;
    const escaped = escapeHtml(raw);
    expect(escaped).toBe(
      "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;Acme&#39;"
    );
    expect(escaped).not.toContain("<script>");
  });

  it("blocks RFC-5322 injection and malformed email addresses", () => {
    expect(isSafeEmailAddress("alice@company.io")).toBe(true);
    expect(isSafeEmailAddress("claire.sterling+recruiting@talent.co.uk")).toBe(true);

    expect(isSafeEmailAddress('"evil"@a.com;victim@b.com')).toBe(false);
    expect(isSafeEmailAddress("(comment)user@a.com")).toBe(false);
    expect(isSafeEmailAddress("user@a.com\r\nBcc:attacker@b.com")).toBe(false);
    expect(isSafeEmailAddress(`${"a".repeat(250)}@b.com`)).toBe(false);
  });

  it("validates 6-digit OTP hashes using constant-time comparison", () => {
    const code = "492817";
    const storedHash = hashOtpCode(code);
    expect(timingSafeHashMatch(storedHash, code)).toBe(true);
    expect(timingSafeHashMatch(storedHash, "000000")).toBe(false);
    expect(timingSafeHashMatch("not-hex", code)).toBe(false);
  });

  it("strips MongoDB operator keys, dotted keys, and prototype pollution keys", () => {
    const payload = JSON.parse(
      '{"email":{"$gt":""},"nested":{"a.b":1,"ok":"yes"},"__proto__":{"polluted":true},"arr":[{"$ne":1,"safe":2}]}'
    ) as Record<string, unknown>;

    sanitizeObjectInPlace(payload);

    expect(payload.email).toEqual({});
    expect((payload.nested as Record<string, unknown>)["a.b"]).toBeUndefined();
    expect((payload.nested as Record<string, unknown>).ok).toBe("yes");
    expect(Object.prototype.hasOwnProperty.call(payload, "__proto__")).toBe(false);
    expect((payload.arr as Array<Record<string, unknown>>)[0]).toEqual({ safe: 2 });
  });

  it("applies Helmet security headers, JSON 404s, and Origin CSRF protection", async () => {
    const app = createApp();

    const healthRes = await request(app).get("/api/health").expect(200);
    expect(healthRes.headers["x-content-type-options"]).toBe("nosniff");
    expect(healthRes.headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(healthRes.headers["ratelimit-limit"]).toBeDefined();

    // Disallowed cross-origin state-changing request is blocked with 403
    const evilCsrfRes = await request(app)
      .post("/api/auth/logout")
      .set("Origin", "https://evil.example")
      .expect(403);
    expect(evilCsrfRes.body.error).toContain("CSRF");

    // Allowed origin passes CSRF guard
    await request(app)
      .post("/api/auth/logout")
      .set("Origin", "http://localhost:5180")
      .expect(200);

    // Unknown API path returns clean JSON 404
    const notFound = await request(app).get("/api/does-not-exist").expect(404);
    expect(notFound.body.error).toBe("API endpoint not found.");
  });

  it("enforces rate limiting with HTTP 429 when request budget is exceeded", async () => {
    const miniApp = express();
    miniApp.use(
      createRateLimiter({
        windowMs: 60_000,
        limit: 2,
        message: "Rate limit exceeded",
        forceEnableInTest: true,
      })
    );
    miniApp.get("/ping", (_req, res) => res.json({ ok: true }));

    await request(miniApp).get("/ping").expect(200);
    await request(miniApp).get("/ping").expect(200);
    const blocked = await request(miniApp).get("/ping").expect(429);
    expect(blocked.body.error).toBe("Rate limit exceeded");
  });
});
