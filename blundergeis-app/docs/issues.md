# Blundergeist — Known Issues

> Original audit: 2026-11-22 (static analysis and browser tests).
> Status update: 2026-12-02, on branch `wilson`. Each issue was compared with the current code.
> Test suite: 84 tests, all passing.

This file used to describe a Gemini setup. The app now uses Groq.
The full text of the old audit is in the Git history of this file.

## Status legend

- **Fixed**: the problem is not in the current code.
- **Open**: the problem is still in the current code.
- **Not verified**: nobody checked this issue against the current code yet.

## Status of the 14 issues

| # | Severity | File | Issue | Status | Note |
|---|----------|------|-------|--------|------|
| 1 | Critical | `llm-judge.ts` | Wrong Gemini model name, LLM never runs | Fixed | Gemini is gone. The judge uses Groq (`llm-judge.ts:7`). |
| 2 | Critical | `fetch-pr.ts` | CI not detectable on GitHub Actions repos | Not verified | |
| 3 | Critical | `route.ts` | Merged PRs always show "Draw" | Not verified | The code at `src/app/api/review/route.ts:70` returns `white_win` for merged PRs. Needs a test to confirm. |
| 4 | High | `.env` | `GITHUB_TOKEN` empty, 60 requests per hour | Fixed | The token is optional. The app logs a warning without it (`src/lib/github/client.ts`). See `.env.example`. |
| 5 | High | `review-client-view.tsx` | Any API error silently loads mock data | Open | `review-client-view.tsx:83-84` still falls back to sample data for other errors. Rate limit and not-found errors show their own message. This is a frontend file. |
| 6 | High | `llm-judge.ts` | Missing API key crashes the whole route | Fixed | The check now runs when the judge runs, not when the file loads (`llm-judge.ts:206-207`). The key is now `GROQ_API_KEY`. |
| 7 | Medium | `layout.tsx` | Wrong SEO description | Fixed | The description now matches the project. |
| 8 | Medium | `src/app/chessboard.tsx` | Unused file | Fixed | The file does not exist. |
| 9 | Medium | `use-chess-game.ts` | Stockfish worker file missing from `public/` | Fixed | `use-chess-game.ts` does not exist. |
| 10 | Medium | `eval-calculator.ts` | `whitePov` and `blackPov` never used | Not verified | |
| 11 | Medium | `pr-input-form.tsx` | Submit button stuck after back-navigation | Not verified | |
| 12 | Low | `src/app/favicon.ico` | Favicon returns 404 | Fixed | The file exists. |
| 13 | Low | `llm-judge.ts` | Quota error (429) not retried | Not verified | |
| 14 | Low | `fetch-pr.ts` | Triple null check | Not verified | |

## Other known problems (2026-12-02)

- Lint shows 2 errors. Both call `setState` directly inside `useEffect`:
  - `src/components/commit-diff-modal.tsx:252`
  - `src/hooks/use-explain-budget.ts:62`
- Lint shows 2 warnings for unused variables:
  - `src/components/move-list.tsx:115`
  - `test/redis.test.ts:9`
- The rate limit reads the client IP from `x-forwarded-for`. This header is reliable only behind a proxy, such as Vercel.
- Use a `GITHUB_TOKEN` that can read public repos only.

## How to keep this file current

- Change the status of an issue when you fix it or when you check it.
- Add a new row for each new issue.
- Change the date at the top.
