export function getScoreBand(score: number | null): "high" | "mid" | "low" | "none" {
  if (score === null || Number.isNaN(score)) return "none";
  if (score >= 75) return "high";
  if (score >= 50) return "mid";
  return "low";
}

export function ScoreRing({
  score,
  size = 44,
  strokeWidth = 3.5,
}: {
  score: number | null;
  size?: number;
  strokeWidth?: number;
}) {
  const band = getScoreBand(score);
  const radius = (size - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = score === null ? 0 : Math.max(0, Math.min(100, score));
  const dashOffset = circumference - (pct / 100) * circumference;

  const strokeColor =
    band === "high"
      ? "var(--band-high-fg)"
      : band === "mid"
        ? "var(--band-mid-fg)"
        : band === "low"
          ? "var(--band-low-fg)"
          : "var(--border-strong)";

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0 tabular-nums"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border-hairline)"
          strokeWidth={strokeWidth}
        />
        {score !== null && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{
              transition: "stroke-dashoffset 320ms var(--ease-spring)",
            }}
          />
        )}
      </svg>
      <span
        className="absolute font-semibold tracking-tight text-[var(--ink-primary)]"
        style={{ fontSize: size >= 52 ? 15 : 12.5 }}
      >
        {score === null ? "—" : score}
      </span>
    </div>
  );
}

