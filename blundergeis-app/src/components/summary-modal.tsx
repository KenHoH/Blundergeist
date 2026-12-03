"use client";

import React, { useEffect, useRef } from "react";
import { GameReviewPayload } from "../types/review";
import { MoveLabelIcon, getLabelBadgeStyle } from "./best-move-card";
import {
  LABEL_ORDER,
  TONE_BADGE,
  TONE_TEXT,
  countLabels,
  reviewVerdict,
  scoreExplanation,
  scoreTone,
} from "@/lib/review-verdict";

export interface SummaryModalProps {
  payload: GameReviewPayload;
  isOpen: boolean;
  onClose: () => void;
  /** Play the review again from the first commit. */
  onReplay: () => void;
}

/**
 * The Game Report. Opens only from the header's "Game Report" button.
 * A native modal <dialog>: the page behind is inert (focus stays inside),
 * Esc closes it, and focus goes back to the button that opened it.
 */
export function SummaryModal({ payload, isOpen, onClose, onReplay }: SummaryModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Fires for Esc, the buttons and backdrop clicks alike.
  const handleClose = () => {
    openerRef.current?.focus({ preventScroll: true });
    openerRef.current = null;
    if (isOpen) onClose();
  };

  const counts = countLabels(payload.moves);
  const verdict = reviewVerdict(payload);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="summary-title"
      aria-describedby="summary-detail"
      onClose={handleClose}
      // A click on the backdrop lands on the <dialog> itself.
      onClick={(e) => {
        if (e.target === e.currentTarget) dialogRef.current?.close();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto bg-transparent p-0 text-ivory backdrop:bg-black/75 backdrop:backdrop-blur-sm"
    >
      {isOpen && (
        <div className="rounded-2xl border border-crimson/25 bg-[#0d0607] bg-[linear-gradient(180deg,rgba(201,22,36,0.08),transparent_40%)] p-6 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9),0_0_40px_-18px_rgba(201,22,36,0.5)] flex flex-col gap-5">
          {/* Verdict */}
          <div className="flex items-start justify-between gap-3 border-b border-crimson/15 pb-4">
            <div className="min-w-0">
              <span className="text-[11px] uppercase tracking-[0.18em] font-semibold text-ash">
                Game Report
              </span>
              <h2 id="summary-title" className={`font-display text-2xl font-semibold leading-tight ${TONE_TEXT[verdict.tone]}`}>
                {verdict.label}
              </h2>
              <p id="summary-detail" className="mt-0.5 text-xs text-ivory/80">
                {verdict.detail}
              </p>
              <p className="mt-1 font-mono text-xs text-ash">
                {payload.repo} #{payload.prNumber}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close report"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ash hover:bg-crimson/15 hover:text-ivory text-lg transition cursor-pointer"
            >
              ✕
            </button>
          </div>

          {/* Score, what it's made of, and the board's result */}
          <div className="rv-inset rounded-xl p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11px] uppercase tracking-[0.18em] font-semibold text-ash">
                PR Accuracy
              </span>
              <div className={`font-display text-4xl font-bold mt-0.5 ${TONE_TEXT[scoreTone(payload.accuracyScore)]}`}>
                {payload.accuracyScore}%
              </div>
              <p className="text-xs text-ash mt-0.5">{scoreExplanation(payload.moves)}</p>
            </div>
            <div
              className={`shrink-0 max-w-[9.5rem] px-3 py-1.5 rounded-xl text-[11px] font-semibold border text-center leading-snug ${TONE_BADGE[verdict.tone]}`}
              title="How the game on the board ended"
            >
              <span className="block text-[9px] uppercase tracking-[0.16em] opacity-75">On the board</span>
              {verdict.chess}
            </div>
          </div>

          {/* Grades */}
          <div className="flex flex-col gap-2">
            <span className="text-[11px] font-semibold text-ash uppercase tracking-[0.18em]">
              Commit grades
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {LABEL_ORDER.map((lbl) => {
                const b = getLabelBadgeStyle(lbl);
                const n = counts[lbl];
                return (
                  <div
                    key={lbl}
                    className={`rounded-lg p-2 border flex items-center justify-between gap-2 text-xs transition-opacity ${b.bg} ${b.border} ${n === 0 ? "opacity-40" : ""}`}
                  >
                    <span className={`inline-flex items-center gap-1 font-semibold ${b.text}`}>
                      <MoveLabelIcon label={lbl} />
                      {lbl}
                    </span>
                    <span className={`font-mono font-bold ${n === 0 ? "text-ash" : "text-ivory"}`}>{n}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                dialogRef.current?.close();
                onReplay();
              }}
              className="rv-btn flex-1 py-2.5 text-xs"
            >
              Replay from move 1
            </button>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="rv-btn-ghost flex-1 py-2.5 text-xs"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
