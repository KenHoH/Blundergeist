import { describe, it, expect } from "vitest";
import { Chess } from "chess.js";
import { PREVIEW_STEPS, PREVIEW_GAME_PGN, TOTAL_COMMITS } from "./hero-preview-steps";

describe("hero preview steps", () => {
  it("each sample step is that commit's White move, shown after Black's reply", () => {
    const history = (() => {
      const c = new Chess();
      c.loadPgn(PREVIEW_GAME_PGN);
      return c.history({ verbose: true });
    })();
    const whites = history.filter((m) => m.color === "w");
    expect(whites).toHaveLength(TOTAL_COMMITS);
    for (const step of PREVIEW_STEPS) {
      const white = whites[step.commitNumber - 1];
      expect([step.from, step.to]).toEqual([white.from, white.to]);
      const replyIdx = history.indexOf(white) + 1;
      expect(step.fen).toBe((history[replyIdx] ?? white).after);
    }
  });

  it("the last step is Black's mate answering the Blunder", () => {
    const board = new Chess();
    board.loadPgn(PREVIEW_GAME_PGN);
    expect(board.isCheckmate()).toBe(true);
    const last = PREVIEW_STEPS[PREVIEW_STEPS.length - 1];
    expect(last.label).toBe("Blunder");
    expect(last.fen).toBe(board.fen());
  });
});
