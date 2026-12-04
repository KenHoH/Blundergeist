"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChessBoard } from "./chess-board";
import { EvalBar } from "./eval-bar";
import { MoveBadge } from "./best-move-card";
import { useBoardTheme } from "@/hooks/use-board-theme";
import {
  PREVIEW_STEPS,
  TOTAL_COMMITS,
} from "./hero-preview-steps";

const STEP_MS = 2800;
const EVAL_BAR_SPACE = 44; // eval bar (32px) + gap
const BOARD_MIN = 200;
const BOARD_MAX = 360;

function subscribeReducedMotion(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false
  );
}

function formatEval(score: number) {
  return score > 0 ? `+${score.toFixed(1)}` : score.toFixed(1);
}

export function HeroPreview() {
  const [stepIdx, setStepIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [boardWidth, setBoardWidth] = useState(272);
  const boardRowRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const { colors } = useBoardTheme();

  const isPlaying = !isPaused && !isHovered && !reducedMotion;

  useEffect(() => {
    if (!isPlaying) return;
    const id = setInterval(() => {
      setStepIdx((prev) => (prev + 1) % PREVIEW_STEPS.length);
    }, STEP_MS);
    return () => clearInterval(id);
  }, [isPlaying]);

  // Size the board to its container so it stays proportional on every screen.
  useEffect(() => {
    const el = boardRowRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const available = Math.floor(entry.contentRect.width - EVAL_BAR_SPACE);
      setBoardWidth(Math.max(BOARD_MIN, Math.min(BOARD_MAX, available)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const active = PREVIEW_STEPS[stepIdx];
  const prevEval = stepIdx > 0 ? PREVIEW_STEPS[stepIdx - 1].evalScore : 0;
  const delta = active.evalScore - prevEval;

  return (
    <figure
      aria-label="Sample review of acme-corp/quantum-api pull request 142"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsHovered(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsHovered(false);
      }}
      className="w-full max-w-[440px] overflow-hidden lg:max-w-[400px] xl:max-w-[460px] 2xl:max-w-[500px] rounded-xl border border-zinc-800 bg-zinc-900/50"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-4 py-2.5">
        <div className="flex min-w-0 items-baseline gap-2 text-sm">
          <span className="shrink-0 text-zinc-500">Sample</span>
          <span className="truncate font-mono text-zinc-300">acme-corp/quantum-api#142</span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="font-mono text-sm tabular-nums text-zinc-500">
            {active.commitNumber}/{TOTAL_COMMITS}
          </span>
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-label={isPaused ? "Play sample" : "Pause sample"}
            title={isPaused ? "Play" : "Pause"}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
          >
            {isPaused ? (
              <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
            ) : (
              <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Board + eval bar */}
      <div ref={boardRowRef} className="flex justify-center gap-3 px-4 pt-4">
        <EvalBar score={active.evalScore} height={boardWidth} />
        <ChessBoard
          position={active.fen}
          onPieceDrop={() => false}
          boardWidth={boardWidth}
          theme="ghost"
          animationDuration={reducedMotion ? 0 : 300}
          lastMove={{ from: active.from, to: active.to }}
          darkSquareColor={colors.dark}
          lightSquareColor={colors.light}
          highlightColor={colors.highlight}
        />
      </div>

      {/* Commits ↔ moves */}
      <ol className="flex flex-col gap-1 p-2 pt-3">
        {PREVIEW_STEPS.map((step, idx) => {
          const isCurrent = idx === stepIdx;
          return (
            <li key={step.sha}>
              <button
                type="button"
                onClick={() => {
                  setStepIdx(idx);
                  setIsPaused(true);
                }}
                aria-current={isCurrent ? "step" : undefined}
                className={`grid w-full cursor-pointer grid-cols-[2rem_1fr_auto] items-center gap-x-2 rounded-md px-2 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 ${
                  isCurrent ? "bg-zinc-800/80" : "hover:bg-zinc-800/40"
                }`}
              >
                <span className={`font-mono text-xs tabular-nums ${isCurrent ? "text-zinc-300" : "text-zinc-600"}`}>
                  #{step.commitNumber}
                </span>
                <span className={`truncate text-sm ${isCurrent ? "text-zinc-50" : "text-zinc-400"}`}>
                  {step.message}
                </span>
                <MoveBadge label={step.label} />
                {isCurrent && (
                  <span className="col-start-2 col-end-4 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400">
                    <span className="font-mono text-zinc-300">
                      {step.from}→{step.to}
                    </span>
                    <span className="text-zinc-600" aria-hidden="true">·</span>
                    <span className={`font-mono tabular-nums ${step.evalScore >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                      eval {formatEval(step.evalScore)}
                      <span className="text-zinc-500"> ({formatEval(delta)})</span>
                    </span>
                    <span className="text-zinc-600" aria-hidden="true">·</span>
                    <span>{step.note}</span>
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
