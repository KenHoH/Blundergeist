"use client";

import React, { useEffect, useState } from "react";
import { ChessBoard } from "./chess-board";
import { EvalBar } from "./eval-bar";
import { MoveBadge } from "./best-move-card";
import { useBoardTheme } from "@/hooks/use-board-theme";
import { MoveLabel } from "@/types/review";

interface PreviewStep {
  commitNumber: number;
  sha: string;
  message: string;
  label: MoveLabel;
  evalScore: number;
  fen: string;
  from: string;
  to: string;
  note: string;
}

const PREVIEW_STEPS: PreviewStep[] = [
  {
    commitNumber: 1,
    sha: "e4a1b02",
    message: "feat: setup auth middleware & schemas",
    label: "Best",
    evalScore: 0.4,
    fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1",
    from: "e2",
    to: "e4",
    note: "Clean isolated middleware with tests",
  },
  {
    commitNumber: 5,
    sha: "c7d2e8b",
    message: "perf: multi-tenant redis session cache",
    label: "Brilliant",
    evalScore: 2.4,
    fen: "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3",
    from: "f1",
    to: "c4",
    note: "85% lower lookup latency, zero lock contention",
  },
  {
    commitNumber: 6,
    sha: "1e8f3b4",
    message: "chore: add bypass header for local tests",
    label: "Inaccuracy",
    evalScore: 1.2,
    fen: "r1bqkbnr/ppp2ppp/2np4/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4",
    from: "d7",
    to: "d6",
    note: "Bypass header lacks NODE_ENV check",
  },
  {
    commitNumber: 8,
    sha: "5d2a1f0",
    message: "merge: skip smoke test CI on main",
    label: "Blunder",
    evalScore: -2.5,
    fen: "r1bq1bnr/ppp2kpp/2np4/4p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQ - 0 5",
    from: "e8",
    to: "f7",
    note: "Eval drops to -2.5: bypassed CI breaks prod",
  },
];

export function HeroPreview() {
  const [stepIdx, setStepIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const { colors } = useBoardTheme();

  useEffect(() => {
    if (isPaused) return;
    const id = setInterval(() => {
      setStepIdx((prev) => (prev + 1) % PREVIEW_STEPS.length);
    }, 2600);
    return () => clearInterval(id);
  }, [isPaused]);

  const active = PREVIEW_STEPS[stepIdx];

  return (
    <div className="w-full max-w-[460px] mx-auto rounded-2xl border border-zinc-800 bg-zinc-900/90 p-4 shadow-2xl flex flex-col gap-3">
      {/* Preview Header */}
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="font-mono font-semibold text-zinc-200">
            Live Preview · acme-corp/quantum-api#142
          </span>
        </div>
        <button
          type="button"
          onClick={() => setIsPaused((p) => !p)}
          className="px-2 py-0.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer"
        >
          {isPaused ? "Resume" : "Pause"}
        </button>
      </div>

      {/* Board + Eval Bar */}
      <div className="flex items-center justify-center gap-2.5">
        <EvalBar score={active.evalScore} height={272} />
        <ChessBoard
          position={active.fen}
          onPieceDrop={() => false}
          boardWidth={272}
          theme="ghost"
          animationDuration={350}
          lastMove={{ from: active.from, to: active.to }}
          darkSquareColor={colors.dark}
          lightSquareColor={colors.light}
          highlightColor={colors.highlight}
        />
      </div>

      {/* Mini Commit List */}
      <div className="flex flex-col gap-1.5 pt-1">
        {PREVIEW_STEPS.map((step, idx) => {
          const isCurrent = idx === stepIdx;
          return (
            <button
              key={step.sha}
              type="button"
              onClick={() => {
                setStepIdx(idx);
                setIsPaused(true);
              }}
              className={`w-full text-left px-3 py-2 rounded-lg border flex items-center justify-between gap-2 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                isCurrent
                  ? "bg-emerald-500/15 border-emerald-500/50 text-zinc-50"
                  : "bg-zinc-950/60 border-zinc-800/80 text-zinc-300 hover:bg-zinc-800/80"
              }`}
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium truncate">{step.message}</p>
                {isCurrent && (
                  <p className="text-[11px] text-zinc-300 truncate mt-0.5">
                    {step.note}
                  </p>
                )}
              </div>
              <div className="shrink-0">
                <MoveBadge label={step.label} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
