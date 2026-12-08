import {
  ForgotPasswordInputSchema,
  JoinOrgInputSchema,
  LoginInputSchema,
  RegisterInputSchema,
  ResetPasswordInputSchema,
  VerifyEmailInputSchema,
  type ForgotPasswordInput,
  type JoinOrgInput,
  type LoginInput,
  type RegisterInput,
  type ResetPasswordInput,
  type VerifyEmailInput,
} from "../../shared/index.js";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Button } from "../../design/Button.js";
import { GlassPanel } from "../../design/GlassPanel.js";
import { BrandLockup } from "../../design/Logo.js";
import { useToast } from "../../design/Toast.js";
import { apiRequest } from "../../lib/api.js";
import {
  useForgotPassword,
  useJoinOrg,
  useLogin,
  useRegister,
  useResendVerification,
  useResetPassword,
  useSession,
  useVerifyEmail,
} from "../../lib/queries.js";

const inputClass =
  "w-full h-10.5 sm:h-10 px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[16px] sm:text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--accent)] transition-colors";

export function LoginPage() {
  const { data: session } = useSession();
  const login = useLogin();
  const navigate = useNavigate();
  const { notify } = useToast();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(LoginInputSchema),
    defaultValues: { email: "", password: "" },
  });

  if (session) {
    return <Navigate to="/jobs" replace />;
  }

  async function onSubmit(values: LoginInput) {
    try {
      await login.mutateAsync(values);
      navigate("/jobs");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Sign-in failed", "error");
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] pt-28 pb-16 px-4 flex items-center justify-center">
      <GlassPanel className="w-full max-w-[410px] p-6 sm:p-7">
        <Link to="/" className="inline-flex mb-4 hover:opacity-85 transition-opacity">
          <BrandLockup size={24} className="text-[15px]" />
        </Link>
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
          Sign in to TalentLens
        </h1>
        <p className="mt-1 text-[13.5px] text-[var(--ink-secondary)]">
          Access your organization’s roles, candidate rankings, and interview guides.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <div>
            <label className="block text-[12.5px] font-medium text-[var(--ink-secondary)] mb-1.5">
              Work email
            </label>
            <input
              type="email"
              autoComplete="email"
              placeholder="claire@northstar.talent"
              className={inputClass}
              {...register("email")}
            />
            {errors.email && (
              <p className="mt-1 text-[12px] text-[var(--band-low-fg)]">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[12.5px] font-medium text-[var(--ink-secondary)]">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-[12px] font-medium text-[var(--accent)] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              className={inputClass}
              {...register("password")}
            />
            {errors.password && (
              <p className="mt-1 text-[12px] text-[var(--band-low-fg)]">
                {errors.password.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            loading={login.isPending}
          >
            Sign in
          </Button>
        </form>

        <p className="mt-5 text-center text-[13px] text-[var(--ink-secondary)]">
          New hiring team?{" "}
          <Link to="/register" className="text-[var(--accent)] font-medium hover:underline">
            Create an organization
          </Link>
        </p>
      </GlassPanel>
    </div>
  );
}

export function RegisterPage() {
  const { data: session } = useSession();
  const registerMutation = useRegister();
  const navigate = useNavigate();
  const { notify } = useToast();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(RegisterInputSchema),
    defaultValues: {
      name: "",
      organizationName: "",
      email: "",
      password: "",
    },
  });

  if (session) {
    return <Navigate to="/jobs" replace />;
  }

  async function onSubmit(values: RegisterInput) {
    try {
      await registerMutation.mutateAsync(values);
      notify("Verification code sent to your email.", "success");
      navigate("/verify-email");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Registration failed", "error");
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] pt-28 pb-16 px-4 flex items-center justify-center">
      <GlassPanel className="w-full max-w-[430px] p-6 sm:p-7">
        <Link to="/" className="inline-flex mb-4 hover:opacity-85 transition-opacity">
          <BrandLockup size={24} className="text-[15px]" />
        </Link>
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
          Create your workspace
        </h1>
        <p className="mt-1 text-[13.5px] text-[var(--ink-secondary)]">
          Set up a private workspace for your hiring team or recruiting agency.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-3.5" noValidate>
          <div>
            <label className="block text-[12.5px] font-medium text-[var(--ink-secondary)] mb-1">
              Organization / Agency name
            </label>
            <input
              type="text"
              placeholder="Northstar Talent Partners"
              className={inputClass}
              {...register("organizationName")}
            />
            {errors.organizationName && (
              <p className="mt-1 text-[12px] text-[var(--band-low-fg)]">
                {errors.organizationName.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[var(--ink-secondary)] mb-1">
              Your full name
            </label>
            <input
              type="text"
              placeholder="Claire Sterling"
              className={inputClass}
              {...register("name")}
            />
            {errors.name && (
              <p className="mt-1 text-[12px] text-[var(--band-low-fg)]">
                {errors.name.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[var(--ink-secondary)] mb-1">
              Work email
            </label>
            <input
              type="email"
              placeholder="claire@northstar.talent"
              className={inputClass}
              {...register("email")}
            />
            {errors.email && (
              <p className="mt-1 text-[12px] text-[var(--band-low-fg)]">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[var(--ink-secondary)] mb-1">
              Password (8+ characters)
            </label>
            <input
              type="password"
              placeholder="••••••••"
              className={inputClass}
              {...register("password")}
            />
            {errors.password && (
              <p className="mt-1 text-[12px] text-[var(--band-low-fg)]">
                {errors.password.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full mt-2"
            loading={registerMutation.isPending}
          >
            Create workspace
          </Button>
        </form>

        <p className="mt-5 text-center text-[13px] text-[var(--ink-secondary)]">
          Already have an account?{" "}
          <Link to="/login" className="text-[var(--accent)] font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </GlassPanel>
    </div>
  );
}

export function VerifyEmailPage() {
  const { data: session } = useSession();
  const verifyEmail = useVerifyEmail();
  const resendVerification = useResendVerification();
  const navigate = useNavigate();
  const { notify } = useToast();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<VerifyEmailInput>({
    resolver: zodResolver(VerifyEmailInputSchema),
    defaultValues: { code: "" },
  });

  if (session?.user.emailVerified) {
    return <Navigate to="/jobs" replace />;
  }

  async function onSubmit(values: VerifyEmailInput) {
    try {
      await verifyEmail.mutateAsync(values);
      notify("Email address verified.", "success");
      navigate("/jobs");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Verification failed", "error");
    }
  }

  async function handleResend() {
    try {
      await resendVerification.mutateAsync();
      notify("Sent a fresh 6-digit verification code.", "default");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not resend code", "error");
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] pt-28 pb-16 px-4 flex items-center justify-center">
      <GlassPanel className="w-full max-w-[410px] p-6 sm:p-7">
        <Link to="/" className="inline-flex mb-4 hover:opacity-85 transition-opacity">
          <BrandLockup size={24} className="text-[15px]" />
        </Link>
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
          Verify your email
        </h1>
        <p className="mt-1 text-[13.5px] text-[var(--ink-secondary)]">
          Enter the 6-digit verification code sent to{" "}
          <span className="font-medium text-[var(--ink-primary)]">
            {session?.user.email ?? "your work email"}
          </span>
          .
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <div>
            <label className="block text-[12.5px] font-medium text-[var(--ink-secondary)] mb-1.5">
              6-digit code
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="123456"
              className={`${inputClass} font-mono-code tracking-[0.22em] text-center text-[17px]`}
              {...register("code")}
            />
            {errors.code && (
              <p className="mt-1 text-[12px] text-[var(--band-low-fg)]">
                {errors.code.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            loading={verifyEmail.isPending}
          >
            Confirm code
          </Button>
        </form>

        <div className="mt-4 flex items-center justify-between text-[12.5px]">
          <button
            type="button"
            disabled={resendVerification.isPending}
            onClick={handleResend}
            className="text-[var(--accent)] font-medium hover:underline cursor-pointer disabled:opacity-50"
          >
            Resend code
          </button>

          <Link
            to="/jobs"
            className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            Continue to workspace →
          </Link>
        </div>
      </GlassPanel>
    </div>
  );
}

export function ForgotPasswordPage() {
  const forgotPassword = useForgotPassword();
  const navigate = useNavigate();
  const { notify } = useToast();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(ForgotPasswordInputSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotPasswordInput) {
    try {
      const res = await forgotPassword.mutateAsync(values);
      notify(res.message, "success");
      navigate(`/reset-password?email=${encodeURIComponent(values.email)}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Request failed", "error");
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] pt-28 pb-16 px-4 flex items-center justify-center">
      <GlassPanel className="w-full max-w-[410px] p-6 sm:p-7">
        <Link to="/" className="inline-flex mb-4 hover:opacity-85 transition-opacity">
          <BrandLockup size={24} className="text-[15px]" />
        </Link>
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
          Reset your password
        </h1>
        <p className="mt-1 text-[13.5px] text-[var(--ink-secondary)]">
          Enter your work email and we will send a 6-digit password reset code.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <div>
            <label className="block text-[12.5px] font-medium text-[var(--ink-secondary)] mb-1.5">
              Work email
            </label>
            <input
              type="email"
              placeholder="claire@northstar.talent"
              className={inputClass}
              {...register("email")}
            />
            {errors.email && (
              <p className="mt-1 text-[12px] text-[var(--band-low-fg)]">
                {errors.email.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            loading={forgotPassword.isPending}
          >
            Send reset code
          </Button>
        </form>

        <p className="mt-5 text-center text-[13px] text-[var(--ink-secondary)]">
          Remembered it?{" "}
          <Link to="/login" className="text-[var(--accent)] font-medium hover:underline">
            Back to sign in
          </Link>
        </p>
      </GlassPanel>
    </div>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const initialEmail = searchParams.get("email") ?? "";
  const resetPassword = useResetPassword();
  const navigate = useNavigate();
  const { notify } = useToast();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(ResetPasswordInputSchema),
    defaultValues: {
      email: initialEmail,
      code: "",
      newPassword: "",
    },
  });

  async function onSubmit(values: ResetPasswordInput) {
    try {
      await resetPassword.mutateAsync(values);
      notify("Password updated. You are now signed in.", "success");
      navigate("/jobs");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not reset password", "error");
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] pt-28 pb-16 px-4 flex items-center justify-center">
      <GlassPanel className="w-full max-w-[420px] p-6 sm:p-7">
        <Link to="/" className="inline-flex mb-4 hover:opacity-85 transition-opacity">
          <BrandLockup size={24} className="text-[15px]" />
        </Link>
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
          Enter reset code
        </h1>
        <p className="mt-1 text-[13.5px] text-[var(--ink-secondary)]">
          Enter the 6-digit code sent to your inbox along with a new password.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-3.5" noValidate>
          <div>
            <label className="block text-[12.5px] font-medium text-[var(--ink-secondary)] mb-1">
              Work email
            </label>
            <input
              type="email"
              className={inputClass}
              {...register("email")}
            />
            {errors.email && (
              <p className="mt-1 text-[12px] text-[var(--band-low-fg)]">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[var(--ink-secondary)] mb-1">
              6-digit reset code
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="123456"
              className={`${inputClass} font-mono-code tracking-[0.2em]`}
              {...register("code")}
            />
            {errors.code && (
              <p className="mt-1 text-[12px] text-[var(--band-low-fg)]">
                {errors.code.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[var(--ink-secondary)] mb-1">
              New password (8+ characters)
            </label>
            <input
              type="password"
              placeholder="••••••••"
              className={inputClass}
              {...register("newPassword")}
            />
            {errors.newPassword && (
              <p className="mt-1 text-[12px] text-[var(--band-low-fg)]">
                {errors.newPassword.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full mt-2"
            loading={resetPassword.isPending}
          >
            Update password & sign in
          </Button>
        </form>
      </GlassPanel>
    </div>
  );
}

export function JoinOrgPage() {
  const { code = "" } = useParams();
  const joinOrg = useJoinOrg();
  const navigate = useNavigate();
  const { notify } = useToast();
  const [orgName, setOrgName] = useState<string | null>(null);

  useEffect(() => {
    if (!code) return;
    apiRequest<{ organizationName: string }>(`/auth/invite-info/${code}`)
      .then((res) => setOrgName(res.organizationName))
      .catch(() => setOrgName(null));
  }, [code]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<JoinOrgInput>({
    resolver: zodResolver(JoinOrgInputSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      inviteCode: code,
    },
  });

  async function onSubmit(values: JoinOrgInput) {
    try {
      await joinOrg.mutateAsync(values);
      notify("Joined workspace. Check your inbox for your verification code.", "success");
      navigate("/verify-email");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not join organization", "error");
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] pt-28 pb-16 px-4 flex items-center justify-center">
      <GlassPanel className="w-full max-w-[420px] p-6 sm:p-7">
        <Link to="/" className="inline-flex mb-4 hover:opacity-85 transition-opacity">
          <BrandLockup size={24} className="text-[15px]" />
        </Link>
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
          {orgName ? `Join ${orgName}` : "Join team workspace"}
        </h1>
        <p className="mt-1 text-[13.5px] text-[var(--ink-secondary)]">
          Accept your invite to collaborate on candidate evaluations.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-3.5" noValidate>
          <input type="hidden" {...register("inviteCode")} />
          <div>
            <label className="block text-[12.5px] font-medium text-[var(--ink-secondary)] mb-1">
              Full name
            </label>
            <input
              type="text"
              placeholder="Jordan Mercer"
              className={inputClass}
              {...register("name")}
            />
            {errors.name && (
              <p className="mt-1 text-[12px] text-[var(--band-low-fg)]">
                {errors.name.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[var(--ink-secondary)] mb-1">
              Work email
            </label>
            <input
              type="email"
              placeholder="jordan@northstar.talent"
              className={inputClass}
              {...register("email")}
            />
            {errors.email && (
              <p className="mt-1 text-[12px] text-[var(--band-low-fg)]">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[var(--ink-secondary)] mb-1">
              Password
            </label>
            <input
              type="password"
              placeholder="••••••••"
              className={inputClass}
              {...register("password")}
            />
            {errors.password && (
              <p className="mt-1 text-[12px] text-[var(--band-low-fg)]">
                {errors.password.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full mt-2"
            loading={joinOrg.isPending}
          >
            Accept invite & join
          </Button>
        </form>
      </GlassPanel>
    </div>
  );
}
