import crypto from "node:crypto";
import {
  ForgotPasswordInputSchema,
  JoinOrgInputSchema,
  LoginInputSchema,
  RegisterInputSchema,
  ResetPasswordInputSchema,
  SendInviteEmailInputSchema,
  VerifyEmailInputSchema,
  type AuthSession,
} from "../shared/index.js";
import bcrypt from "bcryptjs";
import { Router, type Response } from "express";
import rateLimit from "express-rate-limit";
import { getAIProvider } from "../ai/provider.js";
import { getDatabaseMode, getVectorSearchMode } from "../config/db.js";
import { env, isEmailConfigured, resolveRoleForEmail } from "../config/env.js";
import { HttpError } from "../middleware/errorHandler.js";
import {
  clearAuthCookies,
  orgScope,
  requireAuth,
  setAuthCookies,
} from "../middleware/requireAuth.js";
import { OrganizationModel } from "../models/Organization.js";
import { UserModel, type UserDoc } from "../models/User.js";
import {
  generateSixDigitCode,
  hashOtpCode,
  sendAdminSignupAlert,
  sendPasswordResetEmail,
  sendTeamInviteEmail,
  sendVerificationEmail,
} from "../utils/mailer.js";

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === "test" ? 1000 : 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many authentication attempts. Try again shortly." },
});

const OTP_TTL_MS = 15 * 60 * 1000;

async function buildSessionPayload(user: UserDoc & { createdAt?: Date }): Promise<AuthSession> {
  const org = await OrganizationModel.findById(user.orgId);
  if (!org) {
    throw new HttpError(404, "Organization not found");
  }
  const memberCount = await UserModel.countDocuments({ orgId: org._id });
  const provider = getAIProvider();

  return {
    user: {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      emailVerified: Boolean(user.emailVerified),
      orgId: String(user.orgId),
      createdAt: (user.createdAt ?? new Date()).toISOString(),
    },
    organization: {
      id: String(org._id),
      name: org.name,
      inviteCode: org.inviteCode,
      memberCount,
      createdAt: ((org as { createdAt?: Date }).createdAt ?? new Date()).toISOString(),
    },
    system: {
      aiProvider: provider.name,
      aiModel: provider.modelName,
      vectorSearchMode: getVectorSearchMode(),
      databaseMode: getDatabaseMode(),
      emailConfigured: isEmailConfigured(),
    },
  };
}

async function respondWithSession(
  res: Response,
  user: UserDoc & { createdAt?: Date },
  status = 200
): Promise<void> {
  setAuthCookies(res, {
    userId: user._id,
    orgId: user.orgId,
    role: user.role,
    email: user.email,
  });
  const payload = await buildSessionPayload(user);
  res.status(status).json(payload);
}

authRouter.post("/register", authLimiter, async (req, res, next) => {
  try {
    const input = RegisterInputSchema.parse(req.body);
    const existing = await UserModel.findOne({ email: input.email });
    if (existing) {
      throw new HttpError(409, "An account with this email already exists.");
    }

    const org = await OrganizationModel.create({
      name: input.organizationName,
    });

    const passwordHash = await bcrypt.hash(input.password, 12);
    const assignedRole = resolveRoleForEmail(input.email, "admin");
    const verificationCode = generateSixDigitCode();

    const user = await UserModel.create({
      orgId: org._id,
      name: input.name,
      email: input.email,
      passwordHash,
      role: assignedRole,
      emailVerified: false,
      verificationCodeHash: hashOtpCode(verificationCode),
      verificationExpiresAt: new Date(Date.now() + OTP_TTL_MS),
    });

    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      code: verificationCode,
      organizationName: org.name,
    });

    // Non-blocking notification to ADMIN_EMAIL / SUPERADMIN_EMAIL
    void sendAdminSignupAlert({
      newUserName: user.name,
      newUserEmail: user.email,
      organizationName: org.name,
      role: user.role,
    });

    await respondWithSession(res, user, 201);
  } catch (err) {
    next(err);
  }
});

authRouter.post("/join", authLimiter, async (req, res, next) => {
  try {
    const input = JoinOrgInputSchema.parse(req.body);
    const org = await OrganizationModel.findOne({ inviteCode: input.inviteCode });
    if (!org) {
      throw new HttpError(404, "Invite link is invalid or expired.");
    }

    const existing = await UserModel.findOne({ email: input.email });
    if (existing) {
      throw new HttpError(409, "An account with this email already exists.");
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    const assignedRole = resolveRoleForEmail(input.email, "member");
    const verificationCode = generateSixDigitCode();

    const user = await UserModel.create({
      orgId: org._id,
      name: input.name,
      email: input.email,
      passwordHash,
      role: assignedRole,
      emailVerified: false,
      verificationCodeHash: hashOtpCode(verificationCode),
      verificationExpiresAt: new Date(Date.now() + OTP_TTL_MS),
    });

    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      code: verificationCode,
      organizationName: org.name,
    });

    await respondWithSession(res, user, 201);
  } catch (err) {
    next(err);
  }
});

authRouter.post("/verify-email", requireAuth, authLimiter, async (req, res, next) => {
  try {
    const input = VerifyEmailInputSchema.parse(req.body);
    const user = await UserModel.findOne({
      _id: req.auth!.userId,
      ...orgScope(req),
    }).select("+verificationCodeHash +verificationExpiresAt");

    if (!user) {
      throw new HttpError(404, "User not found.");
    }

    if (user.emailVerified) {
      const payload = await buildSessionPayload(user);
      res.json(payload);
      return;
    }

    const now = new Date();
    if (
      !user.verificationCodeHash ||
      !user.verificationExpiresAt ||
      user.verificationExpiresAt < now
    ) {
      throw new HttpError(
        400,
        "Verification code has expired. Request a new 6-digit code."
      );
    }

    if (user.verificationCodeHash !== hashOtpCode(input.code)) {
      throw new HttpError(400, "Incorrect verification code.");
    }

    user.emailVerified = true;
    user.verificationCodeHash = null;
    user.verificationExpiresAt = null;
    await user.save();

    const payload = await buildSessionPayload(user);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

authRouter.post("/resend-verification", requireAuth, authLimiter, async (req, res, next) => {
  try {
    const user = await UserModel.findOne({
      _id: req.auth!.userId,
      ...orgScope(req),
    });
    if (!user) throw new HttpError(404, "User not found.");
    if (user.emailVerified) {
      res.json({ ok: true, alreadyVerified: true });
      return;
    }

    const org = await OrganizationModel.findById(user.orgId);
    const nextCode = generateSixDigitCode();

    await UserModel.updateOne(
      { _id: user._id },
      {
        $set: {
          verificationCodeHash: hashOtpCode(nextCode),
          verificationExpiresAt: new Date(Date.now() + OTP_TTL_MS),
        },
      }
    );

    const delivery = await sendVerificationEmail({
      to: user.email,
      name: user.name,
      code: nextCode,
      organizationName: org?.name ?? "TalentLens",
    });

    res.json({ ok: true, delivered: delivery.delivered });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/forgot-password", authLimiter, async (req, res, next) => {
  try {
    const input = ForgotPasswordInputSchema.parse(req.body);
    const user = await UserModel.findOne({ email: input.email });

    if (user) {
      const resetCode = generateSixDigitCode();
      await UserModel.updateOne(
        { _id: user._id },
        {
          $set: {
            resetCodeHash: hashOtpCode(resetCode),
            resetExpiresAt: new Date(Date.now() + OTP_TTL_MS),
          },
        }
      );

      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        code: resetCode,
      });
    }

    // Always return 200 to prevent account enumeration
    res.json({
      ok: true,
      message: "If an account matches that email, a 6-digit reset code has been sent.",
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/reset-password", authLimiter, async (req, res, next) => {
  try {
    const input = ResetPasswordInputSchema.parse(req.body);
    const user = await UserModel.findOne({ email: input.email }).select(
      "+resetCodeHash +resetExpiresAt"
    );

    const now = new Date();
    if (
      !user ||
      !user.resetCodeHash ||
      !user.resetExpiresAt ||
      user.resetExpiresAt < now ||
      user.resetCodeHash !== hashOtpCode(input.code)
    ) {
      throw new HttpError(400, "Invalid or expired password reset code.");
    }

    user.passwordHash = await bcrypt.hash(input.newPassword, 12);
    user.emailVerified = true;
    user.resetCodeHash = null;
    user.resetExpiresAt = null;
    await user.save();

    await respondWithSession(res, user, 200);
  } catch (err) {
    next(err);
  }
});

authRouter.post("/login", authLimiter, async (req, res, next) => {
  try {
    const input = LoginInputSchema.parse(req.body);
    const user = await UserModel.findOne({ email: input.email });
    if (!user) {
      throw new HttpError(401, "Invalid email or password.");
    }

    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      throw new HttpError(401, "Invalid email or password.");
    }

    await respondWithSession(res, user, 200);
  } catch (err) {
    next(err);
  }
});

authRouter.post("/demo", authLimiter, async (_req, res, next) => {
  try {
    const demoUser = await UserModel.findOne({ email: "demo@talentlens.dev" });
    if (!demoUser) {
      throw new HttpError(
        404,
        "Demo workspace has not been seeded yet. Run `npm run seed` or register a new workspace."
      );
    }
    await respondWithSession(res, demoUser, 200);
  } catch (err) {
    next(err);
  }
});

authRouter.post("/logout", (_req, res) => {
  clearAuthCookies(res);
  res.json({ ok: true });
});

authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await UserModel.findOne({
      _id: req.auth!.userId,
      ...orgScope(req),
    });
    if (!user) {
      clearAuthCookies(res);
      throw new HttpError(401, "Session is no longer valid.");
    }
    const payload = await buildSessionPayload(user);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

authRouter.get("/invite-info/:code", async (req, res, next) => {
  try {
    const org = await OrganizationModel.findOne({ inviteCode: req.params.code });
    if (!org) {
      throw new HttpError(404, "Invite link is invalid or expired.");
    }
    res.json({ organizationName: org.name, inviteCode: org.inviteCode });
  } catch (err) {
    next(err);
  }
});

export const orgsRouter = Router();
orgsRouter.use(requireAuth);

orgsRouter.get("/members", async (req, res, next) => {
  try {
    const members = await UserModel.find(orgScope(req))
      .sort({ createdAt: 1 })
      .lean();
    res.json({
      members: members.map((m) => ({
        id: String(m._id),
        name: m.name,
        email: m.email,
        role: m.role,
        emailVerified: Boolean(m.emailVerified),
        orgId: String(m.orgId),
        createdAt: ((m as { createdAt?: Date }).createdAt ?? new Date()).toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

orgsRouter.post("/invite/email", async (req, res, next) => {
  try {
    if (req.auth!.role !== "admin" && req.auth!.role !== "superadmin") {
      throw new HttpError(403, "Only organization admins can send email invitations.");
    }

    const input = SendInviteEmailInputSchema.parse(req.body);
    const [org, inviter] = await Promise.all([
      OrganizationModel.findById(req.auth!.orgId),
      UserModel.findById(req.auth!.userId),
    ]);

    if (!org || !inviter) {
      throw new HttpError(404, "Organization not found");
    }

    const primaryOrigin =
      env.WEB_ORIGIN.split(",")
        .map((s) => s.trim())
        .find(Boolean) ?? "http://localhost:5180";

    const inviteUrl = `${primaryOrigin}/join/${org.inviteCode}`;
    const delivery = await sendTeamInviteEmail({
      to: input.email,
      inviterName: inviter.name,
      organizationName: org.name,
      inviteUrl,
    });

    res.json({ ok: true, delivered: delivery.delivered, inviteUrl });
  } catch (err) {
    next(err);
  }
});

orgsRouter.post("/invite/regenerate", async (req, res, next) => {
  try {
    if (req.auth!.role !== "admin" && req.auth!.role !== "superadmin") {
      throw new HttpError(403, "Only organization admins can rotate the invite link.");
    }
    const nextCode = `tl_${crypto.randomBytes(9).toString("base64url")}`;
    const updated = await OrganizationModel.findOneAndUpdate(
      { _id: req.auth!.orgId },
      { $set: { inviteCode: nextCode } },
      { new: true }
    );
    if (!updated) throw new HttpError(404, "Organization not found");
    res.json({ inviteCode: updated.inviteCode });
  } catch (err) {
    next(err);
  }
});
