import { describe, it, expect } from "vitest";
import { Chess } from "chess.js";
import { matchGame } from "./match-game";
import { pgnToSequence } from "./pgn-to-moves";
import type { MoveLabel } from "@/types/review";

const goods = (n: number): MoveLabel[] => Array(n).fill("Good");

/** Side to move in a FEN: "w" or "b". */
const turn = (fen: string) => fen.split(" ")[1];

describe("pgnToSequence: one White move per commit", () => {
  it("maps every commit to a White move, for every outcome and commit count", () => {
    for (const outcome of ["white_win", "black_mate", "draw"] as const) {
      for (let n = 3; n <= 10; n++) {
        const { moves } = pgnToSequence(matchGame(n, outcome, 5), goods(n));
        expect(moves).toHaveLength(n);
        // After a White move it's Black's turn.
        moves.forEach((m) => expect(turn(m.fen), `${outcome} ${n}`).toBe("b"));
      }
    }
  });

  it("plays the last N White moves, each followed by Black's reply", () => {
    const pgn = "1. e4 f6 2. d3 g5 3. Qh5#";
    const { startFen, moves } = pgnToSequence(pgn, goods(2));

    const before = new Chess();
    before.move("e4");
    before.move("f6");
    expect(startFen).toBe(before.fen());

    expect(moves.map((m) => m.san)).toEqual(["d3", "Qh5#"]);
    expect(moves[0].reply?.san).toBe("g5");
    expect(moves[1].reply).toBeUndefined();
  });

  it("replays legally from startFen through every White move and reply, to the game's real end", () => {
    for (const outcome of ["white_win", "black_mate", "draw"] as const) {
      for (let n = 1; n <= 10; n++) {
        const pgn = matchGame(n, outcome, 3);
        const { startFen, moves } = pgnToSequence(pgn, goods(n));

        const board = new Chess(startFen);
        for (const m of moves) {
          const white = board.move({ from: m.fromSquare, to: m.toSquare, promotion: "q" });
          expect(white.color).toBe("w");
          expect(white.san).toBe(m.san);
          expect(board.fen()).toBe(m.fen);
          if (m.reply) {
            const black = board.move({ from: m.reply.fromSquare, to: m.reply.toSquare, promotion: "q" });
            expect(black.color).toBe("b");
            expect(black.san).toBe(m.reply.san);
            expect(board.fen()).toBe(m.reply.fen);
          }
        }

        const full = new Chess();
        full.loadPgn(pgn);
        expect(board.fen(), `${outcome} ${n}`).toBe(full.fen());
      }
    }
  });

  it("white_win: the last commit is White's checkmate and has no reply", () => {
    const { moves } = pgnToSequence(matchGame(6, "white_win", 1), goods(6));
    const last = moves[moves.length - 1];
    expect(last.san.endsWith("#")).toBe(true);
    expect(last.soundType).toBe("mate");
    expect(last.reply).toBeUndefined();
  });

  it("black_mate: Black's reply to the last commit is checkmate", () => {
    const { moves } = pgnToSequence(matchGame(6, "black_mate", 1), goods(6));
    const last = moves[moves.length - 1];
    expect(last.reply?.san.endsWith("#")).toBe(true);
    expect(last.reply?.soundType).toBe("mate");
  });

  it("draw: Black's reply to the last commit makes threefold repetition", () => {
    const pgn = matchGame(6, "draw", 1);
    const { moves } = pgnToSequence(pgn, goods(6));
    const last = moves[moves.length - 1];
    expect(last.reply).toBeDefined();
    const full = new Chess();
    full.loadPgn(pgn);
    expect(full.isThreefoldRepetition()).toBe(true);
    expect(last.reply?.fen).toBe(full.fen());
  });

  it("a Blunder label changes the commit's sound, never the reply's", () => {
    const labels: MoveLabel[] = ["Blunder", "Good", "Good"];
    const { moves } = pgnToSequence(matchGame(3, "black_mate", 0), labels);
    expect(moves[0].soundType).toBe("blunder");
    expect(moves[0].reply?.soundType).not.toBe("blunder");
  });

  it("throws when the game has fewer White moves than commits", () => {
    // 3 White moves, 4 commits.
    expect(() => pgnToSequence("1. e4 f6 2. d3 g5 3. Qh5#", goods(4))).toThrow(/White moves/);
  });
});
