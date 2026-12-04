import type { GameReviewPayload } from "@/types/review";
import gamesData from "./games.json";

// ---------------------------------------------------------------------------
// Game Matcher
// Picks a complete PGN game (verified to end in checkmate or draw) whose
// outcome matches the PR outcome and whose length is the closest fit for
// the PR's commit count.
//
// The library (games.json, built by `npm run games:generate`) is sized so
// each commit can be one White move with a Black reply. A game for N
// commits has N White moves and ends exactly on its last ply:
//   white_win  → White's Nth move is checkmate             (2N - 1 plies)
//   black_mate → Black's reply to White's Nth move mates    (2N plies)
//   draw       → Black's reply makes threefold repetition   (2N plies)
//
// pgnToSequence maps each commit onto one of the game's last N White
// moves, so the final commit (white_win) or its reply (black_mate, draw)
// always lands on the game's real end.
// ---------------------------------------------------------------------------

type Outcome = GameReviewPayload["outcome"];

export interface GameEntry {
  id: string;
  moveCount: number; // commits (White moves) this game is for (3–10)
  plies: number; // total half-moves in this complete game (>= 2 * moveCount - 1)
  outcome: string;
  description: string;
  pgn: string;
}

// PR commit counts are capped to this range after grouping
export const MIN_PLIES = 3;
const MAX_PLIES = 10;

/**
 * Maps a GameReviewPayload outcome to the game library outcome string.
 * "recovery_win" maps to "white_win" since it ends in White winning.
 */
function normalizeOutcome(outcome: Outcome): string {
  if (outcome === "recovery_win") return "white_win";
  return outcome;
}

// ---------------------------------------------------------------------------
// Availability check
// ---------------------------------------------------------------------------

/**
 * Strictly validates that the game library contains a complete game
 * matching the PR outcome with at least `commitCount` plies.
 *
 * Unlike matchGame(), this performs NO relaxation passes: the game must
 * genuinely end in the requested outcome (white win / black mate / draw)
 * and be long enough to map every PR move (the final commit always lands
 * on the game's terminal ply).
 *
 * Use this BEFORE running the scoring pipeline so an unrepresentable PR
 * fails fast instead of producing a mismatched board.
 *
 * Too few moves is NOT clamped up: the library has no game for fewer than
 * MIN_PLIES moves, so a PR that still has 1–2 board moves after splitting
 * by file/hunk is unrepresentable and must be rejected by the caller.
 * More than MAX_PLIES is capped (grouping never produces more than 10).
 *
 * @param commitCount - Number of PR board moves after grouping
 * @param outcome     - PR outcome from the Truth Layer
 * @returns true if a suitable game exists in the library
 */
export function hasGameFor(commitCount: number, outcome: Outcome): boolean {
  if (commitCount < MIN_PLIES) return false;
  const games = gamesData.games as GameEntry[];
  const targetOutcome = normalizeOutcome(outcome);
  const clampedCount = Math.min(MAX_PLIES, commitCount);

  // Exact bucket: the library is keyed by moveCount (3–10) × outcome,
  // with 3 genuine terminal games per bucket. A bucket game always has
  // moveCount White moves, so every commit maps to a real White move.
  return games.some(
    (g) => g.outcome === targetOutcome && g.moveCount === clampedCount
  );
}

/**
 * Returns the highest White-move count available in the library for a given
 * outcome (null if no games exist for that outcome).
 */
export function maxMovesForOutcome(outcome: Outcome): number | null {
  const games = gamesData.games as GameEntry[];
  const targetOutcome = normalizeOutcome(outcome);
  const counts = games
    .filter((g) => g.outcome === targetOutcome)
    .map((g) => g.moveCount);
  return counts.length > 0 ? Math.max(...counts) : null;
}

// ---------------------------------------------------------------------------
// Game selection
// ---------------------------------------------------------------------------

/**
 * Picks a complete PGN game from the library that matches the PR outcome and
 * has enough White moves for the commit count, preferring the closest fit.
 *
 * Selection passes (compare `moveCount` — White moves — never plies):
 *   1. Exact bucket: outcome matches and moveCount === n.
 *   2. Same outcome, moveCount >= n, smallest moveCount - n.
 *   3. Any outcome, same rule (outcome banner is still shown by the UI).
 *   4. Largest moveCount.
 * The final pool is picked from deterministically via prNumber % pool.length,
 * so the same PR always gets the same game, but different PRs vary.
 *
 * @param library     - Game library (games.json entries).
 * @param commitCount - Number of PR commits (White moves, capped 3–10 by grouping)
 * @param outcome     - PR outcome from the Truth Layer
 * @param prNumber    - Stable seed for pool selection
 * @returns The matched library entry (moveCount >= commitCount after clamping)
 */
export function pickGame(
  library: GameEntry[],
  commitCount: number,
  outcome: Outcome,
  prNumber: number
): GameEntry {
  const games = library;
  const targetOutcome = normalizeOutcome(outcome);
  const clampedCount = Math.max(MIN_PLIES, Math.min(MAX_PLIES, commitCount));

  // Pass 1: exact moveCount bucket for the outcome (3 games per bucket).
  const exact = games.filter(
    (g) => g.outcome === targetOutcome && g.moveCount === clampedCount
  );
  if (exact.length > 0) return exact[prNumber % exact.length];

  // Pass 2: matching outcome, any game with enough White moves,
  // smallest surplus over the required count.
  const enough = games.filter(
    (g) => g.outcome === targetOutcome && g.moveCount >= clampedCount
  );
  if (enough.length > 0) {
    const minSurplus = Math.min(...enough.map((g) => g.moveCount - clampedCount));
    const closest = enough.filter((g) => g.moveCount - clampedCount === minSurplus);
    return closest[prNumber % closest.length];
  }

  // Pass 3: relax outcome — any game with enough White moves
  const any = games.filter((g) => g.moveCount >= clampedCount);
  if (any.length > 0) {
    const minSurplus = Math.min(...any.map((g) => g.moveCount - clampedCount));
    const closest = any.filter((g) => g.moveCount - clampedCount === minSurplus);
    return closest[prNumber % closest.length];
  }

  // Pass 4: last resort — the game with the most White moves, regardless of outcome
  const maxMoves = Math.max(...games.map((g) => g.moveCount));
  const longest = games.filter((g) => g.moveCount === maxMoves);
  if (longest.length > 0) return longest[prNumber % longest.length];

  throw new Error(
    `[match-game] No games found in library for commitCount=${clampedCount}, ` +
    `outcome=${targetOutcome}`
  );
}

/**
 * Picks a game from the built-in library for this PR (see {@link pickGame}).
 */
export function matchGame(
  commitCount: number,
  outcome: Outcome,
  prNumber: number
): string {
  return pickGame(gamesData.games as GameEntry[], commitCount, outcome, prNumber).pgn;
}
