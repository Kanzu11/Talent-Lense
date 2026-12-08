import crypto from "node:crypto";
import nodemailer, { type Transporter } from "nodemailer";
import { env, isEmailConfigured } from "../config/env.js";

export interface OutboxRecord {
  to: string;
  subject: string;
  text: string;
  html: string;
  code?: string;
  sentAt: string;
}

const testOutbox: OutboxRecord[] = [];
const SAFE_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

let cachedTransporter: Transporter | null = null;
let cachedTransportKey = "";

export function getTestOutbox(): OutboxRecord[] {
  return [...testOutbox];
}

export function clearTestOutbox(): void {
  testOutbox.length = 0;
}

export function generateSixDigitCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtpCode(code: string): string {
  return crypto.createHash("sha256").update(code.trim()).digest("hex");
}

export function timingSafeHashMatch(
  storedHex: string,
  candidateCode: string
): boolean {
  try {
    const candidateHex = hashOtpCode(candidateCode);
    const a = Buffer.from(storedHex, "hex");
    const b = Buffer.from(candidateHex, "hex");
    if (a.length === 0 || a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeHeaderText(input: string): string {
  let out = "";
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    out += code <= 31 || code === 127 ? " " : input[i];
  }
  return out.replace(/\s+/g, " ").trim();
}

export function isSafeEmailAddress(email: string): boolean {
  const trimmed = email.trim();
  return (
    trimmed.length > 0 &&
    trimmed.length <= 254 &&
    SAFE_EMAIL_REGEX.test(trimmed)
  );
}

function getOrCreateTransporter(): Transporter {
  const key = `${env.EMAIL_HOST}:${env.EMAIL_PORT}:${env.EMAIL_USER}`;
  if (cachedTransporter && cachedTransportKey === key) {
    return cachedTransporter;
  }
  cachedTransportKey = key;
  cachedTransporter = nodemailer.createTransport({
    host: env.EMAIL_HOST,
    port: env.EMAIL_PORT,
    secure: env.EMAIL_PORT === 465,
    disableFileAccess: true,
    disableUrlAccess: true,
    auth: {
      user: env.EMAIL_USER,
      pass: env.EMAIL_PASS,
    },
  });
  return cachedTransporter;
}

function wrapEmailLayout(title: string, bodyHtml: string, footerNote: string): string {
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background:#f4f5f7;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Inter',Segoe UI,sans-serif;color:#0f1218;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e5ec;border-radius:16px;padding:32px;">
      <div style="font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#2457f5;margin-bottom:12px;">
        TalentLens
      </div>
      <h1 style="margin:0 0 16px;font-size:21px;font-weight:600;letter-spacing:-0.02em;color:#0f1218;">
        ${escapeHtml(title)}
      </h1>
      <div style="font-size:14.5px;line-height:1.6;color:#4a5162;">
        ${bodyHtml}
      </div>
      <hr style="border:none;border-top:1px solid #eceef2;margin:28px 0 16px;" />
      <div style="font-size:12px;color:#767f92;line-height:1.5;">
        ${escapeHtml(footerNote)}
      </div>
    </div>
  </body>
</html>`;
}

async function deliverMail(opts: {
  to: string;
  subject: string;
  text: string;
  html: string;
  code?: string;
}): Promise<{ delivered: boolean }> {
  const recipient = opts.to.trim();
  const safeSubject = sanitizeHeaderText(opts.subject);

  if (!isSafeEmailAddress(recipient)) {
    throw new Error("Rejected invalid recipient email address.");
  }

  const record: OutboxRecord = {
    to: recipient,
    subject: safeSubject,
    text: opts.text,
    html: opts.html,
    code: opts.code,
    sentAt: new Date().toISOString(),
  };

  if (env.NODE_ENV === "test") {
    testOutbox.push(record);
    return { delivered: false };
  }

  if (!isEmailConfigured()) {
    if (env.NODE_ENV !== "production") {
      console.log(
        `[Mailer] SMTP not configured — logged "${safeSubject}" for ${recipient}${opts.code ? ` (code: ${opts.code})` : ""}`
      );
    }
    return { delivered: false };
  }

  try {
    const transporter = getOrCreateTransporter();
    const fromAddress = isSafeEmailAddress(env.EMAIL_USER)
      ? `"TalentLens" <${env.EMAIL_USER.trim()}>`
      : `"TalentLens" <noreply@talentlens.dev>`;

    await transporter.sendMail({
      from: fromAddress,
      to: recipient,
      subject: safeSubject,
      text: opts.text,
      html: opts.html,
    });

    return { delivered: true };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    const devHint =
      env.NODE_ENV !== "production" && opts.code
        ? ` Dev fallback code: ${opts.code}`
        : "";
    console.warn(`[Mailer] SMTP delivery warning for ${recipient} (${reason}).${devHint}`);
    return { delivered: false };
  }
}

export async function sendVerificationEmail(opts: {
  to: string;
  name: string;
  code: string;
  organizationName: string;
}): Promise<{ delivered: boolean }> {
  const safeName = escapeHtml(opts.name);
  const safeOrg = escapeHtml(opts.organizationName);
  const safeCode = escapeHtml(opts.code);
  const subject = `${opts.code} is your TalentLens verification code`;
  const text = `Hi ${opts.name},\n\nWelcome to ${opts.organizationName} on TalentLens.\nYour email verification code is: ${opts.code}\n\nThis code expires in 15 minutes.`;
  const html = wrapEmailLayout(
    "Verify your work email",
    `<p style="margin:0 0 16px;">Hi ${safeName}, welcome to <strong>${safeOrg}</strong> on TalentLens. Enter the 6-digit code below to verify your email address:</p>
     <div style="margin:20px 0;padding:16px 20px;background:#f7f8fa;border:1px solid #e2e5ec;border-radius:12px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:26px;font-weight:700;letter-spacing:0.18em;text-align:center;color:#0f1218;">
       ${safeCode}
     </div>
     <p style="margin:0;">This code expires in 15 minutes.</p>`,
    "If you did not create a TalentLens account, you can safely ignore this message."
  );

  return deliverMail({ to: opts.to, subject, text, html, code: opts.code });
}

export async function sendPasswordResetEmail(opts: {
  to: string;
  name: string;
  code: string;
}): Promise<{ delivered: boolean }> {
  const safeName = escapeHtml(opts.name);
  const safeCode = escapeHtml(opts.code);
  const subject = `${opts.code} — Reset your TalentLens password`;
  const text = `Hi ${opts.name},\n\nUse this 6-digit code to reset your TalentLens password: ${opts.code}\n\nThis code expires in 15 minutes.`;
  const html = wrapEmailLayout(
    "Password reset code",
    `<p style="margin:0 0 16px;">Hi ${safeName}, we received a request to reset the password for your TalentLens account. Enter this 6-digit code on the reset screen:</p>
     <div style="margin:20px 0;padding:16px 20px;background:#f7f8fa;border:1px solid #e2e5ec;border-radius:12px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:26px;font-weight:700;letter-spacing:0.18em;text-align:center;color:#0f1218;">
       ${safeCode}
     </div>
     <p style="margin:0;">This code expires in 15 minutes.</p>`,
    "If you did not request a password reset, your account remains secure and no changes have been made."
  );

  return deliverMail({ to: opts.to, subject, text, html, code: opts.code });
}

export async function sendTeamInviteEmail(opts: {
  to: string;
  inviterName: string;
  organizationName: string;
  inviteUrl: string;
}): Promise<{ delivered: boolean }> {
  const safeInviter = escapeHtml(opts.inviterName);
  const safeOrg = escapeHtml(opts.organizationName);
  const safeUrl = escapeHtml(opts.inviteUrl);
  const subject = `${opts.inviterName} invited you to ${opts.organizationName} on TalentLens`;
  const text = `${opts.inviterName} invited you to collaborate on candidate evaluations in ${opts.organizationName} on TalentLens.\n\nAccept your invite here:\n${opts.inviteUrl}`;
  const html = wrapEmailLayout(
    `Join ${opts.organizationName}`,
    `<p style="margin:0 0 18px;"><strong>${safeInviter}</strong> invited you to collaborate on candidate rubrics, cited CV evaluations, and interview guides inside <strong>${safeOrg}</strong>.</p>
     <div style="margin:22px 0;">
       <a href="${safeUrl}" style="display:inline-block;padding:11px 20px;background:#2457f5;color:#ffffff;text-decoration:none;border-radius:10px;font-size:14px;font-weight:600;">
         Accept workspace invite
       </a>
     </div>
     <p style="margin:0;font-size:12.5px;color:#767f92;word-break:break-all;">Or open directly: ${safeUrl}</p>`,
    "TalentLens — Evidence-bound recruiting intelligence."
  );

  return deliverMail({ to: opts.to, subject, text, html });
}

export async function sendAdminSignupAlert(opts: {
  newUserName: string;
  newUserEmail: string;
  organizationName: string;
  role: string;
}): Promise<void> {
  const recipients = Array.from(
    new Set(
      [env.SUPERADMIN_EMAIL, env.ADMIN_EMAIL]
        .map((e) => e.trim())
        .filter(
          (e) =>
            isSafeEmailAddress(e) &&
            e.toLowerCase() !== opts.newUserEmail.toLowerCase()
        )
    )
  );
  if (recipients.length === 0) return;

  const safeOrg = escapeHtml(opts.organizationName);
  const safeName = escapeHtml(opts.newUserName);
  const safeEmail = escapeHtml(opts.newUserEmail);
  const safeRole = escapeHtml(opts.role);
  const subject = `New TalentLens workspace: ${opts.organizationName}`;
  const text = `New signup on TalentLens:\n- Organization: ${opts.organizationName}\n- User: ${opts.newUserName} (${opts.newUserEmail})\n- Assigned Role: ${opts.role}`;
  const html = wrapEmailLayout(
    "New organization registered",
    `<p style="margin:0 0 12px;">A new organization workspace has registered on TalentLens:</p>
     <ul style="margin:0;padding-left:18px;">
       <li><strong>Organization:</strong> ${safeOrg}</li>
       <li><strong>Admin:</strong> ${safeName} (${safeEmail})</li>
       <li><strong>Role:</strong> ${safeRole}</li>
     </ul>`,
    "Automated platform notification configured via ADMIN_EMAIL / SUPERADMIN_EMAIL."
  );

  await Promise.all(
    recipients.map((to) => deliverMail({ to, subject, text, html }))
  );
}
