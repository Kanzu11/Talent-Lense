import { CheckCircle2, Copy, Mail, RefreshCw, Send, ShieldCheck, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../../design/Badge.js";
import { Button } from "../../design/Button.js";
import { SegmentedControl } from "../../design/SegmentedControl.js";
import { useToast } from "../../design/Toast.js";
import {
  useOrgMembers,
  useRegenerateInvite,
  useSendInviteEmail,
  useSession,
} from "../../lib/queries.js";
import { useTheme, type ThemeMode } from "../../lib/theme.js";

export function SettingsPage() {
  const { data: session } = useSession();
  const { data: members = [] } = useOrgMembers();
  const regenerateInvite = useRegenerateInvite();
  const sendInviteEmail = useSendInviteEmail();
  const { theme, setTheme } = useTheme();
  const { notify } = useToast();

  const [inviteRecipient, setInviteRecipient] = useState("");

  if (!session) return null;

  const isAdmin =
    session.user.role === "admin" || session.user.role === "superadmin";
  const inviteUrl = `${window.location.origin}/join/${session.organization.inviteCode}`;

  async function handleCopyInvite() {
    await navigator.clipboard.writeText(inviteUrl);
    notify("Invite link copied to clipboard.", "success");
  }

  async function handleSendEmailInvite(e: FormEvent) {
    e.preventDefault();
    if (!inviteRecipient.trim()) return;
    try {
      const res = await sendInviteEmail.mutateAsync({
        email: inviteRecipient.trim(),
      });
      setInviteRecipient("");
      notify(
        res.delivered
          ? `Invitation emailed to ${inviteRecipient.trim()}.`
          : `Invite generated (check SMTP settings in .env for live email delivery).`,
        res.delivered ? "success" : "default"
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not send invite", "error");
    }
  }

  return (
    <div className="pt-22 sm:pt-28 pb-24 px-3.5 sm:px-6">
      <div className="mx-auto max-w-[920px] space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[12px] font-medium uppercase tracking-[0.07em] text-[var(--ink-tertiary)]">
              Organization & Runtime
            </p>
            <h1 className="mt-1 text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-[var(--ink-primary)]">
              {session.organization.name}
            </h1>
          </div>

          {!session.user.emailVerified && (
            <Link to="/verify-email">
              <Button size="sm" variant="secondary" leftIcon={<Mail className="h-3.5 w-3.5" />}>
                Verify your email ({session.user.email})
              </Button>
            </Link>
          )}
        </div>

        {/* Team Invite Card (Direct Email + Shareable Link) */}
        <div className="surface-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[var(--ink-secondary)]" />
              <h2 className="text-[15.5px] font-semibold text-[var(--ink-primary)]">
                Team access & invitations
              </h2>
            </div>
            <Badge tone="neutral">{members.length} members</Badge>
          </div>

          <p className="text-[13px] text-[var(--ink-secondary)]">
            Invite hiring managers or recruiters directly via email or share your workspace link. All roles, resumes, and embeddings are isolated to {session.organization.name}.
          </p>

          {isAdmin && (
            <form
              onSubmit={handleSendEmailInvite}
              className="flex flex-wrap items-center gap-2"
            >
              <input
                type="email"
                required
                placeholder="colleague@agency.com"
                value={inviteRecipient}
                onChange={(e) => setInviteRecipient(e.target.value)}
                className="flex-1 min-w-[200px] h-10 sm:h-9.5 px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[16px] sm:text-[13.5px] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--accent)]"
              />
              <Button
                type="submit"
                size="md"
                className="w-full sm:w-auto"
                loading={sendInviteEmail.isPending}
                leftIcon={<Send className="h-3.5 w-3.5" />}
              >
                Send invite email
              </Button>
            </form>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <input
              type="text"
              readOnly
              value={inviteUrl}
              className="flex-1 min-w-[240px] h-9.5 px-3 rounded-lg bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] font-mono-code text-[12.5px] text-[var(--ink-primary)]"
            />
            <Button
              size="md"
              variant="secondary"
              leftIcon={<Copy className="h-3.5 w-3.5" />}
              onClick={handleCopyInvite}
            >
              Copy link
            </Button>
            {isAdmin && (
              <Button
                size="md"
                variant="ghost"
                loading={regenerateInvite.isPending}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={async () => {
                  await regenerateInvite.mutateAsync();
                  notify("Generated a new invite link.", "default");
                }}
              >
                Rotate
              </Button>
            )}
          </div>

          {/* Members List */}
          <div className="pt-2 divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
            {members.map((m) => (
              <div
                key={m.id}
                className="py-2.5 flex items-center justify-between gap-3 text-[13.5px]"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-[var(--ink-primary)]">{m.name}</p>
                    {m.emailVerified ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[var(--band-high-fg)]">
                        <CheckCircle2 className="h-3 w-3" />
                        Verified
                      </span>
                    ) : (
                      <span className="text-[11px] text-[var(--ink-tertiary)]">
                        Unverified
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] text-[var(--ink-tertiary)]">{m.email}</p>
                </div>
                <Badge
                  tone={
                    m.role === "superadmin" || m.role === "admin"
                      ? "accent"
                      : "neutral"
                  }
                >
                  {m.role}
                </Badge>
              </div>
            ))}
          </div>
        </div>

        {/* Appearance Card */}
        <div className="surface-card rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[15.5px] font-semibold text-[var(--ink-primary)]">
              Interface appearance
            </h2>
            <p className="text-[13px] text-[var(--ink-secondary)]">
              Switch between light and dark Liquid Glass optical palettes.
            </p>
          </div>

          <SegmentedControl<ThemeMode>
            value={theme}
            onChange={setTheme}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
          />
        </div>

        {/* RAG, Database & SMTP Runtime Status */}
        <div className="surface-card rounded-2xl p-5 sm:p-6 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-[15.5px] font-semibold text-[var(--ink-primary)]">
              RAG, Vector Search & Email telemetry
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div className="rounded-xl p-3.5 bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)]">
              <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--ink-tertiary)]">
                AI Provider
              </p>
              <p className="mt-1 text-[14px] font-semibold text-[var(--ink-primary)]">
                {session.system.aiProvider}
              </p>
              <p className="font-mono-code text-[11.5px] text-[var(--ink-secondary)] truncate">
                {session.system.aiModel}
              </p>
            </div>

            <div className="rounded-xl p-3.5 bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)]">
              <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--ink-tertiary)]">
                MongoDB Cluster
              </p>
              <p className="mt-1 text-[14px] font-semibold text-[var(--ink-primary)]">
                {session.system.databaseMode === "atlas"
                  ? "MongoDB Atlas"
                  : "Ephemeral Dev Memory"}
              </p>
              <p className="text-[11.5px] text-[var(--ink-secondary)]">
                Tenant-scoped by orgId
              </p>
            </div>

            <div className="rounded-xl p-3.5 bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)]">
              <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--ink-tertiary)]">
                Vector Retrieval
              </p>
              <p className="mt-1 text-[14px] font-semibold text-[var(--ink-primary)]">
                {session.system.vectorSearchMode === "atlas"
                  ? "Atlas $vectorSearch"
                  : "768-dim Cosine Engine"}
              </p>
              <p className="text-[11.5px] text-[var(--ink-secondary)]">
                Quote threshold ≥ 0.85
              </p>
            </div>

            <div className="rounded-xl p-3.5 bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)]">
              <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--ink-tertiary)]">
                Transactional SMTP
              </p>
              <p className="mt-1 text-[14px] font-semibold text-[var(--ink-primary)]">
                {session.system.emailConfigured ? "Configured" : "Console Fallback"}
              </p>
              <p className="text-[11.5px] text-[var(--ink-secondary)]">
                OTP, resets & invites
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
