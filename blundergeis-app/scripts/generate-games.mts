/**
 * Builds src/lib/chess/games.json and docs/chess-games.md.
 *
 *   npm run games:generate
 *
 * Each commit is one White move and Black only replies, so a game for an
 * N-commit PR has N White moves:
 *   white_win  → White's Nth move is checkmate            (2N - 1 plies)
 *   black_mate → Black's reply to White's Nth move mates   (2N plies)
 *   draw       → Black's reply to White's Nth move makes threefold
 *                repetition (2N plies; 3 commits need one setup pair first)
 *
 * Every game is a known mating or repetition pattern with quiet waiting
 * moves in front. The waiting moves never check, capture, block the mate or
 * defend against it. Every game is replayed with chess.js in strict mode
 * before anything is written; any illegal move, wrongly written move, early
 * end or wrong ending stops the script. games.test.ts checks the same rules
 * again on the written file.
 *
 * The output is deterministic: running it again gives the same files.
 */
import { Chess } from "chess.js";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

type Outcome = "white_win" | "black_mate" | "draw";

interface Recipe {
  /** Short name of the pattern, used in the description. */
  pattern: string;
  /** White's moves in order (exactly N, plus setup moves for the 3-move draw). */
  white: string[];
  /** Black's moves in order. */
  black: string[];
}

interface Game {
  id: string;
  moveCount: number;
  plies: number;
  outcome: Outcome;
  description: string;
  pgn: string;
}

const MOVE_COUNTS = [3, 4, 5, 6, 7, 8, 9, 10];

/** The first `count` waiting moves. */
function take(waits: string[], count: number): string[] {
  if (count < 0 || count > waits.length) {
    throw new Error(`need ${count} waiting moves, have ${waits.length}`);
  }
  return waits.slice(0, count);
}

// ---------------------------------------------------------------------------
// White wins
// ---------------------------------------------------------------------------

/**
 * Reverse Fool's mate: White opens the e-pawn, Black pushes the f- and
 * g-pawns, and Qh5 mates along h5-e8.
 * White's waits never touch the f/g pawns, the e2-h5 diagonal or bishops.
 * Black's waits never touch the d/e pawns, f8, the g8 knight or h5.
 */
function reverseFoolsMate(
  n: number,
  ePawn: "e3" | "e4",
  blackPawns: [string, string],
  whiteWaits: string[],
  blackWaits: string[],
): Recipe {
  return {
    pattern: "reverse Fool's mate",
    white: [ePawn, ...take(whiteWaits, n - 2), "Qh5#"],
    black: [...take(blackWaits, n - 3), ...blackPawns],
  };
}

/**
 * Scholar's mate: e4, Bc4, Qh5 and Qxf7#. Needs at least 4 White moves.
 * White's waits never block f1-c4 (no d3) or d1-h5.
 * Black's waits never defend f7 or block c4-f7 / h5-f7.
 */
function scholarsMate(n: number, whiteWaits: string[], blackWaits: string[]): Recipe {
  return {
    pattern: "Scholar's mate",
    white: ["e4", ...take(whiteWaits, n - 4), "Bc4", "Qh5", "Qxf7#"],
    black: take(blackWaits, n - 1),
  };
}

function whiteWin(n: number, variant: number): Recipe {
  if (variant === 0) {
    return reverseFoolsMate(n, "e4", ["f6", "g5"],
      ["d3", "c3", "b3", "a3", "h3", "a4", "b4", "c4"],
      ["c6", "b6", "a6", "h6", "c5", "b5", "a5", "Bb7"]);
  }
  if (variant === 1) {
    return reverseFoolsMate(n, "e3", ["g5", "f5"],
      ["Nc3", "a3", "b3", "h4", "Ra2", "Nb1", "c3", "d3"],
      ["Nc6", "a6", "Nb8", "b6", "Bb7", "Ra7", "h6", "c6"]);
  }
  if (n < 4) {
    return reverseFoolsMate(n, "e4", ["f5", "g5"],
      ["h4"],
      []);
  }
  return scholarsMate(n,
    ["a3", "Nc3", "h3", "b3", "h4", "a4"],
    ["a6", "b6", "c6", "Bb7", "Ra7", "h6", "a5", "c5", "Ra8"]);
}

// ---------------------------------------------------------------------------
// Black mates
// ---------------------------------------------------------------------------

/**
 * Fool's mate: White pushes the f- and g-pawns, Black opens the e-pawn and
 * Qh4 mates along h4-e1.
 * White's waits never touch the d/e/h pawns, f1, the g1 knight or the queen.
 * Black's waits never block d8-h4 (no Be7, Nf6, f6, g5) or touch the queen.
 */
function foolsMate(
  n: number,
  whitePawns: [string, string],
  ePawn: "e5" | "e6",
  ePawnAt: number,
  whiteWaits: string[],
  blackWaits: string[],
): Recipe {
  const waits = take(blackWaits, n - 2);
  const at = Math.min(ePawnAt, waits.length);
  return {
    pattern: "Fool's mate",
    white: [...take(whiteWaits, n - 2), ...whitePawns],
    black: [...waits.slice(0, at), ePawn, ...waits.slice(at), "Qh4#"],
  };
}

function blackMate(n: number, variant: number): Recipe {
  if (variant === 0) {
    return foolsMate(n, ["f3", "g4"], "e5", 0,
      ["c3", "b3", "a3", "Ra2", "c4", "b4", "a4", "Bb2"],
      ["a6", "b6", "c6", "h6", "a5", "b5", "c5", "Bb7"]);
  }
  if (variant === 1) {
    return foolsMate(n, ["f4", "g4"], "e6", 0,
      ["Nc3", "a3", "b3", "Nb1", "Ra2", "c3", "Bb2", "Ra1"],
      ["Nc6", "h6", "a6", "Nb8", "b6", "Bb7", "Ra7", "h5"]);
  }
  return foolsMate(n, ["g4", "f3"], "e6", 3,
    ["a4", "b3", "Na3", "c4", "Nc2", "Rb1", "Bb2", "Ra1"],
    ["c6", "a6", "b5", "Bb7", "h6", "a5", "c5", "Nc6"]);
}

// ---------------------------------------------------------------------------
// Draws
// ---------------------------------------------------------------------------

/** A knight that goes out and back: [home square move, out move]. */
interface Shuffle {
  out: string;
  home: string;
  /** Pawn push that would land on the knight's square (left out of the waits). */
  blocks: string;
}

const WHITE_KNIGHTS: Shuffle[] = [
  { out: "Nf3", home: "Ng1", blocks: "f3" },
  { out: "Nc3", home: "Nb1", blocks: "c3" },
  { out: "Nh3", home: "Ng1", blocks: "h3" },
  { out: "Na3", home: "Nb1", blocks: "a3" },
];
const BLACK_KNIGHTS: Shuffle[] = [
  { out: "Nf6", home: "Ng8", blocks: "f6" },
  { out: "Nc6", home: "Nb8", blocks: "c6" },
  { out: "Nh6", home: "Ng8", blocks: "h6" },
  { out: "Na6", home: "Nb8", blocks: "a6" },
];
// One-square pawn pushes only: no pawn ever touches another, there are no
// en passant squares, and no pawn move can give check.
const WHITE_PUSHES = ["e3", "d3", "c3", "b3", "g3", "a3", "h3", "f3"];
const BLACK_PUSHES = ["e6", "d6", "c6", "b6", "g6", "a6", "h6", "f6"];

/**
 * Threefold repetition: quiet pawn pushes, then both sides move a knight out
 * and back twice. The position before the shuffle comes back for the third
 * time on Black's last move. Pawn moves can't be undone, so no position
 * repeats before the shuffle.
 */
function draw(n: number, variant: number): Recipe {
  const w = WHITE_KNIGHTS[(n + variant) % WHITE_KNIGHTS.length];
  const b = BLACK_KNIGHTS[(n + 2 * variant) % BLACK_KNIGHTS.length];
  const waits = Math.max(n - 4, 0);
  const rotate = (list: string[], by: number) => [...list.slice(by), ...list.slice(0, by)];
  const whiteWaits = rotate(WHITE_PUSHES, variant).filter((m) => m !== w.blocks);
  const blackWaits = rotate(BLACK_PUSHES, variant).filter((m) => m !== b.blocks);
  return {
    pattern: n < 4 ? "knight shuffle (one setup move pair)" : "knight shuffle",
    white: [...take(whiteWaits, waits), w.out, w.home, w.out, w.home],
    black: [...take(blackWaits, waits), b.out, b.home, b.out, b.home],
  };
}

// ---------------------------------------------------------------------------
// Build + strict check
// ---------------------------------------------------------------------------

/** Plays the recipe in strict mode and returns the PGN movetext. */
function play(id: string, r: Recipe): { pgn: string; board: Chess; plies: number } {
  if (r.black.length !== r.white.length && r.black.length !== r.white.length - 1) {
    throw new Error(`${id}: ${r.white.length} White moves but ${r.black.length} Black moves`);
  }
  const board = new Chess();
  const parts: string[] = [];
  const order = r.white.flatMap((w, i) => (i < r.black.length ? [w, r.black[i]] : [w]));
  order.forEach((san, i) => {
    if (board.isGameOver()) throw new Error(`${id}: game already over before "${san}"`);
    let move;
    try {
      move = board.move(san, { strict: true });
    } catch {
      throw new Error(`${id}: illegal move "${san}" at ply ${i + 1}\n${board.ascii()}`);
    }
    if (move.san !== san) throw new Error(`${id}: "${san}" is really "${move.san}"`);
    const last = i === order.length - 1;
    if (!last && board.inCheck()) throw new Error(`${id}: "${san}" gives check before the end`);
    if (!last && move.isCapture()) throw new Error(`${id}: "${san}" captures before the end`);
    if (!last && board.isThreefoldRepetition()) throw new Error(`${id}: repetition before the end`);
    parts.push(i % 2 === 0 ? `${i / 2 + 1}. ${san}` : san);
  });
  return { pgn: parts.join(" "), board, plies: order.length };
}

function checkEnding(id: string, outcome: Outcome, board: Chess): void {
  const ok =
    outcome === "draw"
      ? board.isThreefoldRepetition() && !board.isCheckmate()
      : board.isCheckmate() && board.turn() === (outcome === "white_win" ? "b" : "w");
  if (!ok) throw new Error(`${id}: does not end in ${outcome}\n${board.ascii()}`);
}

function describe(outcome: Outcome, n: number, plies: number, pattern: string): string {
  if (outcome === "white_win") return `White checkmates on its move ${n} (${plies} plies), ${pattern}`;
  if (outcome === "black_mate") return `Black checkmates in reply to White's move ${n} (${plies} plies), ${pattern}`;
  return `Draw by threefold repetition on Black's reply to White's last move (${plies} plies), ${pattern}`;
}

const BUILDERS: Record<Outcome, (n: number, variant: number) => Recipe> = {
  white_win: whiteWin,
  black_mate: blackMate,
  draw,
};
const ID_PREFIX: Record<Outcome, string> = {
  white_win: "white-win",
  black_mate: "black-mate",
  draw: "draw",
};

const games: Game[] = [];
for (const n of MOVE_COUNTS) {
  for (const outcome of ["white_win", "black_mate", "draw"] as const) {
    for (let variant = 0; variant < 3; variant++) {
      const id = `${ID_PREFIX[outcome]}-${String(n).padStart(2, "0")}-${variant + 1}`;
      const recipe = BUILDERS[outcome](n, variant);
      const { pgn, board, plies } = play(id, recipe);
      checkEnding(id, outcome, board);
      games.push({ id, moveCount: n, plies, outcome, description: describe(outcome, n, plies, recipe.pattern), pgn });
    }
  }
}

const duplicate = games.find((g, i) => games.findIndex((o) => o.pgn === g.pgn) !== i);
if (duplicate) throw new Error(`${duplicate.id}: same PGN as another game`);

const root = resolve(import.meta.dirname, "..");
writeFileSync(resolve(root, "src/lib/chess/games.json"), JSON.stringify({ games }, null, 2) + "\n");

const preview = [
  "# Chess game library",
  "",
  "Generated by `npm run games:generate` (`scripts/generate-games.ts`). Do not edit by hand.",
  "",
  "Each commit is one White move. `moveCount` is the number of commits the game is for.",
  "",
  ...MOVE_COUNTS.flatMap((n) => [
    `## ${n} commits`,
    "",
    "| Id | Plies | Game |",
    "|---|---|---|",
    ...games.filter((g) => g.moveCount === n).map((g) => `| ${g.id} | ${g.plies} | \`${g.pgn}\` |`),
    "",
  ]),
].join("\n");
writeFileSync(resolve(root, "docs/chess-games.md"), preview);

console.log(`Wrote ${games.length} games to src/lib/chess/games.json and docs/chess-games.md`);
