"use client";

import { useState, useEffect, useCallback } from "react";
import { ReviewMove } from "../types/review";
import { useChessSounds } from "./use-chess-sounds";

const STARTING_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

/** How long after a commit's White move Black's reply appears on the board. */
export const REPLY_DELAY_MS = 600;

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
  /** True once the current commit's Black reply is on the board. */
  const [replyShown, setReplyShown] = useState(false);
  const { playSound } = useChessSounds();

  const currentMove: ReviewMove | null =
    currentIndex > 0 && currentIndex <= moves.length ? moves[currentIndex - 1] : null;

  // The settled board shows the reply; while animating it shows the
  // White move alone (index 0 is the position before the first commit).
  const currentFen = currentMove
    ? replyShown && currentMove.reply
      ? currentMove.reply.fen
      : currentMove.fen
    : startFen;
  const currentEval = currentMove ? currentMove.evalScore : 0;
  const lastBoardMove = currentMove
    ? { from: currentMove.fromSquare, to: currentMove.toSquare }
    : null;
  const replyBoardMove =
    replyShown && currentMove?.reply
      ? { from: currentMove.reply.fromSquare, to: currentMove.reply.toSquare }
      : null;

  /**
   * Jump to a commit. `animate` plays only the White move first and lets the
   * reveal effect add Black's reply after REPLY_DELAY_MS; settling shows the
   * reply (when the commit has one) at once. Only the commit's own sound is
   * played here — the reply's sound plays when it is revealed.
   */
  const jumpTo = useCallback(
    (index: number, animate: boolean) => {
      const target = Math.max(0, Math.min(moves.length, index));
      setCurrentIndex(target);
      setReplyShown(!animate && target > 0);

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

  const goToMove = useCallback(
    (index: number) => {
      jumpTo(index, false);
    },
    [jumpTo]
  );

  const nextMove = useCallback(() => {
    if (currentIndex < moves.length) {
      jumpTo(currentIndex + 1, true);
    } else {
      setIsPlaying(false);
    }
  }, [currentIndex, jumpTo, moves.length]);

  const prevMove = useCallback(() => {
    if (currentIndex > 0) {
      jumpTo(currentIndex - 1, false);
    }
  }, [currentIndex, jumpTo]);

  const firstMove = useCallback(() => {
    jumpTo(0, false);
  }, [jumpTo]);

  const lastMove = useCallback(() => {
    jumpTo(moves.length, false);
  }, [jumpTo, moves.length]);

  /** Play the review again from the first commit. */
  const replay = useCallback(() => {
    if (moves.length === 0) return;
    jumpTo(1, true);
    setIsPlaying(true);
  }, [jumpTo, moves.length]);

  const togglePlay = useCallback(() => {
    if (!isPlaying && currentIndex >= moves.length) {
      jumpTo(0, false);
    }
    setIsPlaying((prev) => !prev);
  }, [isPlaying, currentIndex, jumpTo, moves.length]);

  // Reveal effect: while the current commit's White move is shown alone,
  // add Black's reply after REPLY_DELAY_MS. Keyed on the current index, so
  // navigating away cleans the timer up and the old reply never appears.
  useEffect(() => {
    if (currentIndex === 0 || replyShown) return;
    const move = moves[currentIndex - 1];
    const reply = move?.reply;
    if (!reply) return;
    const timer = setTimeout(() => {
      setReplyShown(true);
      playSound(reply.soundType);
    }, REPLY_DELAY_MS);
    return () => clearTimeout(timer);
  }, [currentIndex, replyShown, moves, playSound]);

  // Autoplay timer
  useEffect(() => {
    if (!isPlaying) return;

    const timer = setTimeout(() => {
      if (currentIndex < moves.length) {
        jumpTo(currentIndex + 1, true);
      } else {
        setIsPlaying(false);
      }
    }, autoPlayIntervalMs);

    return () => clearTimeout(timer);
  }, [isPlaying, currentIndex, moves.length, autoPlayIntervalMs, jumpTo]);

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
    replyShown,
    replyBoardMove,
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
