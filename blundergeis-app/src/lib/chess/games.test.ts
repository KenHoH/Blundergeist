import { describe, it, expect } from "vitest";
import { createRequire } from "module";
import { Chess } from "chess.js";

const require = createRequire(import.meta.url);
const gamesData = require("./games.json");

interface LibraryGame {
  id: string;
  moveCount: number;
  plies: number;
  outcome: string;
  description: string;
  pgn: string;
}

describe("games.json integrity", () => {
  const games: LibraryGame[] = gamesData.games;

  it("has exactly 72 games", () => {
    expect(games).toHaveLength(72);
  });

  it("every game has required fields", () => {
    games.forEach((g) => {
      expect(g.id).toBeTruthy();
      expect(g.outcome).toBeTruthy();
      expect(g.pgn).toBeTruthy();
      expect(g.description).toBeTruthy();
      expect(typeof g.moveCount).toBe("number");
    });
  });

  it("every outcome is valid", () => {
    const validOutcomes = ["white_win", "black_mate", "draw"];
    games.forEach((g) => {
      expect(validOutcomes).toContain(g.outcome);
    });
  });

  it("every PGN parses in chess.js", () => {
    games.forEach((g) => {
      const chess = new Chess();
      expect(() => chess.loadPgn(g.pgn)).not.toThrow();
    });
  });

  it("every game ends in a genuine terminal position matching its outcome", () => {
    games.forEach((g) => {
      const chess = new Chess();
      chess.loadPgn(g.pgn);
      if (g.outcome === "white_win") {
        expect(chess.isCheckmate()).toBe(true);
        expect(chess.turn()).toBe("b"); // black is checkmated
      } else if (g.outcome === "black_mate") {
        expect(chess.isCheckmate()).toBe(true);
        expect(chess.turn()).toBe("w"); // white is checkmated
      } else {
        expect(
          chess.isThreefoldRepetition() ||
            chess.isStalemate() ||
            chess.isInsufficientMaterial()
        ).toBe(true);
      }
    });
  });

  it("every game has plies equal to its actual length and at least moveCount", () => {
    games.forEach((g) => {
      const chess = new Chess();
      chess.loadPgn(g.pgn);
      expect(chess.history().length).toBe(g.plies);
      expect(g.plies).toBeGreaterThanOrEqual(g.moveCount);
      expect(g.moveCount).toBeGreaterThanOrEqual(3);
      expect(g.moveCount).toBeLessThanOrEqual(10);
    });
  });

  it("has exactly 3 games per moveCount+outcome bucket", () => {
    const buckets: Record<string, number> = {};
    games.forEach((g) => {
      const key = `${g.moveCount}-${g.outcome}`;
      buckets[key] = (buckets[key] ?? 0) + 1;
    });
    Object.entries(buckets).forEach(([, count]) => {
      expect(count).toBe(3);
    });
  });

  it("covers moveCount range 3-10", () => {
    const counts = [...new Set(games.map((g) => g.moveCount))].sort((a, b) => a - b);
    expect(counts).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("covers all 3 outcomes per moveCount", () => {
    const moveCounts = [3, 4, 5, 6, 7, 8, 9, 10];
    const outcomes = ["white_win", "black_mate", "draw"];
    moveCounts.forEach((mc) => {
      outcomes.forEach((outcome) => {
        const count = games.filter(
          (g) => g.moveCount === mc && g.outcome === outcome,
        ).length;
        expect(count).toBe(3);
      });
    });
  });
});
