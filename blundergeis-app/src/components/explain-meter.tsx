/**
 * How many AI explanations a PR has left. The budget is stored per PR on the
 * server (src/app/api/explain/route.ts), so everyone viewing the PR shares it.
 * It resets when the PR gets new commits (new head SHA) or 24 hours after the
 * last use (the Redis key's TTL is refreshed on each use).
 */

export const EXPLAIN_RESET_NOTE =
  "Resets when this PR gets new commits, or 24 hours after the last one was used.";

/** One-line status: how many are left, and that they're shared. */
export function explainSummary(left: number, max: number): string {
  if (left <= 0) return "None left for this PR";
  return `${left} of ${max} left · shared by everyone viewing this PR`;
}

/** Button text that states the cost before the click. */
export function explainButtonLabel(base: string, left: number): string {
  return left === 1 ? `${base} · last one left` : `${base} · uses 1 of ${left} left`;
}

/** A row of diamonds: filled for each explanation left, hollow for each used. */
export function ExplainMeter({ left, max }: { left: number; max: number }) {
  const filled = Math.min(max, Math.max(0, left));
  return (
    <span
      role="img"
      aria-label={`${filled} of ${max} AI explanations left for this PR`}
      className="inline-flex items-center gap-1"
    >
      {Array.from({ length: max }, (_, i) => {
        const isLeft = i < filled;
        return (
          <svg
            key={i}
            data-slot={isLeft ? "left" : "used"}
            viewBox="0 0 12 12"
            aria-hidden="true"
            className={`size-3 ${isLeft ? "text-crimson-hover" : "text-ash/50"}`}
          >
            <path
              d="M6 1 11 6 6 11 1 6Z"
              fill={isLeft ? "currentColor" : "none"}
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </svg>
        );
      })}
    </span>
  );
}
