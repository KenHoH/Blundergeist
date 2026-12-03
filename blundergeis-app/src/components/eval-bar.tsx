"use client";

import React from "react";

export interface EvalBarProps {
  score: number; // Clamped -10.0 to +10.0
  height?: number | string;
}

export function EvalBar({ score, height = 480 }: EvalBarProps) {
  // Clamp score between -10 and +10
  const clamped = Math.max(-10, Math.min(10, score));

  // Calculate percentage of white (bottom) vs black (top)
  // At score 0 -> 50%
  // At score +10 -> 95%
  // At score -10 -> 5%
  const whitePercent = Math.min(95, Math.max(5, 50 + (clamped / 10) * 45));
  const blackPercent = 100 - whitePercent;

  const displayScore =
    clamped > 0 ? `+${clamped.toFixed(1)}` : clamped.toFixed(1);

  return (
    <div
      style={{ height }}
      className="group relative flex flex-col items-center gap-1 select-none"
      title={`Code health score (${displayScore}): higher (+) = safer to merge, lower (-) = higher risk`}
    >
      {/* Top Side Label */}
      <span className="text-[9px] font-bold uppercase tracking-wider text-crimson-hover leading-none">
        Risk
      </span>

      {/* Vertical Bar */}
      <div className="relative flex-1 w-8 rounded-lg overflow-hidden bg-black border border-crimson/30 shadow-[0_0_18px_-6px_rgba(201,22,36,0.45)] flex flex-col justify-between">
        {/* Risk / Black's section (Top) */}
        <div
          className="w-full bg-linear-to-b from-[#2a080c] to-[#4a0d13] transition-all duration-300 ease-out flex items-start justify-center pt-1.5"
          style={{ height: `${blackPercent}%` }}
        >
          {clamped < 0 && (
            <span className="font-mono text-[10px] font-bold text-[#ff8a92] drop-shadow">
              {displayScore}
            </span>
          )}
        </div>

        {/* Safe / White's section (Bottom) */}
        <div
          className="w-full bg-ivory transition-all duration-300 ease-out flex items-end justify-center pb-1.5"
          style={{ height: `${whitePercent}%` }}
        >
          {clamped >= 0 && (
            <span className="font-mono text-[10px] font-bold text-ink drop-shadow">
              {displayScore}
            </span>
          )}
        </div>

        {/* Center 0.0 marker line */}
        <div className="absolute top-1/2 left-0 right-0 h-[1px] bg-crimson/70 pointer-events-none" />
      </div>

      {/* Bottom Side Label */}
      <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-400/90 leading-none">
        Safe
      </span>

      {/* Hover Tooltip */}
      <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-full ml-2.5 top-1/2 -translate-y-1/2 z-30 w-52 rounded-lg bg-[#120809] border border-crimson/25 px-3 py-2 text-[11px] text-ivory/85 shadow-xl">
        <div className="font-semibold text-ivory mb-0.5">
          Code Health Score ({displayScore})
        </div>
        <p className="text-ash leading-snug">
          Higher (+) = safer to merge. Lower (-) = higher regression or CI risk.
        </p>
      </div>
    </div>
  );
}
