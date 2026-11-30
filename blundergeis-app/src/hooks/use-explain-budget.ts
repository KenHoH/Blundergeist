"use client";

import { useState, useEffect, useCallback } from "react";
import type { LLMJudgeResult } from "@/lib/scoring/llm-judge";

export const MAX_EXPLANATIONS = 3;

export type ExplainStatus =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "done"; result: LLMJudgeResult }
  | { state: "error"; message: string }
  | { state: "rate_limited" };

export interface ExplainBudgetState {
  /** Number of slots used (from server). */
  used: number;
  /** Whether the budget is exhausted. */
  exhausted: boolean;
  /** Per-commit explanation status keyed by commitSha. */
  statuses: Record<string, ExplainStatus>;
  /** Fetch the current used count from the server. */
  fetchBudget: () => Promise<void>;
  /** Request an LLM explanation for a single commit. */
  requestExplanation: (commitSha: string) => Promise<void>;
}

interface UseExplainBudgetOptions {
  owner: string;
  repo: string;
  prNumber: number;
  headSha: string;
}

export function useExplainBudget({
  owner,
  repo,
  prNumber,
  headSha,
}: UseExplainBudgetOptions): ExplainBudgetState {
  const [used, setUsed]       = useState(0);
  const [statuses, setStatuses] = useState<Record<string, ExplainStatus>>({});

  // ── Load current budget from server on mount ────────────────────────────
  const fetchBudget = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        owner,
        repo,
        prNumber: String(prNumber),
        headSha,
      });
      const res  = await fetch(`/api/explain?${params.toString()}`);
      const data = await res.json();
      if (typeof data.used === "number") setUsed(data.used);
    } catch {
      // Non-critical — budget display just shows stale value
    }
  }, [owner, repo, prNumber, headSha]);

  useEffect(() => {
    fetchBudget();
  }, [fetchBudget]);

  // ── Request an explanation ───────────────────────────────────────────────
  const requestExplanation = useCallback(
    async (commitSha: string) => {
      // If we already have a result for this commit, nothing to do.
      const existing = statuses[commitSha];
      if (existing?.state === "done" || existing?.state === "loading") return;

      // If budget is exhausted (locally known), block immediately.
      if (used >= MAX_EXPLANATIONS) {
        setStatuses((prev) => ({
          ...prev,
          [commitSha]: { state: "error", message: "3/3 explanations used" },
        }));
        return;
      }

      // Mark as loading.
      setStatuses((prev) => ({ ...prev, [commitSha]: { state: "loading" } }));

      try {
        const res = await fetch("/api/explain", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ owner, repo, prNumber, headSha, commitSha }),
        });

        const data = await res.json();

        if (res.status === 429) {
          // Rate limit — do NOT count the slot.
          setStatuses((prev) => ({
            ...prev,
            [commitSha]: { state: "rate_limited" },
          }));
          return;
        }

        if (res.status === 403) {
          // Budget exhausted server-side.
          setUsed(MAX_EXPLANATIONS);
          setStatuses((prev) => ({
            ...prev,
            [commitSha]: { state: "error", message: "3/3 explanations used" },
          }));
          return;
        }

        if (!res.ok) {
          setStatuses((prev) => ({
            ...prev,
            [commitSha]: {
              state: "error",
              message: data.error ?? `Server error ${res.status}`,
            },
          }));
          return;
        }

        // Success — update status and sync used count from server response.
        setStatuses((prev) => ({
          ...prev,
          [commitSha]: { state: "done", result: data.explanation },
        }));

        if (!data.fromCache && typeof data.used === "number") {
          setUsed(data.used);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        setStatuses((prev) => ({
          ...prev,
          [commitSha]: { state: "error", message },
        }));
      }
    },
    [owner, repo, prNumber, headSha, used, statuses]
  );

  return {
    used,
    exhausted: used >= MAX_EXPLANATIONS,
    statuses,
    fetchBudget,
    requestExplanation,
  };
}
