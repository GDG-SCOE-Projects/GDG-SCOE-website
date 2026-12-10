# Developer setup — GDG On Campus SCOE website

Next.js (App Router) · TypeScript · Tailwind CSS · Drizzle ORM · Neon Postgres · Auth.js (Google) · deployed on Vercel.

## Setup

Requires Node.js 20.9+ (22 LTS recommended).

```bash
npm install
cp .env.example .env.local   # skip if .env.local already exists, then fill in the values
npm run db:migrate           # apply migrations to the database in DATABASE_URL
npm run dev                  # http://localhost:3000
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js dev server / production build / serve build |
| `npm run lint` · `typecheck` · `test` | ESLint · TypeScript · Vitest |
| `npm run db:generate` | Create a migration after editing `src/server/db/schema.ts` |
| `npm run db:migrate` | Apply pending migrations |
| `npm run db:studio` | Browse the database |
| `npm run quiz:validate [-- file.json]` | Validate quiz files (no database) |
| `npm run quiz:load -- file.json` | Load a weekly or live quiz into the database |
| `npm run host:create -- --username x --name "X"` | Create a room host (`--reset` changes the password) |
| `npm run room:create -- --quiz slug --host x` | Create a live room; prints the join code |

## Two quiz features

- **Weekly quiz** — self-paced, one attempt per person (Google sign-in, built later). Clock starts on the server when the quiz is opened.
- **Live rooms** — run by a coordinator from the host dashboard on a projector; any number of players join with a code + name (profanity-filtered). Host-paced or auto-run.
  Phones poll `/api/rooms/[code]/state` (edge-cached 1 s) — no WebSocket server needed on Vercel.

**Scoring (both):** correct answer = 1000 × weight × time factor; factor runs from 1.0 (full time left) to 0.5 (none left). Wrong = 0. Equal scores share a rank — no tie-break.

## Rules

- `src/server/**` is server-only. Components never import from it; pages and server actions pass data down (enforced by ESLint).
- `src/lib/types.ts`, `src/lib/schemas.ts` and `src/server/db/schema.ts` are contracts — change them deliberately, in their own PR.
- Never edit an applied migration; generate a new one.
- Correct answers (`options.is_correct`) never leave the server.
