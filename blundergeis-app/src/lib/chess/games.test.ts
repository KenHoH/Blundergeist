import { describe, it, expect } from "vitest";
import { createRequire } from "module";
import { Chess } from "chess.js";

// ---------------------------------------------------------------------------
// games.json rules
//
// Each commit is one White move; Black only replies. A game in bucket N
// (moveCount = N) gives the PR N White moves, and the game ends on:
//   white_win  → White's Nth move is checkmate           (2N - 1 plies)
//   black_mate → Black's reply to White's Nth move mates  (2N plies)
//   draw       → Black's reply to White's Nth move makes threefold
//                repetition (2N plies; a repetition needs at least 4 White
//                moves, so the 3-move draw has one setup move pair first)
//
// Every move is replayed with chess.js in strict mode, so an illegal move or
// a wrongly written move (e.g. "Qh5" for a capture "Qxh5") fails here.
// ---------------------------------------------------------------------------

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

const games: LibraryGame[] = gamesData.games;
const OUTCOMES = ["white_win", "black_mate", "draw"] as const;
const MOVE_COUNTS = [3, 4, 5, 6, 7, 8, 9, 10];

/** SAN tokens of a PGN movetext, without move numbers or a result. */
function sanTokens(pgn: string): string[] {
  return pgn
    .split(/\s+/)
    .filter((t) => t && !/^\d+\.+$/.test(t) && !["1-0", "0-1", "1/2-1/2", "*"].includes(t));
}

interface Replay {
  /** Error text for the first bad move, or null when every move is legal and written exactly. */
  error: string | null;
  /** After each ply: was the game already over / was it a capture / did it give check. */
  plies: { color: "w" | "b"; gameOver: boolean; threefold: boolean; capture: boolean; check: boolean }[];
  final: Chess;
}

function replayStrict(pgn: string): Replay {
  const board = new Chess();
  const plies: Replay["plies"] = [];
  for (const token of sanTokens(pgn)) {
    let move;
    try {
      move = board.move(token, { strict: true });
    } catch {
      return { error: `illegal or badly written move "${token}"`, plies, final: board };
    }
    if (move.san !== token) {
      return { error: `"${token}" is really "${move.san}"`, plies, final: board };
    }
    plies.push({
      color: move.color,
      gameOver: board.isGameOver(),
      threefold: board.isThreefoldRepetition(),
      capture: move.isCapture() || move.isEnPassant(),
      check: board.inCheck(),
    });
  }
  return { error: null, plies, final: board };
}

function expectedPlies(g: LibraryGame): number {
  if (g.outcome === "white_win") return 2 * g.moveCount - 1;
  if (g.outcome === "black_mate") return 2 * g.moveCount;
  return 2 * Math.max(g.moveCount, 4);
}

describe("games.json integrity", () => {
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
      expect(typeof g.plies).toBe("number");
    });
  });

  it("every outcome is valid", () => {
    games.forEach((g) => expect(OUTCOMES).toContain(g.outcome));
  });

  it("ids and PGNs are unique", () => {
    expect(new Set(games.map((g) => g.id)).size).toBe(games.length);
    expect(new Set(games.map((g) => g.pgn)).size).toBe(games.length);
  });

  it("every move is legal and written exactly as chess.js writes it (strict replay)", () => {
    games.forEach((g) => {
      expect(replayStrict(g.pgn).error, g.id).toBeNull();
    });
  });

  it("every PGN also loads with chess.js loadPgn", () => {
    games.forEach((g) => {
      expect(() => new Chess().loadPgn(g.pgn), g.id).not.toThrow();
    });
  });
});

describe("games.json endings", () => {
  it("every game ends in its outcome exactly on the last ply", () => {
    games.forEach((g) => {
      const { final, plies } = replayStrict(g.pgn);
      const last = plies[plies.length - 1];
      if (g.outcome === "white_win") {
        expect(final.isCheckmate(), g.id).toBe(true);
        expect(last.color, g.id).toBe("w");
      } else if (g.outcome === "black_mate") {
        expect(final.isCheckmate(), g.id).toBe(true);
        expect(last.color, g.id).toBe("b");
      } else {
        expect(final.isThreefoldRepetition(), g.id).toBe(true);
        expect(final.isCheckmate(), g.id).toBe(false);
        expect(last.color, g.id).toBe("b");
      }
    });
  });

  it("no game is over before its last ply (no early mate, stalemate or repetition)", () => {
    games.forEach((g) => {
      const { plies } = replayStrict(g.pgn);
      plies.slice(0, -1).forEach((p, i) => {
        expect(p.gameOver, `${g.id} ply ${i + 1}`).toBe(false);
        expect(p.threefold, `${g.id} ply ${i + 1}`).toBe(false);
      });
    });
  });

  it("no move gives check before the last ply", () => {
    games.forEach((g) => {
      const { plies } = replayStrict(g.pgn);
      plies.slice(0, -1).forEach((p, i) => {
        expect(p.check, `${g.id} ply ${i + 1}`).toBe(false);
      });
    });
  });

  it("no capture happens before the last ply", () => {
    games.forEach((g) => {
      const { plies } = replayStrict(g.pgn);
      plies.slice(0, -1).forEach((p, i) => {
        expect(p.capture, `${g.id} ply ${i + 1}`).toBe(false);
      });
    });
  });
});

describe("games.json lengths (one White move per commit)", () => {
  it("plies matches the real game length", () => {
    games.forEach((g) => {
      expect(replayStrict(g.pgn).plies.length, g.id).toBe(g.plies);
    });
  });

  it("has 2N-1 plies for white_win and 2N for black_mate and draw (8 for the 3-move draw)", () => {
    games.forEach((g) => {
      expect(g.plies, g.id).toBe(expectedPlies(g));
    });
  });

  it("the last N White moves each have a Black reply, except White's mating move", () => {
    games.forEach((g) => {
      const { plies } = replayStrict(g.pgn);
      const segment = g.outcome === "white_win" ? 2 * g.moveCount - 1 : 2 * g.moveCount;
      const tail = plies.slice(-segment);
      expect(tail[0].color, g.id).toBe("w");
      expect(tail.filter((p) => p.color === "w"), g.id).toHaveLength(g.moveCount);
    });
  });
});

describe("games.json coverage", () => {
  it("has exactly 3 games for every moveCount 3-10 and outcome", () => {
    MOVE_COUNTS.forEach((n) => {
      OUTCOMES.forEach((outcome) => {
        const count = games.filter((g) => g.moveCount === n && g.outcome === outcome).length;
        expect(count, `${n}-${outcome}`).toBe(3);
      });
    });
  });
});
