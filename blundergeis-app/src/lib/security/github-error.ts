// ---------------------------------------------------------------------------
// Turn an internal error into a safe message for the browser.
// The real error stays in the server log. The browser gets a short, fixed
// message. The review page looks for "rate limit" and "Not Found" in the
// message, so those words stay in the safe messages.
// ---------------------------------------------------------------------------

export interface SafeError {
  status: number;
  error: string;
}

export function toSafeError(err: unknown, fallback: string): SafeError {
  const status = (err as { status?: number })?.status;
  const message = err instanceof Error ? err.message : String(err);

  if (status === 429 || (status === 403 && /rate limit/i.test(message))) {
    return { status: 429, error: "GitHub API rate limit reached. Please try again later." };
  }
  if (status === 404) {
    return { status: 404, error: "Not Found: this pull request does not exist or is not public." };
  }
  return { status: 500, error: fallback };
}
