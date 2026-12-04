import { describe, it, expect } from "vitest";
import { Chess } from "chess.js";
import data from "./sample-review.json";

describe("sample review mock (demo data)", () => {
  it("every mock commit is a White move, replayable from startFen, ending in Black's mate", () => {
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
    expect(board.turn()).toBe("w");
  });

  it("tells one story: the final Blunder (merge without CI) is answered by Black's mate", () => {
    expect(data.moves).toHaveLength(8);
    expect(data.outcome).toBe("black_mate");
    expect(data.ciSignal).toBe("failing");
    const last = data.moves[data.moves.length - 1];
    expect(last.label).toBe("Blunder");
    expect(last.soundType).toBe("blunder");
    expect(last.reply?.san.endsWith("#")).toBe(true);
    expect(last.reply?.soundType).toBe("mate");
  });
});
