# GDGoC SCOE — Website 

[![Next.js](https://img.shields.io/badge/Next.js-App_Router-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-design_tokens-0F172A?style=flat-square&logo=tailwindcss&logoColor=38BDF8)](https://tailwindcss.com)
[![shadcn/ui](https://img.shields.io/badge/shadcn%2Fui-primitives-000000?style=flat-square)](https://ui.shadcn.com)
[![Neon PostgreSQL](https://img.shields.io/badge/Neon-PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://neon.tech)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-typed_SQL-18181B?style=flat-square&logo=drizzle&logoColor=C5F74F)](https://orm.drizzle.team)
[![Auth.js](https://img.shields.io/badge/Auth.js-Google_sign--in-5E46C9?style=flat-square)](https://authjs.dev)
[![Zod](https://img.shields.io/badge/Zod-validation-3E67B1?style=flat-square&logo=zod&logoColor=white)](https://zod.dev)
[![Vitest](https://img.shields.io/badge/Vitest-unit_&_integration-6E9F18?style=flat-square&logo=vitest&logoColor=white)](https://vitest.dev)
[![Playwright](https://img.shields.io/badge/Playwright-E2E-2EAD33?style=flat-square&logo=playwright&logoColor=white)](https://playwright.dev)
[![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-CI-2088FF?style=flat-square&logo=githubactions&logoColor=white)](https://github.com/features/actions)
[![pnpm](https://img.shields.io/badge/pnpm-package_manager-F69220?style=flat-square&logo=pnpm&logoColor=white)](https://pnpm.io)
[![Vercel](https://img.shields.io/badge/Vercel-deployments-000000?style=flat-square&logo=vercel&logoColor=white)](https://vercel.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-5E5E5E?style=flat-square)](#license)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen?style=flat-square)](#contributing)

> The website of the Google Developer Group on Campus (GDGoC) at SCOE — a modular Next.js
> application with a server-scored, SQL-backed weekly quiz platform and live leaderboards,
> deployed on Vercel.

<!-- TODO: replace repository-url with the actual GitHub repository URL -->
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fgdgoc-scoe%2Fwebsite)

---

## Table of contents

- [Overview](#overview)
- [Key features](#key-features)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Repository structure](#repository-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Database](#database)
- [Quiz platform](#quiz-platform)
- [Leaderboards](#leaderboards)
- [Quiz publishing workflow](#quiz-publishing-workflow)
- [Available scripts](#available-scripts)
- [Testing and CI](#testing-and-ci)
- [Deployment](#deployment)
- [Project status and open decisions](#project-status-and-open-decisions)
- [Non-goals](#non-goals)
- [Contributing](#contributing)
- [Security and privacy](#security-and-privacy)
- [License](#license)

---

## Overview

This repository contains the GDGoC SCOE website and its recurring weekly quiz platform.
The site serves the community homepage (team, domains, activities, community sections),
runs weekly quizzes with **server-authoritative scoring**, and publishes weekly and
all-time leaderboards — all inside a single modular monolithic Next.js application
deployed on Vercel and backed by Neon PostgreSQL.

The project is built around five architectural principles:

1. **Modularity** — components, features and business logic have clearly defined responsibilities.
2. **Reusability** — common UI elements and business functions are shared, not duplicated.
3. **Maintainability** — one feature can be modified without understanding the entire application.
4. **Security** — authentication, quiz scoring, database access and participant data stay server-side.
5. **Visual quality** — a cohesive, premium visual identity driven by a central design-token system.

## Key features

- **Modular monolith** on Next.js App Router — no microservices, no separate backend deployment.
- **Server-side scoring** — the browser never calculates or submits a final score; the server
  validates, scores and persists every attempt in a single atomic transaction.
- **Data-driven weekly quizzes** — quizzes are records with slugs, schedules and published states,
  not hardcoded per-week pages.
- **Weekly and all-time leaderboards** computed in SQL with explicit ranking and tie-break rules.
- **Google sign-in** via Auth.js; participant emails are stored privately and never exposed
  through public queries.
- **Design-token UI system** — Tailwind CSS variables, shadcn/ui primitives and Motion animations
  with reduced-motion support.
- **Quality gates** — TypeScript strict type checking, ESLint, Vitest, Playwright and quiz JSON
  validation must pass in CI before any pull request is merged.

## Architecture

A modular monolithic application: the frontend communicates with application logic, application
logic communicates with the database. React components never access the database directly and
never contain sensitive business logic.

```
              ┌─────────────────┐        ┌─────────────────┐
              │   Desktop Web   │        │   Mobile Web    │
              └────────┬────────┘        └────────┬────────┘
                       └──────────────┬───────────┘
                                      │
                    ┌─────────────────┴─────────────────┐
                    │           NEXT.JS APP              │
                    │  Homepage · Quiz · Results pages  │
                    └─────────────────┬─────────────────┘
                                      │
                    ┌─────────────────┴─────────────────┐
                    │        APPLICATION LAYER          │
                    │  Quiz · Auth · Leaderboard ·       │
                    │  Content services                 │
                    └─────────────────┬─────────────────┘
                                      │
                    ┌─────────────────┴─────────────────┐
                    │            DRIZZLE ORM             │
                    └─────────────────┬─────────────────┘
                                      │
                    ┌─────────────────┴─────────────────┐
                    │          NEON POSTGRESQL           │
                    └───────────────────────────────────┘
```

### Application services

| Service | Responsibility |
| --- | --- |
| **Auth service** | Google sign-in, participant creation and updates, session validation, participant identity management |
| **Quiz service** | Quiz availability and status, loading questions, validating answers, scoring submissions, managing attempts, retrieving results |
| **Leaderboard service** | Weekly and all-time leaderboards, participant ranking, ranking and tie-breaking rules |
| **Content service** | Team information, domains, activities, community information |

### Architectural boundaries

- Business logic never lives inside Server Actions or React components. A Server Action
  validates the request and delegates execution to a service function:

```
QuizForm
   │
   ▼
submitQuiz Server Action     (validate the request)
   │
   ▼
submitQuiz Service           (execute the work)
   ├── validate quiz status
   ├── validate answers
   ├── calculate score
   └── save attempt and responses
   │
   ▼
Database
```

- Server Actions power the website's interactive operations. If an external client is
  introduced later, Route Handlers can expose HTTP endpoints calling the same service functions.
- Every file touching server-only resources imports the `server-only` package.

## Tech stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Frontend framework | Next.js (App Router) | Routing, rendering, application structure |
| Language | TypeScript (strict) | Type safety |
| UI | React | Reusable component architecture |
| Styling | Tailwind CSS + CSS variables | Styling and design tokens |
| Component primitives | shadcn/ui + Radix UI | Accessible, reusable UI foundations |
| Animation | Motion + CSS | Transitions and interactive effects |
| Component discovery | 21st.dev, Magic UI, React Bits, Aceternity UI | Finding and adapting high-quality components |
| Database | Neon PostgreSQL | Relational SQL database |
| ORM | Drizzle ORM | Typed queries and migrations |
| Authentication | Auth.js + Google provider | Participant authentication |
| Validation | Zod | Runtime input and data validation |
| Unit / integration testing | Vitest | Business logic and integration tests |
| E2E testing | Playwright | End-to-end user journeys |
| Package manager | pnpm | Dependency management |
| Hosting | Vercel | Deployment and preview environments |
| CI/CD | GitHub Actions / Vercel integration | Automated checks and deployment |

Components from external registries are selected individually and adapted to the design
system — never installed wholesale. Every component must be checked for dependencies,
accessibility and responsiveness before integration.

## Repository structure

```
src/
├── app/
│   ├── layout.tsx
│   ├── page.tsx
│   ├── quiz/
│   │   ├── page.tsx
│   │   └── results/
│   │       └── [attemptId]/
│   │           └── page.tsx
│   ├── api/
│   │   └── auth/
│   │       └── [...nextauth]/
│   │           └── route.ts
│   ├── error.tsx
│   └── not-found.tsx
├── components/
│   ├── ui/                     # design-system primitives (Button, Container, Badge, ...)
│   ├── layout/                 # Header, Footer, Navigation, MobileNavigation
│   ├── motion/                 # Reveal, CountUp
│   └── sections/
│       └── home/               # Hero, Vision, Team, Activities, Quiz, Community sections
├── features/
│   ├── quiz/
│   │   ├── components/         # QuizForm, QuestionCard, OptionButton, ResultSummary
│   │   ├── schemas.ts
│   │   └── types.ts
│   └── leaderboard/
└── ...
```

Folder conventions:

- `components/ui/` — generic, reusable building blocks with zero feature-specific logic.
- `components/sections/` and `features/<name>/` — feature components composed from primitives.
- Pages compose sections; they do not contain hundreds of lines of unrelated UI logic.
- Do not create empty folders or abstractions before there is a real need for them.

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org) 20 or later
- [pnpm](https://pnpm.io) 9 or later
- A [Neon](https://neon.tech) PostgreSQL project (or any PostgreSQL instance)
- A [Google Cloud project](https://console.cloud.google.com) with OAuth credentials

### 1. Clone and install

```bash
git clone https://github.com/gdgoc-scoe/website.git   # TODO: use the actual repository URL
cd website
pnpm install
```

### 2. Configure environment variables

Create `.env.local` in the repository root (see [Environment variables](#environment-variables)):

```bash
DATABASE_URL="postgresql://user:password@host/dbname?sslmode=require"
AUTH_SECRET="generate-with: openssl rand -base64 32"
AUTH_GOOGLE_ID="your-google-oauth-client-id"
AUTH_GOOGLE_SECRET="your-google-oauth-client-secret"
# required for Vercel preview deployments only
AUTH_REDIRECT_PROXY_URL="https://<preview-domain>/api/auth/callback/google"
```

### 3. Apply database migrations

```bash
pnpm db:migrate
```

### 4. Configure Google OAuth

1. In the Google Cloud Console, create an **OAuth client ID** of type *Web application*.
2. Add the authorized redirect URIs:
   - `http://localhost:3000/api/auth/callback/google` (local development)
   - `https://<preview-domain>/api/auth/callback/google` (Vercel preview)
   - `https://<production-domain>/api/auth/callback/google` (production)
3. Copy the client ID and client secret into `.env.local`.

### 5. Run the development server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon PostgreSQL connection string (with SSL) |
| `AUTH_SECRET` | Yes | Secret used to sign and encrypt Auth.js session tokens |
| `AUTH_GOOGLE_ID` | Yes | Google OAuth 2.0 client ID |
| `AUTH_GOOGLE_SECRET` | Yes | Google OAuth 2.0 client secret |
| `AUTH_REDIRECT_PROXY_URL` | Preview | Auth.js redirect proxy URL for Vercel preview deployments |

Never commit production credentials, and never expose database credentials to browser code.
`.env.local` is git-ignored by default.

## Database

Neon PostgreSQL accessed through Drizzle ORM. The schema supports recurring weekly quizzes
dynamically rather than hardcoded quiz pages per week.

```
quizzes 1 ──< questions 1 ──< options
   │                              ▲
   │                              │ (option must belong
   │                              │  to its question)
   └──< attempts >── 1 participants
          │
          └──< responses >── questions   (option must belong to the
                                        answered question's quiz)
```

### Entities

| Entity | Key fields | Purpose |
| --- | --- | --- |
| `quizzes` | `id`, `slug`, `title`, `description`, `instructions`, `starts_at`, `ends_at`, `is_published`, `created_at` | A scheduled weekly quiz |
| `questions` | `id`, `quiz_id`, `position`, `prompt`, `points` | Ordered questions within a quiz |
| `options` | `id`, `question_id`, `position`, `label`, `is_correct` | Answer choices, exactly one correct |
| `participants` | `id`, `google_sub`, `email` (private), `display_name` (public), `created_at` | Quiz participants |
| `attempts` | `id`, `quiz_id`, `participant_id`, `score`, `max_score`, `submitted_at` | One submission per participant per quiz |
| `responses` | `id`, `attempt_id`, `question_id`, `option_id`, `is_correct` | Individual answers with a correctness snapshot |

### Integrity rules

- A quiz must have a valid start and end time.
- A question belongs to a valid quiz; an option belongs to a valid question.
- A response must reference an option that belongs to its question, and cross-quiz
  responses are rejected at the database level.
- Duplicate attempts are rejected through a database constraint (one-attempt policy).
- Scores must never be negative or exceed the maximum possible score.
- **Correct answers are never returned through public quiz-loading queries.**

Migrations are committed to the repository. Never modify an already-applied migration —
schema changes always ship as new migration files.

## Quiz platform

### Quiz lifecycle

```
DRAFT ──> SCHEDULED ──> LIVE ──> CLOSED
```

Status is derived from publication state and timestamps. The **server clock is
authoritative** — never the participant's browser clock. The `/quiz` page handles six states:

| State | Meaning |
| --- | --- |
| No quiz available | No quiz is currently scheduled |
| Upcoming | Quiz is scheduled but has not started |
| Sign-in required | Quiz is live and the visitor is not authenticated |
| Active | Quiz is live, the participant is signed in and has not submitted |
| Already submitted | This participant has completed the quiz |
| Closed | The quiz's end timestamp has passed |

### Submission pipeline

Every submission is processed server-side in this order:

1. Validate the participant session.
2. Validate the request payload with Zod.
3. Retrieve the quiz and correct answers server-side.
4. Confirm the quiz is currently live.
5. Verify every required question has exactly one valid answer.
6. Confirm every selected option belongs to its corresponding question.
7. Calculate the score on the server.
8. Save the attempt and responses in a single atomic transaction.
9. Enforce duplicate-submission rules through a database constraint.
10. Return the result identifier.

### Results (`/quiz/results/[attemptId]`)

Only the participant who owns an attempt can view its results. The results view shows the
score, maximum score and performance summary, plus rank (if available), homepage navigation
and community links. Correct answers and explanations are revealed only after the quiz has
closed.

## Leaderboards

| View | Rules |
| --- | --- |
| **Weekly leaderboard** | Ranks participants for a single quiz by score, with submission time as the tie-breaker |
| **All-time leaderboard** | Aggregates performance across quizzes under a clearly defined cumulative scoring policy |

> **Note:** the all-time ranking method (total points, average percentage, or a points
> system with participation requirements) is still awaiting sign-off. Raw-sum ranking is
> not assumed to be fair while quizzes vary in question count and maximum points.

## Quiz publishing workflow

```
Create quiz JSON ──> Validate structure ──> Submit GitHub PR
──> Review and merge ──> Load into database ──> Publish / schedule
```

Each quiz is a structured JSON file with a unique slug. Automated validation checks:

- 4–5 questions per quiz (as currently specified)
- Valid option counts per question
- Exactly one correct option per question
- Valid start and end timestamps
- Unique quiz slug and required metadata

**A quiz with existing attempts must never have its answer key silently changed.**

Example quiz file:

```json
{
  "slug": "weekly-01-kickoff",
  "title": "Week 01 — Kickoff Quiz",
  "description": "A warm-up quiz covering the GDGoC program and community basics.",
  "instructions": "One attempt per participant. The server clock is authoritative.",
  "starts_at": "2027-01-04T18:00:00Z",
  "ends_at": "2027-01-04T18:30:00Z",
  "questions": [
    {
      "prompt": "What does GDGoC stand for?",
      "points": 1,
      "options": [
        { "label": "Google Developer Group on Campus", "is_correct": true },
        { "label": "Global Development Group on Code", "is_correct": false },
        { "label": "Google Design Group on Cloud", "is_correct": false },
        { "label": "GitHub Developer Group on Campus", "is_correct": false }
      ]
    }
  ]
}
```

## Available scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Start the development server on `localhost:3000` |
| `pnpm build` | Build the production bundle |
| `pnpm start` | Serve the production build |
| `pnpm lint` | Run ESLint |
| `pnpm typecheck` | Run TypeScript strict type checking (no emit) |
| `pnpm test` | Run Vitest unit and integration tests |
| `pnpm test:e2e` | Run Playwright end-to-end tests |
| `pnpm db:generate` | Generate Drizzle migrations from the schema |
| `pnpm db:migrate` | Apply migrations to the database |
| `pnpm db:studio` | Open Drizzle Studio to inspect the database |
| `pnpm quiz:validate` | Validate quiz JSON files against the schema |

## Testing and CI

| Level | Covers |
| --- | --- |
| **Unit (Vitest)** | Quiz scoring, quiz status transitions, timestamp boundaries, Zod input validation, leaderboard calculation, quiz data validation |
| **Integration (Vitest)** | Duplicate submission rejection, invalid option rejection, closed-quiz submission rejection, missing questions, cross-quiz response rejection, public queries never returning correct answers, participant ownership of results |
| **E2E (Playwright)** | Homepage to open weekly quiz, sign in, answer questions, submit, view results, check leaderboard |
| **UI quality** | Desktop / tablet / mobile layouts, keyboard accessibility, loading and error states, responsive images, reduced-motion support, page load performance |

CI merge gates — all must pass before a pull request can be merged:

- TypeScript type checking
- Linting
- Unit tests
- Quiz JSON validation
- Relevant integration tests

## Deployment

| Environment | Database | Deployment |
| --- | --- | --- |
| Local | Development database | Local development |
| Preview | Isolated development / preview database branch | Vercel preview |
| Production | Production database | Vercel production |

Guidelines:

- Migrations and authentication redirects are always tested in preview before production.
- Production deployment stays restricted to approved, reviewed changes.

## Project status and open decisions

**Confirmed requirements**

- GDGoC SCOE website with a recurring weekly quiz platform, deployed on Vercel, backed by a SQL database.
- Desktop and mobile responsiveness, high visual quality, modular reusable React components.
- Homepage, quiz and results experiences are the primary features.
- Discord setup is complete and handled outside this repository; the creative team owns promotional artwork.

**Pending sign-off** (see the architecture blueprint before implementing any of these):

1. Final frontend framework and stack
2. Database provider
3. Authentication requirements
4. One attempt versus multiple attempts per quiz
5. Weekly and all-time leaderboard rules
6. Quiz publishing workflow
7. Whether an admin interface is required
8. Whether explanations are shown after quiz closure
9. Participant display-name policy
10. Whether sign-in is restricted to college email addresses

## Non-goals

Deliberately out of scope for this project — avoid without a concrete requirement:

microservices, a separate backend deployment, complex user profiles, an AI chatbot,
AI quiz generation, payments, complex gamification, event registration systems,
Discord server management, unnecessary analytics infrastructure, and native mobile
applications.

## Contributing

Contributions — human or AI-assisted — go through the same review gates. Before opening
a pull request, make sure `pnpm typecheck`, `pnpm lint`, `pnpm test` and (for quiz data)
`pnpm quiz:validate` all pass locally.

**Branch and PR conventions**

- Branches: `feat/<short-name>`, `fix/<short-name>`, `docs/<short-name>`.
- Every pull request is reviewed before merge; production deploys only from approved changes.
- Quizzes are contributed as JSON files through pull requests (see
  [Quiz publishing workflow](#quiz-publishing-workflow)); the answer key of a published quiz
  never changes silently.

**PR checklist**

- [ ] Type checking, linting and tests pass (locally and in CI)
- [ ] New UI consumes design tokens — no hard-coded colors, spacing or radii
- [ ] Business logic lives in services, not in components or Server Actions
- [ ] Correct answers are never returned by public queries
- [ ] No secrets or credentials are committed
- [ ] Documentation updated for any architectural change

**Collaboration standards**

- Shared TypeScript and linting standards; agreed component naming and folder structure.
- Central design tokens for all shared components.
- Database schema changes ship as reviewed migrations; applied migrations are never edited.
- Clear service and component boundaries; agreed API and data contracts before implementation.
- Tests are required for business logic; significant architectural decisions are documented.

AI-generated code is not automatically accepted code — every contribution is reviewed,
tested and integrated, and competing implementations of the same component, API or model
are not merged in parallel.

## Security and privacy

- Quiz scoring, answer validation and duplicate-attempt enforcement all happen server-side;
  the browser's submitted score is never trusted.
- Only the data required to operate the quiz is collected; participant emails are stored
  privately and never exposed through public leaderboard queries.
- Correct answers are excluded from public quiz-loading queries and are revealed only after
  a quiz closes.
- Production credentials are never committed; database credentials never reach browser code.
- The technical lead retains final authority over architectural decisions.

## License

This project is released under the [MIT License](https://opensource.org/licenses/MIT).
A `LICENSE` file must be added to the repository root before the first public release.

---

Built and maintained by the GDGoC SCOE technical team. Deployed on
[Vercel](https://vercel.com).
