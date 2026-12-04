"use client";

import { moveNotation } from "@/lib/chess/notation";

import React, { useState } from "react";
import { ReviewMove } from "@/types/review";

export interface EvalSparklineProps {
  moves: ReviewMove[];
  currentIndex: number;
  onSelectMove?: (index: number) => void;
}

export function EvalSparkline({
  moves,
  currentIndex,
  onSelectMove,
}: EvalSparklineProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (moves.length === 0) return null;

  const width = 460;
  const height = 72;
  const padX = 10;
  const padY = 8;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;
  const midY = padY + plotH / 2;

  // Include index 0 (Start at 0.0) + all moves (1..N)
  const points = [
    { index: 0, score: 0, label: "Start", san: "Start" },
    ...moves.map((m, i) => ({
      index: i + 1,
      score: Math.max(-10, Math.min(10, m.evalScore)),
      label: m.label,
      san: moveNotation(m.fen, m.san),
    })),
  ];

  const getX = (idx: number) =>
    padX + (idx / Math.max(1, points.length - 1)) * plotW;

  const getY = (score: number) =>
    midY - (score / 10) * (plotH / 2);

  const coords = points.map((p) => ({
    ...p,
    x: getX(p.index),
    y: getY(p.score),
  }));

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${midY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${midY.toFixed(1)} Z`;

  const activePoint = coords[Math.min(currentIndex, coords.length - 1)];
  const displayPoint =
    hoveredIndex !== null ? coords[hoveredIndex] : activePoint;

  const formatScore = (s: number) => (s > 0 ? `+${s.toFixed(1)}` : s.toFixed(1));

  return (
    <div className="rv-inset w-full rounded-xl px-3 py-2 flex flex-col gap-1">
      <div className="flex items-center justify-between text-xs text-ash">
        <span className="font-semibold uppercase tracking-[0.18em] text-ash">
          Advantage Graph
        </span>
        {displayPoint && (
          <span className="font-mono text-ivory">
            {displayPoint.index === 0
              ? "Start (0.0)"
              : `Commit ${displayPoint.index} · ${displayPoint.san} · ${formatScore(displayPoint.score)} (${displayPoint.label})`}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[64px] overflow-visible select-none"
        role="img"
        aria-label="Evaluation advantage graph across commits"
      >
        <defs>
          <clipPath id="eval-above-zero">
            <rect x={0} y={0} width={width} height={midY} />
          </clipPath>
          <clipPath id="eval-below-zero">
            <rect x={0} y={midY} width={width} height={height - midY} />
          </clipPath>
        </defs>

        {/* Background halves */}
        <rect
          x={padX}
          y={padY}
          width={plotW}
          height={plotH / 2}
          fill="var(--color-surface)"
          rx={2}
        />
        <rect
          x={padX}
          y={midY}
          width={plotW}
          height={plotH / 2}
          fill="var(--color-wine)"
          fillOpacity={0.3}
          rx={2}
        />

        {/* Positive (Safe) area fill */}
        <path
          d={areaPath}
          fill="var(--color-ivory)"
          fillOpacity={0.3}
          clipPath="url(#eval-above-zero)"
        />

        {/* Negative (Risk) area fill */}
        <path
          d={areaPath}
          fill="var(--color-blood)"
          fillOpacity={0.6}
          clipPath="url(#eval-below-zero)"
        />

        {/* 0.0 center baseline */}
        <line
          x1={padX}
          y1={midY}
          x2={width - padX}
          y2={midY}
          stroke="var(--color-line)"
          strokeWidth={1}
          strokeDasharray="3 3"
        />

        {/* Advantage line */}
        <path
          d={linePath}
          fill="none"
          stroke="var(--color-ivory)"
          strokeWidth={1.75}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Active commit vertical indicator */}
        {activePoint && (
          <line
            x1={activePoint.x}
            y1={padY}
            x2={activePoint.x}
            y2={height - padY}
            stroke="var(--color-blood-text)"
            strokeWidth={1.25}
            strokeOpacity={0.75}
          />
        )}

        {/* Interactive commit markers */}
        {coords.map((pt) => {
          const isCurrent = pt.index === currentIndex;
          const isBlunder = pt.label === "Blunder";
          const isMistake = pt.label === "Mistake";
          const isBrilliant = pt.label === "Brilliant";

          let dotColor = "var(--color-ash)";
          if (isCurrent) dotColor = "var(--color-ivory)";
          else if (isBlunder) dotColor = "var(--color-blood-text)";
          else if (isMistake) dotColor = "var(--color-orange)";
          else if (isBrilliant) dotColor = "var(--color-cyan)";

          const radius = isCurrent ? 4.5 : isBlunder || isMistake || isBrilliant ? 3 : 2;

          return (
            <g
              key={pt.index}
              className={onSelectMove ? "cursor-pointer" : undefined}
              onMouseEnter={() => setHoveredIndex(pt.index)}
              onMouseLeave={() => setHoveredIndex(null)}
              onClick={() => onSelectMove?.(pt.index)}
            >
              {/* Invisible wider hit target */}
              <circle cx={pt.x} cy={pt.y} r={10} fill="transparent" />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={radius}
                fill={dotColor}
                stroke={isCurrent ? "var(--color-blood-text)" : "var(--color-night)"}
                strokeWidth={1.2}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
