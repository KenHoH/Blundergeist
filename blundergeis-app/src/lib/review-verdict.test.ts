import { describe, expect, it } from "vitest";
import type { MoveLabel, ReviewMove } from "@/types/review";
import { reviewVerdict, scoreExplanation, scoreTone } from "./review-verdict";
import { moveNotation } from "./chess/notation";

const move = (label: MoveLabel): ReviewMove => ({
  index: 0,
  commitSha: "abc",
  commitMessage: "m",
  label,
  evalScore: 0,
  reason: "",
  filesOmitted: 0,
  linesTruncated: 0,
  fen: "",
  san: "e4",
  fromSquare: "e2",
  toSquare: "e4",
  soundType: "move",
});

describe("review verdict", () => {
  it("colours the score by band", () => {
    expect(scoreTone(90)).toBe("good");
    expect(scoreTone(85)).toBe("good");
    expect(scoreTone(70)).toBe("warn");
    expect(scoreTone(59)).toBe("bad");
  });

  it("explains the score from the grades", () => {
    expect(scoreExplanation([move("Good")])).toBe("1 Good move. No issues found.");
    expect(scoreExplanation([move("Good"), move("Good"), move("Inaccuracy"), move("Blunder")])).toBe(
      "2 Good moves, 1 Inaccuracy, 1 Blunder. 2 issues found."
    );
  });

  it("gives a code verdict, with the chess result alongside", () => {
    expect(reviewVerdict({ outcome: "white_win", moves: [move("Good")] })).toMatchObject({
      label: "Ready to merge",
      tone: "good",
      chess: "White wins by checkmate",
    });
    expect(reviewVerdict({ outcome: "white_win", moves: [move("Good"), move("Mistake")] }).label).toBe("Risky");
    expect(reviewVerdict({ outcome: "black_mate", moves: [move("Good")] }).label).toBe("Needs changes");
    expect(reviewVerdict({ outcome: "draw", moves: [move("Good")] }).label).toBe("Checks pending");
    // Merged without CI on the head commit: no claim that CI passed.
    const merged = reviewVerdict({ outcome: "white_win", moves: [move("Good")], ciSignal: "unresolved", prState: "merged" });
    expect(merged.label).toBe("Merged");
    expect(merged.detail).not.toMatch(/CI passes/);
  });
});

describe("moveNotation", () => {
  it("numbers White and Black moves from the position after them", () => {
    // After 3. Qh5# (Black to move, full move 3)
    expect(moveNotation("rnbqkbnr/ppppp2p/5p2/6pQ/P3P3/8/1PPP1PPP/RNB1KBNR b KQkq - 1 3", "Qh5#")).toBe("3. Qh5#");
    // After 2... f6 (White to move, full move 3)
    expect(moveNotation("rnbqkbnr/ppppp2p/5p2/6p1/P3P3/8/1PPP1PPP/RNBQKBNR w KQkq - 0 3", "f6")).toBe("2… f6");
  });
});
