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
   - `ADMIN_USERNAME`: the admin sign-in name (default `admin`)
   - `ADMIN_PASSWORD`: the admin password, 10+ characters. Only Vercel holds it.
4. Deploy (or redeploy after changing variables).

Every build runs `npm run db:deploy` first (the `vercel-build` script). It applies migrations,
creates or updates the admin account from the two variables above, and adds any
`quizzes/*.json` that isn't in the database yet. After that, quizzes are edited in the app.

## Staff area: /admin

- `/admin` shows only a sign-in form until you sign in. Every page and action checks the
  session and role on the server. 8 wrong passwords from one address lock sign-in for 15 minutes.
- **Admin**: writes and edits quizzes, sees every room and its winner, creates outreach accounts,
  resets their passwords, removes or restores access (removal ends their session at once).
- **Outreach**: picks a quiz, types the class name, gets a room code and console. Sees and runs
  only their own rooms; can't edit quizzes.
- Students only ever use `/quiz`: room code + name. Each room has its own leaderboard.
- To change the admin password: update `ADMIN_PASSWORD` in Vercel and redeploy.
