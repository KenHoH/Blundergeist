"use client";

import { useState, useEffect, useCallback } from "react";
import { ReviewMove } from "../types/review";
import { useChessSounds } from "./use-chess-sounds";

const STARTING_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

/**
 * @param startFen - Board before the first commit (the payload's startFen);
 *                   the standard starting position when omitted.
 */
export function useReviewPlayer(
  moves: ReviewMove[],
  autoPlayIntervalMs = 1600,
  startFen: string = STARTING_FEN
) {
  const [currentIndex, setCurrentIndex] = useState(0); // 0 = start of game
  const [isPlaying, setIsPlaying] = useState(false);
  const { playSound } = useChessSounds();

  const currentMove: ReviewMove | null =
    currentIndex > 0 && currentIndex <= moves.length ? moves[currentIndex - 1] : null;

  const currentFen = currentMove ? currentMove.fen : startFen;
  const currentEval = currentMove ? currentMove.evalScore : 0;
  const lastBoardMove = currentMove
    ? { from: currentMove.fromSquare, to: currentMove.toSquare }
    : null;

  const goToMove = useCallback(
    (index: number) => {
      const target = Math.max(0, Math.min(moves.length, index));
      setCurrentIndex(target);

      if (target > 0) {
        const move = moves[target - 1];
        if (move?.soundType) {
          playSound(move.soundType);
        }
      } else {
        playSound("move");
      }
    },
    [moves, playSound]
  );

  const nextMove = useCallback(() => {
    if (currentIndex < moves.length) {
      goToMove(currentIndex + 1);
    } else {
      setIsPlaying(false);
    }
  }, [currentIndex, goToMove, moves.length]);

  const prevMove = useCallback(() => {
    if (currentIndex > 0) {
      goToMove(currentIndex - 1);
    }
  }, [currentIndex, goToMove]);

  const firstMove = useCallback(() => {
    goToMove(0);
  }, [goToMove]);

  const lastMove = useCallback(() => {
    goToMove(moves.length);
  }, [goToMove, moves.length]);

  /** Play the review again from the first commit. */
  const replay = useCallback(() => {
    if (moves.length === 0) return;
    goToMove(1);
    setIsPlaying(true);
  }, [goToMove, moves.length]);

  const togglePlay = useCallback(() => {
    if (!isPlaying && currentIndex >= moves.length) {
      goToMove(0);
    }
    setIsPlaying((prev) => !prev);
  }, [isPlaying, currentIndex, goToMove, moves.length]);

  // Autoplay timer
  useEffect(() => {
    if (!isPlaying) return;

    const timer = setTimeout(() => {
      if (currentIndex < moves.length) {
        goToMove(currentIndex + 1);
      } else {
        setIsPlaying(false);
      }
    }, autoPlayIntervalMs);

    return () => clearTimeout(timer);
  }, [isPlaying, currentIndex, moves.length, autoPlayIntervalMs, goToMove]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      // Typing, and anything inside an open dialog, isn't board navigation.
      if (target?.closest("input, textarea, select, [contenteditable], dialog, [role='dialog']")) {
        return;
      }
      // Space on a focused button or link activates it rather than Play.
      if (e.key === " " && target?.closest("button, a[href], [role='button']")) return;

      if (e.key === "ArrowRight") {
        e.preventDefault();
        nextMove();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        prevMove();
      } else if (e.key === " ") {
        e.preventDefault();
        togglePlay();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [nextMove, prevMove, togglePlay]);

  return {
    currentIndex,
    totalMoves: moves.length,
    currentMove,
    currentFen,
    currentEval,
    lastBoardMove,
    isPlaying,
    goToMove,
    nextMove,
    prevMove,
    firstMove,
    lastMove,
    togglePlay,
    replay,
  };
}
