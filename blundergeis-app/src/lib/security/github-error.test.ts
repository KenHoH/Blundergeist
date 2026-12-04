import { describe, it, expect } from "vitest";
import { toSafeError } from "./github-error";

function httpError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

describe("toSafeError", () => {
  it("maps a GitHub rate limit to 429 with the words 'rate limit'", () => {
    const safe = toSafeError(httpError(403, "API rate limit exceeded for 1.2.3.4"), "x");
    expect(safe.status).toBe(429);
    expect(safe.error).toContain("rate limit");
    expect(safe.error).not.toContain("1.2.3.4");
  });

  it("maps 404 to a 'Not Found' message", () => {
    const safe = toSafeError(httpError(404, "Not Found - https://docs.github.com/..."), "x");
    expect(safe.status).toBe(404);
    expect(safe.error).toContain("Not Found");
    expect(safe.error).not.toContain("docs.github.com");
  });

  it("hides any other error behind the fallback message", () => {
    const safe = toSafeError(new Error("token ghp_secret leaked"), "Review failed.");
    expect(safe).toEqual({ status: 500, error: "Review failed." });
  });

  it("does not treat a plain 403 as a rate limit", () => {
    const safe = toSafeError(httpError(403, "Resource not accessible"), "fallback");
    expect(safe).toEqual({ status: 500, error: "fallback" });
  });
});
