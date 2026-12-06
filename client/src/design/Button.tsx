import clsx from "clsx";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  leftIcon,
  rightIcon,
  loading = false,
  disabled,
  className,
  children,
  ...rest
}: ButtonProps) {
  const isDisabled = disabled || loading;

  const sizeStyles: Record<ButtonSize, string> = {
    sm: "min-h-[36px] h-9 sm:h-8 sm:min-h-0 px-3 text-[13px] rounded-lg gap-1.5",
    md: "min-h-[38px] h-9.5 sm:h-9 px-3.5 text-[13.5px] rounded-[10px] gap-2",
    lg: "min-h-[42px] h-10.5 sm:h-10 px-4.5 text-[14px] rounded-xl gap-2",
  };

  const variantStyles: Record<ButtonVariant, string> = {
    primary:
      "bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_1px_2px_rgba(15,18,24,0.16)]",
    secondary:
      "bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] shadow-[0_1px_2px_rgba(15,18,24,0.04)]",
    ghost:
      "bg-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-surface-hover)]",
    danger:
      "bg-[var(--band-low-bg)] text-[var(--band-low-fg)] border border-[var(--band-low-border)] hover:opacity-90",
  };

  return (
    <button
      disabled={isDisabled}
      className={clsx(
        "inline-flex items-center justify-center font-medium tracking-[-0.01em] transition-all duration-150 cursor-pointer select-none active:scale-[0.98] disabled:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:opacity-50 disabled:cursor-not-allowed",
        sizeStyles[size],
        variantStyles[variant],
        className
      )}
      {...rest}
    >
      {loading ? (
        <span className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin transition-opacity duration-150" />
      ) : (
        leftIcon
      )}
      <span>{children}</span>
      {!loading && rightIcon}
    </button>
  );
}
