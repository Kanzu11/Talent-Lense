import clsx from "clsx";

export function LogoMark({
  size = 24,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={clsx("shrink-0", className)}
    >
      <rect width="64" height="64" rx="16" fill="var(--accent)" />
      <rect
        x="5"
        y="5"
        width="54"
        height="54"
        rx="12"
        stroke="#FFFFFF"
        strokeOpacity="0.24"
        strokeWidth="1.5"
      />
      <circle cx="32" cy="32" r="15" stroke="#FFFFFF" strokeWidth="4" />
      <line
        x1="32"
        y1="11"
        x2="32"
        y2="15"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <line
        x1="32"
        y1="49"
        x2="32"
        y2="53"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <line
        x1="11"
        y1="32"
        x2="15"
        y2="32"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <line
        x1="49"
        y1="32"
        x2="53"
        y2="32"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="32" cy="32" r="5" fill="#FFFFFF" />
    </svg>
  );
}

export function BrandLockup({
  size = 24,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span className={clsx("inline-flex items-center gap-2.5", className)}>
      <LogoMark size={size} />
      <span className="font-semibold tracking-[-0.025em] text-[var(--ink-primary)]">
        TalentLens
      </span>
    </span>
  );
}
