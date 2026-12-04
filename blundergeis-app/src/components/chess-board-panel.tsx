"use client";

import React, { useState, useRef, useEffect } from "react";
import { ChessBoard, PieceTheme } from "./chess-board";
import { EvalBar } from "./eval-bar";
import { EvalSparkline } from "./eval-sparkline";
import { useBoardTheme } from "@/hooks/use-board-theme";
import { ReviewMove } from "@/types/review";

export interface ChessBoardPanelProps {
  fen: string;
  evalScore: number;
  lastMove?: { from: string; to: string } | null;
  replyMove?: { from: string; to: string } | null;
  onPieceDrop?: (sourceSquare: string, targetSquare: string) => boolean;
  getPossibleMoves?: (square: string) => string[];
  boardWidth?: number;
  theme?: PieceTheme;
  moves?: ReviewMove[];
  currentIndex?: number;
  totalMoves?: number;
  isPlaying?: boolean;
  onSelectMove?: (index: number) => void;
  onFirst?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onLast?: () => void;
  onTogglePlay?: () => void;
}

export function ChessBoardPanel({
  fen,
  evalScore,
  lastMove,
  replyMove,
  onPieceDrop,
  getPossibleMoves,
  boardWidth = 480,
  theme = "ghost",
  moves = [],
  currentIndex = 0,
  totalMoves = 0,
  isPlaying = false,
  onSelectMove,
  onFirst,
  onPrev,
  onNext,
  onLast,
  onTogglePlay,
}: ChessBoardPanelProps) {
  const { colors, activePreset, presets, selectPreset } = useBoardTheme();
  const [isThemeOpen, setIsThemeOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isThemeOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsThemeOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isThemeOpen]);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {/* Compact Top Toolbar with Palette Dropdown */}
      <div className="w-full flex items-center justify-end relative" ref={dropdownRef}>
        <button
          type="button"
          onClick={() => setIsThemeOpen((prev) => !prev)}
          title="Board theme"
          aria-expanded={isThemeOpen}
          className="rv-btn-ghost font-medium px-2.5 py-1 text-sm"
        >
          <svg
            className="w-3.5 h-3.5 text-crimson-hover"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
            <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
            <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
            <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
            <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
          </svg>
          <span className="h-3 w-3 rounded-full overflow-hidden flex border border-black/30 shrink-0">
            <span className="w-1/2 h-full" style={{ backgroundColor: colors.light }} />
            <span className="w-1/2 h-full" style={{ backgroundColor: colors.dark }} />
          </span>
          <span className="text-sm">{colors.name}</span>
        </button>

        {isThemeOpen && (
          <div className="absolute right-0 top-full mt-1.5 z-30 w-48 rounded-xl bg-[#120809] border border-crimson/25 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.9)] p-1.5 flex flex-col gap-1">
            {Object.entries(presets).map(([key, p]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  selectPreset(key);
                  setIsThemeOpen(false);
                }}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm font-medium transition ${
                  activePreset === key
                    ? "bg-crimson/15 text-ivory ring-1 ring-crimson/50"
                    : "text-ivory/80 hover:bg-crimson/10 hover:text-ivory"
                }`}
              >
                <span className="h-3.5 w-3.5 rounded-full overflow-hidden flex border border-black/30 shrink-0">
                  <span className="w-1/2 h-full" style={{ backgroundColor: p.light }} />
                  <span className="w-1/2 h-full" style={{ backgroundColor: p.dark }} />
                </span>
                <span className="truncate">{p.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Board with Vertical Eval Bar (Centered) */}
      <div className="flex items-center justify-center gap-3">
        <EvalBar score={evalScore} height={boardWidth} />

        <ChessBoard
          position={fen}
          onPieceDrop={onPieceDrop ?? (() => false)}
          boardWidth={boardWidth}
          theme={theme}
          animationDuration={350}
          lastMove={lastMove}
          replyMove={replyMove}
          getPossibleMoves={getPossibleMoves}
          darkSquareColor={colors.dark}
          lightSquareColor={colors.light}
          highlightColor={colors.highlight}
        />
      </div>

      {/* Playback Controls Toolbar */}
      {onTogglePlay && (
        <div className="rv-inset w-full rounded-xl p-2.5 flex items-center justify-center gap-2 font-mono">
          <button
            onClick={onFirst}
            disabled={currentIndex === 0}
            className="px-2 py-1 rounded-lg hover:bg-crimson/15 hover:text-ivory disabled:opacity-30 disabled:pointer-events-none transition text-ivory/75 text-sm font-bold"
            title="First Move"
          >
            |&lt;
          </button>
          <button
            onClick={onPrev}
            disabled={currentIndex === 0}
            className="px-2 py-1 rounded-lg hover:bg-crimson/15 hover:text-ivory disabled:opacity-30 disabled:pointer-events-none transition text-ivory/75 text-sm font-bold"
            title="Previous Move (Left Arrow)"
          >
            &lt;
          </button>
          <button
            onClick={onTogglePlay}
            className="rv-btn min-w-[4.5rem] px-3.5 py-1.5 text-sm font-sans font-bold"
            title="Auto-Play (Space)"
          >
            {isPlaying ? "Pause" : "Play"}
          </button>
          <button
            onClick={onNext}
            disabled={currentIndex >= totalMoves}
            className="px-2 py-1 rounded-lg hover:bg-crimson/15 hover:text-ivory disabled:opacity-30 disabled:pointer-events-none transition text-ivory/75 text-sm font-bold"
            title="Next Move (Right Arrow)"
          >
            &gt;
          </button>
          <button
            onClick={onLast}
            disabled={currentIndex >= totalMoves}
            className="px-2 py-1 rounded-lg hover:bg-crimson/15 hover:text-ivory disabled:opacity-30 disabled:pointer-events-none transition text-ivory/75 text-sm font-bold"
            title="Final Move"
          >
            &gt;|
          </button>
        </div>
      )}

      {/* Advantage Sparkline across Commits */}
      {moves.length > 0 && (
        <EvalSparkline
          moves={moves}
          currentIndex={currentIndex}
          onSelectMove={onSelectMove}
        />
      )}
    </div>
  );
}
