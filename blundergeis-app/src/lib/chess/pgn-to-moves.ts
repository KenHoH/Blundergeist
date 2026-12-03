import { Chess } from "chess.js";
import type { MoveLabel } from "@/types/review";

// ---------------------------------------------------------------------------
// PGN → Move Data
// Converts a complete (terminal) PGN game into per-commit show-layer data.
//
// The commits play the game's LAST N plies, one ply each, in order, starting
// from the position just before them (`startFen`). So:
//   - every board move is a legal move from the position shown before it,
//   - the last commit always lands on the game's final ply, so the board
//     still reaches the real checkmate or draw,
//   - SAN comes straight from chess.js, so "+" and "#" appear only when the
//     move really gives check or mate.
// (An earlier version sampled plies spread across the whole game, which made
// moves jump between unrelated positions, e.g. "Qh5#" as the first move.)
// ---------------------------------------------------------------------------

/** Sound type mapped from the move label (Truth Layer → Show Layer). */
export type SoundType = "move" | "capture" | "check" | "blunder" | "mate";

/** Show-layer data for one board move. */
export interface ChessMove {
  /** 0-based index matching ReviewMove.index */
  index: number;
  /** FEN string of the board after this move */
  fen: string;
  /** Standard Algebraic Notation, e.g. "Nf3" */
  san: string;
  /** Source square, e.g. "g1" */
  fromSquare: string;
  /** Target square, e.g. "f3" */
  toSquare: string;
  /** Sound to play when this move is revealed */
  soundType: SoundType;
}

/** The commits' board moves plus the position they start from. */
export interface ChessSequence {
  /** Board before the first commit's move. */
  startFen: string;
  moves: ChessMove[];
}

// ---------------------------------------------------------------------------
// Label → SoundType mapping
// ---------------------------------------------------------------------------

function labelToSoundOverride(label: MoveLabel): SoundType | null {
  switch (label) {
    case "Blunder":
      return "blunder";
    case "Brilliant":
    case "Best":
    case "Good":
    case "Inaccuracy":
    case "Mistake":
      return null; // let the move itself decide
  }
}

function moveSoundType(san: string, flags: string, isCheckmate: boolean): SoundType {
  if (isCheckmate) return "mate";
  if (san.includes("+")) return "check";
  // chess.js flags: c = capture, e = en passant capture
  if (flags.includes("c") || flags.includes("e")) return "capture";
  return "move";
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Parses a complete PGN game and maps each commit to one consecutive ply at
 * the end of the game.
 *
 * @param pgn    - Complete PGN string from games.json (ends in checkmate or draw).
 * @param labels - Truth Layer labels in commit order; one ply per label.
 * @throws If the PGN is invalid, empty, or shorter than the label count.
 */
export function pgnToSequence(pgn: string, labels: MoveLabel[]): ChessSequence {
  const chess = new Chess();

  try {
    chess.loadPgn(pgn);
  } catch (err) {
    throw new Error(`[pgn-to-moves] Failed to parse PGN: ${String(err)}\n${pgn}`);
  }

  const history = chess.history({ verbose: true });

  if (history.length === 0) {
    throw new Error(`[pgn-to-moves] PGN has no moves:\n${pgn}`);
  }

  const n = labels.length;
  if (history.length < n) {
    throw new Error(
      `[pgn-to-moves] PGN has ${history.length} plies but ${n} moves/labels ` +
      `were requested — the game cannot represent this PR:\n${pgn}`
    );
  }

  const first = history.length - n;
  const replay = new Chess();
  for (let i = 0; i < first; i++) replay.move(history[i].san);
  const startFen = replay.fen();

  const moves = labels.map((label, i) => {
    const ply = history[first + i];
    replay.move(ply.san);
    const soundType =
      labelToSoundOverride(label) ?? moveSoundType(ply.san, ply.flags, replay.isCheckmate());
    return {
      index: i,
      fen: replay.fen(),
      san: ply.san,
      fromSquare: ply.from,
      toSquare: ply.to,
      soundType,
    };
  });

  return { startFen, moves };
}

/** Just the moves of {@link pgnToSequence}. */
export function pgnToMoves(pgn: string, labels: MoveLabel[]): ChessMove[] {
  return pgnToSequence(pgn, labels).moves;
}
