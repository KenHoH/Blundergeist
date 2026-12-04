export type MoveLabel =
  | "Brilliant"
  | "Best"
  | "Good"
  | "Inaccuracy"
  | "Mistake"
  | "Blunder";

export interface ReviewMove {
  index: number;
  commitSha: string;
  commitMessage: string;
  /**
   * Who wrote the commit: "@login" when it's linked to a GitHub account,
   * otherwise the git author name; null when neither is known.
   */
  author?: string | null;
  // Truth Layer
  label: MoveLabel;
  evalScore: number;      // Clamped -10.0 to +10.0
  reason: string;         // Concise explanation citing diff/CI
  bestMove?: string;      // Suggested fix (required for Inaccuracy/Mistake/Blunder)
  codeSnippet?: string;   // Relevant diff hunk for Shiki rendering
  // Diff transparency — forwarded from NormalizedMove so the UI can warn
  filesOmitted: number;   // files dropped by denylist/budget (0 = nothing dropped)
  linesTruncated: number; // chars cut to meet the 6000-char cap (0 = no truncation)
  // Show Layer
  fen: string;            // Board FEN after this move
  san: string;            // Standard Algebraic Notation, legal from the previous board
  fromSquare: string;     // e.g., "d1"
  toSquare: string;       // e.g., "h5"
  soundType: "move" | "capture" | "check" | "blunder" | "mate";
}

export interface GameReviewPayload {
  prTitle: string;
  repo: string;           // "owner/repo"
  prNumber: number;
  headSha: string;
  /** Board before the first commit. Omitted = the standard starting position. */
  startFen?: string;
  /** CI on the latest commit, and the PR's state; let the verdict say exactly why. */
  ciSignal?: "passing" | "failing" | "unresolved";
  prState?: "open" | "closed" | "merged";
  outcome: "white_win" | "black_mate" | "recovery_win" | "draw";
  accuracyScore: number;  // 0-100
  moves: ReviewMove[];
}

/**
 * Why /api/review refused a PR it could otherwise read (HTTP 422):
 *   NO_GRADABLE_COMMITS – every commit is a merge commit or empty
 *   PR_TOO_SMALL        – fewer than `minMoves` board moves even after
 *                         splitting 1–2 commits by file/hunk, so no game fits
 */
export type ReviewErrorCode = "NO_GRADABLE_COMMITS" | "PR_TOO_SMALL";

export interface ReviewErrorBody {
  code: ReviewErrorCode;
  /** Human-readable explanation, safe to show as-is. */
  error: string;
  /** Commits counted for the review (merge and empty commits excluded). */
  totalCommits: number;
  /** All commits on the PR before filtering. */
  rawCommitCount: number;
  /** Board moves after grouping/splitting. */
  moveCount: number;
  /** Fewest board moves the game library supports. */
  minMoves: number;
}
