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

## Deploying on Vercel

1. Import `GDG-SCOE-Projects/GDG-SCOE-website` as a Vercel project (framework: Next.js, defaults).
2. Project → Storage → connect a **Neon** database. Vercel then sets `DATABASE_URL` itself.
3. Project → Settings → Environment Variables:
   - `AUTH_SECRET`: any random string of 32+ characters
   - `HOST_SIGNUP_CODE`: the code coordinators type to create a host account
4. Deploy (or redeploy after changing variables).

Every build runs `npm run db:deploy` first (the `vercel-build` script): it applies migrations
and loads every `quizzes/*.json`. To add a quiz, commit a file there and push; it appears on
every host's dashboard. Coordinators can also write quizzes in the app at `/host`.
