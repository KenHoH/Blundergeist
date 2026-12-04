import { describe, it, expect } from "vitest";
import { reviewRejection, ReviewRejectedError } from "./review-rejection";

describe("reviewRejection", () => {
  it("recognises PR_TOO_SMALL and keeps the API's message", () => {
    const r = reviewRejection(422, { code: "PR_TOO_SMALL", error: "PR #1 has 1 commit ..." });
    expect(r).toEqual({ code: "PR_TOO_SMALL", title: "This PR is too small to review", message: "PR #1 has 1 commit ..." });
  });

  it("recognises NO_GRADABLE_COMMITS", () => {
    expect(reviewRejection(422, { code: "NO_GRADABLE_COMMITS", error: "all merge" })?.title).toBe("No commits to review");
  });

  it("falls back to the title when the message is missing", () => {
    expect(reviewRejection(422, { code: "PR_TOO_SMALL" })?.message).toBe("This PR is too small to review");
  });

  it("ignores other statuses, other 422s and malformed bodies", () => {
    expect(reviewRejection(500, { code: "PR_TOO_SMALL", error: "x" })).toBeNull();
    expect(reviewRejection(422, { error: "No chess game in the library can represent this PR" })).toBeNull();
    expect(reviewRejection(422, null)).toBeNull();
    expect(reviewRejection(422, "PR_TOO_SMALL")).toBeNull();
  });

  it("ReviewRejectedError carries the rejection", () => {
    const rejection = reviewRejection(422, { code: "PR_TOO_SMALL", error: "too small" })!;
    const err = new ReviewRejectedError(rejection);
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toBe("too small");
    expect(err.rejection).toBe(rejection);
  });
});
