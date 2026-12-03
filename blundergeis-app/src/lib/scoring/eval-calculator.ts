import type { MoveLabel } from "@/types/review";
import type { LLMJudgeResult } from "./llm-judge";

// ---------------------------------------------------------------------------
// Eval Calculator
// Consumes per-commit LLM judge results and produces:
//   1. Per-move eval scores  (evalScore, clamped -10..+10)
//   2. A single accuracy score   (0–100) summarising the whole PR
// ---------------------------------------------------------------------------

/**
 * The eval data for one commit move.
 */
export interface MoveEval {
  /** Commit index (0-based, matches ReviewMove.index) */
  index: number;
  commitSha: string;
  label: MoveLabel;
  /** Raw score from the LLM judge, clamped to [-10, +10] */
  evalScore: number;
}

/**
 * Full output of the calculator for one PR.
 *
 * moves    – per-commit eval bar values in commit order.
 * accuracy – 0–100 summary score (100 = every commit was Brilliant/Best,
 *            0 = every commit was a Blunder).
 */
export interface EvalResult {
  moves: MoveEval[];
  accuracyScore: number;
}

// ---------------------------------------------------------------------------
// Label → accuracy contribution
// Maps each label to a 0–100 point value used to compute the accuracy score.
// "Good" means nothing was flagged, so it must land in the high band: the
// heuristics alone never grade above Good (their score tops out at +2), and
// at 70 points every small clean PR read as average. Each step below Good
// costs more, so one bad commit pulls a PR out of the high band.
// ---------------------------------------------------------------------------

const LABEL_ACCURACY: Record<MoveLabel, number> = {
  Brilliant: 100,
  Best:       95,
  Good:       90,
  Inaccuracy: 60,
  Mistake:    30,
  Blunder:     0,
};

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Converts an ordered array of LLM judge results (one per commit) into
 * per-move eval bar values and an overall accuracy score.
 *
 * @param results - Judge results in commit order. Must be non-empty.
 * @returns EvalResult with one MoveEval per commit plus the accuracy score.
 */
export function calculateEval(
  results: Array<LLMJudgeResult & { commitSha: string; index: number }>
): EvalResult {
  if (results.length === 0) {
    return { moves: [], accuracyScore: 0 };
  }

  const moves: MoveEval[] = results.map((r) => ({
    index:     r.index,
    commitSha: r.commitSha,
    label:     r.label,
    evalScore: r.evalScore,
  }));

  const accuracyScore = computeAccuracy(results.map((r) => r.label));

  return { moves, accuracyScore };
}

// ---------------------------------------------------------------------------
// Accuracy score
//
// Simple mean of per-label accuracy points. Rounds to the nearest integer.
// A PR where every commit is Brilliant scores 100; all Blunders scores 0.
// ---------------------------------------------------------------------------

function computeAccuracy(labels: MoveLabel[]): number {
  if (labels.length === 0) return 0;
  const total = labels.reduce((sum, l) => sum + LABEL_ACCURACY[l], 0);
  return Math.round(total / labels.length);
}
