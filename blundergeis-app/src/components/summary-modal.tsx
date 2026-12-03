"use client";

import React from "react";
import { GameReviewPayload, MoveLabel } from "../types/review";
import { getLabelBadgeStyle } from "./best-move-card";

export interface SummaryModalProps {
  payload: GameReviewPayload;
  isOpen: boolean;
  onClose: () => void;
  onReplay: () => void;
}

export function SummaryModal({
  payload,
  isOpen,
  onClose,
  onReplay,
}: SummaryModalProps) {
  if (!isOpen) return null;

  // Count occurrences of each label
  const labelCounts: Record<MoveLabel, number> = {
    Brilliant: 0,
    Best: 0,
    Good: 0,
    Inaccuracy: 0,
    Mistake: 0,
    Blunder: 0,
  };

  payload.moves.forEach((m) => {
    labelCounts[m.label] = (labelCounts[m.label] || 0) + 1;
  });

  const getOutcomeBanner = () => {
    switch (payload.outcome) {
      case "white_win":
        return {
          title: "PR Approved & Passing",
          subtitle: "All tests pass. Clean implementation ready to merge.",
          badge: "bg-emerald-500/20 text-emerald-400 border-emerald-500/40",
        };
      case "recovery_win":
        return {
          title: "Critical Issues Mitigated",
          subtitle: "Blunders were caught and successfully remediated before landing.",
          badge: "bg-cyan-500/20 text-cyan-400 border-cyan-500/40",
        };
      case "black_mate":
        return {
          title: "Merge Blocked (Fatal Issues)",
          subtitle: "Unresolved blunders broke production CI checks.",
          badge: "bg-rose-500/20 text-rose-400 border-rose-500/40",
        };
      case "draw":
        return {
          title: "PR Stalled / Requires Changes",
          subtitle: "Reviewers requested architectural revisions.",
          badge: "bg-yellow-500/20 text-yellow-400 border-yellow-500/40",
        };
    }
  };

  const outcome = getOutcomeBanner();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="summary-title"
        className="w-full max-w-md rounded-2xl border border-crimson/25 bg-[#0d0607] bg-[linear-gradient(180deg,rgba(201,22,36,0.08),transparent_40%)] p-6 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9),0_0_40px_-18px_rgba(201,22,36,0.5)] flex flex-col gap-5"
      >
        {/* Outcome Header */}
        <div className="flex items-center justify-between border-b border-crimson/15 pb-4">
          <div>
            <h2 id="summary-title" className="font-display text-2xl font-semibold leading-tight text-ivory">
              {outcome.title}
            </h2>
            <p className="mt-0.5 font-mono text-xs text-ash">{payload.repo} #{payload.prNumber}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close report"
            className="flex h-8 w-8 items-center justify-center rounded-md text-ash hover:bg-crimson/15 hover:text-ivory text-lg transition"
          >
            ✕
          </button>
        </div>

        {/* Accuracy Score Card */}
        <div className="rv-inset rounded-xl p-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] uppercase tracking-[0.18em] font-semibold text-ash">
              PR Code Quality Score
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="font-display text-4xl font-bold text-ivory">
                {payload.accuracyScore}
                <span className="text-crimson">%</span>
              </span>
              <span className="text-xs text-ash">accuracy</span>
            </div>
          </div>

          <div
            className={`px-3 py-1.5 rounded-full text-xs font-bold border ${outcome.badge}`}
          >
            {payload.outcome.replace("_", " ").toUpperCase()}
          </div>
        </div>

        {/* Move Classification Breakdown */}
        <div className="flex flex-col gap-2">
          <span className="text-[11px] font-semibold text-ash uppercase tracking-[0.18em]">
            Commit Classifications
          </span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                "Brilliant",
                "Best",
                "Good",
                "Inaccuracy",
                "Mistake",
                "Blunder",
              ] as MoveLabel[]
            ).map((lbl) => {
              const b = getLabelBadgeStyle(lbl);
              return (
                <div
                  key={lbl}
                  className={`rounded-lg p-2 border flex items-center justify-between text-xs ${b.bg} ${b.border}`}
                >
                  <span className={`font-semibold ${b.text}`}>
                    {b.icon} {lbl}
                  </span>
                  <span className="font-mono font-bold text-ivory">
                    {labelCounts[lbl]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={() => {
              onClose();
              onReplay();
            }}
            className="rv-btn flex-1 py-2.5 text-xs"
          >
            Replay Review
          </button>
          <button
            onClick={onClose}
            className="rv-btn-ghost flex-1 py-2.5 text-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
