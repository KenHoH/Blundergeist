import { describe, it, expect } from "vitest";
import { Chess } from "chess.js";
import data from "./sample-review.json";

describe("sample review mock (demo data)", () => {
  it("every mock commit is a White move, replayable from startFen, ending in White's mate", () => {
    const board = new Chess(data.startFen as string);
    for (const m of data.moves) {
      expect(board.move({ from: m.fromSquare, to: m.toSquare }).color).toBe("w");
      expect(board.fen()).toBe(m.fen);
      if (m.reply) {
        expect(board.move({ from: m.reply.fromSquare, to: m.reply.toSquare }).color).toBe("b");
        expect(board.fen()).toBe(m.reply.fen);
      }
    }
    expect(board.isCheckmate()).toBe(true);
    expect(board.turn()).toBe("b");
  });

  it("keeps the 8 demo commits and the recovery outcome", () => {
    expect(data.moves).toHaveLength(8);
    expect(data.outcome).toBe("recovery_win");
  });
});
