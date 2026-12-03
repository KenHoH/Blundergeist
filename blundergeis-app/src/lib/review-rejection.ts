import type { ReviewErrorBody, ReviewErrorCode } from "@/types/review";

/**
 * /api/review answers 422 with a {@link ReviewErrorBody} when it can read a
 * PR but refuses to review it (too few commits/moves, or only merge commits).
 * That is a final answer about the PR, not a failure: the review page must
 * show it as-is and must NOT fall back to the sample game or offer a retry.
 */
export interface ReviewRejection {
  code: ReviewErrorCode;
  title: string;
  message: string;
}

const TITLES: Record<ReviewErrorCode, string> = {
  PR_TOO_SMALL: "This PR is too small to review",
  NO_GRADABLE_COMMITS: "No commits to review",
};

/** The rejection in an /api/review error response, or null for any other error. */
export function reviewRejection(status: number, body: unknown): ReviewRejection | null {
  if (status !== 422 || typeof body !== "object" || body === null) return null;
  const { code, error } = body as Partial<ReviewErrorBody>;
  if (code !== "PR_TOO_SMALL" && code !== "NO_GRADABLE_COMMITS") return null;
  return {
    code,
    title: TITLES[code],
    message: typeof error === "string" && error.trim() ? error : TITLES[code],
  };
}

/** Thrown inside the review page's fetch so the catch block can tell it apart. */
export class ReviewRejectedError extends Error {
  constructor(readonly rejection: ReviewRejection) {
    super(rejection.message);
    this.name = "ReviewRejectedError";
  }
}
