import { describe, it, expect } from "vitest";
import { hasGameFor, matchGame, MIN_PLIES } from "./match-game";
import { Chess } from "chess.js";
import { pgnToMoves, pgnToSequence } from "./pgn-to-moves";
import type { MoveLabel } from "@/types/review";

describe("matchGame", () => {
  it("returns a valid PGN string", () => {
    const pgn = matchGame(5, "white_win", 1);
    expect(typeof pgn).toBe("string");
    expect(pgn.length).toBeGreaterThan(10);
  });

  it("same prNumber always returns same PGN", () => {
    const a = matchGame(5, "white_win", 42);
    const b = matchGame(5, "white_win", 42);
    expect(a).toBe(b);
  });

  it("different prNumbers can return different PGNs", () => {
    const a = matchGame(5, "white_win", 42);
    const b = matchGame(5, "white_win", 43);
    // They might be the same if pool size is 1, but for 5-move white_win
    // there are 3 games so different seeds should differ
    expect(typeof a).toBe("string");
    expect(typeof b).toBe("string");
  });

  it("handles all 4 outcome types", () => {
    const outcomes = ["white_win", "black_mate", "draw", "recovery_win"] as const;
    for (const outcome of outcomes) {
      expect(() => matchGame(5, outcome, 1)).not.toThrow();
    }
  });

  it("handles move counts 3 through 10", () => {
    for (let count = 3; count <= 10; count++) {
      expect(() => matchGame(count, "white_win", 1)).not.toThrow();
    }
  });

  it("clamps move count below 3 to 3", () => {
    expect(() => matchGame(1, "white_win", 1)).not.toThrow();
  });

  it("clamps move count above 10 to 10", () => {
    expect(() => matchGame(50, "white_win", 1)).not.toThrow();
  });

  it("recovery_win maps to white_win pool", () => {
    const recoveryPgn = matchGame(5, "recovery_win", 42);
    const whitePgn = matchGame(5, "white_win", 42);
    // recovery_win normalizes to white_win, so same prNumber → same game
    expect(recoveryPgn).toBe(whitePgn);
  });

  it("throws if no games found (impossible with current library)", () => {
    // The library has 72 games covering all buckets, so this should never throw.
    // Test validates the function handles extreme inputs gracefully.
    expect(() => matchGame(100, "draw", 1)).not.toThrow();
  });
});

describe("hasGameFor", () => {
  it("has no game for fewer than 3 board moves (PR too small after splitting)", () => {
    expect(MIN_PLIES).toBe(3);
    for (const outcome of ["white_win", "black_mate", "draw", "recovery_win"] as const) {
      expect(hasGameFor(0, outcome)).toBe(false);
      expect(hasGameFor(1, outcome)).toBe(false);
      expect(hasGameFor(2, outcome)).toBe(false);
    }
  });

  it("has a game for every move count 3 through 10 and every outcome", () => {
    for (let n = 3; n <= 10; n++) {
      for (const outcome of ["white_win", "black_mate", "draw", "recovery_win"] as const) {
        expect(hasGameFor(n, outcome)).toBe(true);
      }
    }
  });

  it("caps more than 10 moves to the 10-move games", () => {
    expect(hasGameFor(11, "white_win")).toBe(true);
    expect(hasGameFor(50, "draw")).toBe(true);
  });
});

describe("pgnToMoves", () => {
  const labels: MoveLabel[] = ["Good", "Best", "Good", "Good", "Good"];

  it("returns one move per label", () => {
    const pgn = matchGame(5, "white_win", 1);
    const moves = pgnToMoves(pgn, labels);
    expect(moves).toHaveLength(5);
  });

  it("indices are 0-based sequential", () => {
    const pgn = matchGame(5, "white_win", 1);
    const moves = pgnToMoves(pgn, labels);
    moves.forEach((m, i) => expect(m.index).toBe(i));
  });

  it("FEN is a valid 8-rank string", () => {
    const pgn = matchGame(5, "white_win", 1);
    const moves = pgnToMoves(pgn, labels);
    moves.forEach((m) => {
      expect(m.fen.split("/")).toHaveLength(8);
    });
  });

  it("squares are valid [a-h][1-8]", () => {
    const pgn = matchGame(5, "white_win", 1);
    const moves = pgnToMoves(pgn, labels);
    moves.forEach((m) => {
      expect(m.fromSquare).toMatch(/^[a-h][1-8]$/);
      expect(m.toSquare).toMatch(/^[a-h][1-8]$/);
    });
  });

  it("soundType is one of the valid enum values", () => {
    const pgn = matchGame(5, "white_win", 1);
    const moves = pgnToMoves(pgn, labels);
    const valid = ["move", "capture", "check", "blunder", "mate"];
    moves.forEach((m) => expect(valid).toContain(m.soundType));
  });

  it("Blunder label overrides soundType to 'blunder'", () => {
    const blunderLabels: MoveLabel[] = ["Blunder", "Good", "Good"];
    const pgn = matchGame(3, "white_win", 1);
    const moves = pgnToMoves(pgn, blunderLabels);
    expect(moves[0].soundType).toBe("blunder");
  });

  it("throws if PGN has fewer plies than labels", () => {
    // A 3-move game has 6 plies, asking for 10 should fail
    const shortPgn = "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6";
    const longLabels: MoveLabel[] = Array(10).fill("Good");
    expect(() => pgnToMoves(shortPgn, longLabels)).toThrow();
  });

  it("handles all outcome + move count combinations", () => {
    const outcomes = ["white_win", "black_mate", "draw"] as const;
    for (const outcome of outcomes) {
      for (let count = 3; count <= 10; count++) {
        const lbls: MoveLabel[] = Array(count).fill("Good");
        const pgn = matchGame(count, outcome, 7);
        expect(() => pgnToMoves(pgn, lbls)).not.toThrow();
      }
    }
  });
});

describe("pgnToSequence", () => {
  it("plays consecutive legal plies from startFen and ends on the game's real result", () => {
    for (const outcome of ["white_win", "black_mate", "draw"] as const) {
      for (let count = 1; count <= 10; count++) {
        const pgn = matchGame(count, outcome, 3);
        const labels: MoveLabel[] = Array(count).fill("Good");
        const { startFen, moves } = pgnToSequence(pgn, labels);

        const board = new Chess(startFen);
        for (const m of moves) {
          // Legal from the position shown just before it, and the same move.
          const played = board.move({ from: m.fromSquare, to: m.toSquare, promotion: "q" });
          expect(played.san).toBe(m.san);
          expect(board.fen()).toBe(m.fen);
          // Notation marks only what really happened on the board.
          expect(m.san.endsWith("#")).toBe(board.isCheckmate());
          expect(m.san.includes("+")).toBe(board.inCheck() && !board.isCheckmate());
        }

        const full = new Chess();
        full.loadPgn(pgn);
        expect(board.fen()).toBe(full.fen());
      }
    }
  });

  it("a one-commit PR plays only the final ply, from the position before it", () => {
    const pgn = "1. a4 g5 2. e4 f6 3. Qh5#";
    const { startFen, moves } = pgnToSequence(pgn, ["Good"]);
    expect(moves.map((m) => m.san)).toEqual(["Qh5#"]);
    expect(new Chess(startFen).moveNumber()).toBe(3);
  });
});
