import { Chess } from "chess.js";
import type { BoardReply, MoveLabel } from "@/types/review";

// ---------------------------------------------------------------------------
// PGN → Move Data
// Converts a complete (terminal) PGN game into per-commit show-layer data.
//
// Every commit is one WHITE move. The commits play the game's LAST N White
// moves, in order, from the position just before them (`startFen`). After
// each White move the next ply — Black's reply — is attached as `reply`
// (cosmetic, never graded). Because the commits take the last N White moves:
//   - every board move is a legal White move from the position shown,
//   - the final commit's White move (white_win) or its reply (black_mate,
//     draw) always lands on the game's real end, so the board reaches the
//     real checkmate or repetition,
//   - SAN comes straight from chess.js, so "+" and "#" appear only when the
//     move really gives check or mate.
// ---------------------------------------------------------------------------

/** Sound type mapped from the move label (Truth Layer → Show Layer). */
export type SoundType = "move" | "capture" | "check" | "blunder" | "mate";

/** Show-layer data for one board move. */
export interface ChessMove {
  /** 0-based index matching ReviewMove.index */
  index: number;
  /** FEN string of the board after this White move */
  fen: string;
  /** Standard Algebraic Notation, e.g. "Nf3" */
  san: string;
  /** Source square, e.g. "g1" */
  fromSquare: string;
  /** Target square, e.g. "f3" */
  toSquare: string;
  /** Sound to play when this move is revealed */
  soundType: SoundType;
  /** Black's reply after this White move, when one exists in the game. */
  reply?: BoardReply;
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
 * Parses a complete PGN game and maps each commit to one White move, chosen
 * from the END of the game, with Black's reply attached to each.
 *
 * @param pgn    - Complete PGN string from games.json (ends in checkmate or draw).
 * @param labels - Truth Layer labels in commit order; one White move per label.
 * @throws If the PGN is invalid, empty, or has fewer White moves than labels.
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

  // Indices of the White plies in the game.
  const whiteIdx: number[] = [];
  history.forEach((m, i) => {
    if (m.color === "w") whiteIdx.push(i);
  });

  const n = labels.length;
  if (whiteIdx.length < n) {
    throw new Error(
      `[pgn-to-moves] PGN has ${whiteIdx.length} White moves but ${n} commits ` +
      `were requested — the game cannot represent this PR:\n${pgn}`
    );
  }

  if (n === 0) {
    return { startFen: chess.fen(), moves: [] };
  }

  // The commits play the last N White moves.
  const commits = whiteIdx.slice(whiteIdx.length - n);

  // Replay everything before the first committed White ply → startFen.
  const replay = new Chess();
  for (let i = 0; i < commits[0]; i++) replay.move(history[i].san);
  const startFen = replay.fen();

  const moves = labels.map((label, i) => {
    const ply = history[commits[i]];
    replay.move(ply.san);
    const soundType =
      labelToSoundOverride(label) ??
      moveSoundType(ply.san, ply.flags, replay.isCheckmate());

    const move: ChessMove = {
      index: i,
      fen: replay.fen(),
      san: ply.san,
      fromSquare: ply.from,
      toSquare: ply.to,
      soundType,
    };

    // Black's reply: the ply right after this White move, when it exists.
    const next = history[commits[i] + 1];
    if (next && next.color === "b") {
      replay.move(next.san);
      move.reply = {
        fen: replay.fen(),
        san: next.san,
        fromSquare: next.from,
        toSquare: next.to,
        soundType: moveSoundType(next.san, next.flags, replay.isCheckmate()) as BoardReply["soundType"],
      };
    }

    return move;
  });

  return { startFen, moves };
}

/** Just the moves of {@link pgnToSequence}. */
export function pgnToMoves(pgn: string, labels: MoveLabel[]): ChessMove[] {
  return pgnToSequence(pgn, labels).moves;
}
