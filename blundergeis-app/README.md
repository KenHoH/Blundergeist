# Blundergeist

Blundergeist turns a GitHub pull request into a chess game review.
Each group of commits becomes a chess move. An AI judge scores each move
with badges such as Brilliant, Best, and Blunder.

Only **public** GitHub repositories can be reviewed.

## What you need

- Node.js 22 or newer
- npm
- A [Groq](https://groq.com) API key (for the AI judge)
- An [Upstash Redis](https://upstash.com) database (for cache and rate limit)
- Optional: a GitHub token for public repos (raises the GitHub limit from 60 to 5,000 requests per hour)

## Install

```bash
git clone https://github.com/KenHoH/Blundergeist.git
cd Blundergeist/blundergeis-app
npm ci
```

## Set up environment variables

```bash
cp .env.example .env.local
```

Open `.env.local` and fill in the values:

| Variable | Required | Use |
|---|---|---|
| `GROQ_API_KEY` | Yes | Key for the Groq AI judge |
| `UPSTASH_REDIS_REST_URL` | Yes | Upstash Redis REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | Yes | Upstash Redis REST token |
| `GITHUB_TOKEN` | No | Token to read public repos. Gives a higher GitHub limit |

Use a GitHub token that can read public repos only.

## Run

```bash
npm run dev
```

Open http://localhost:3000. Paste the URL of a public pull request, for example
`https://github.com/owner/repo/pull/123`.

For a production build:

```bash
npm run build
npm start
```

## Test

```bash
npm test        # run all tests once
npm run test:watch
npm run lint
```

## Project layout

- `src/app/` – pages and API routes (`/api/review`, `/api/explain`)
- `src/lib/github/` – read pull requests and group commits
- `src/lib/chess/` – match commits to chess games
- `src/lib/scoring/` – move scores and the AI judge
- `src/lib/security/` – public-repo check and rate limit
- `src/lib/cache/` – Redis cache

## License

MIT. See [LICENSE](LICENSE).
