import { describe, it, expect } from "vitest";
import { commitNotation, moveNotation } from "./notation";

// White's 5th move h4 (Black to move, fullmove 5), reply Bb7.
const afterH4 = "rn1qkbnr/1bpppppp/pp6/8/7P/PP2P3/2PP1PP1/RNBQKBNR b KQkq - 0 5";

describe("commitNotation", () => {
  it("shows the commit's White move and Black's reply as one pair", () => {
    expect(
      commitNotation({
        fen: afterH4,
        san: "h4",
        reply: { san: "Bb7", fen: "x", fromSquare: "c8", toSquare: "b7", soundType: "move" },
      })
    ).toBe("5. h4 Bb7");
  });

  it("shows only the White move when there is no reply", () => {
    const afterMate = "rnbqkbnr/ppppp2p/5p2/6pQ/4P3/3P4/PPP2PPP/RNB1KBNR b KQkq - 1 3";
    expect(commitNotation({ fen: afterMate, san: "Qh5#" })).toBe("3. Qh5#");
  });
});

describe("moveNotation", () => {
  it("numbers a White move by the fullmove in the FEN after it", () => {
    expect(moveNotation(afterH4, "h4")).toBe("5. h4");
  });
});
