# Folhinha

Turns an exam date, a syllabus and your weekly availability into a day-by-day study schedule that **adapts**: miss a day and the work moves, forget a topic and it comes back sooner.

**[Try it live](https://study-planner-pmzd.onrender.com)**, no account needed. The free host sleeps when idle, so the first load can take a minute.

![Home page: a tear-off calendar page next to a wall of days, with a printed shape for each study session](docs/home.png)

On the home page, tear off today's page as "studied" or "skipped" and watch the remaining days rearrange.

![Plan page: a timeline of every day until the exam, with today's sessions below](docs/plan.png)

## Design

The interface is based on the *folhinha*, the tear-off wall calendar found in Brazilian kitchens: white pages on colored card, heavy black numerals, Sundays in red. Each subject has its own printed shape as well as a color. Solid shapes are new material, outlines are reviews, and size shows time.

When a day is skipped, every shape travels to its new date using the browser's View Transitions, without an animation library.

## Run it

Requires Node 24+ and pnpm. No database to install: without `DATABASE_URL`, the API uses embedded Postgres ([PGlite](https://pglite.dev)).

```sh
pnpm install
pnpm dev        # web on http://localhost:5173, API on http://localhost:3333
pnpm test
pnpm typecheck
```

To use a Postgres server, copy `apps/api/.env.example` to `apps/api/.env` and set `DATABASE_URL`.

## Deploy

The [Dockerfile](Dockerfile) builds one image that serves both the API and the web app. It needs a Postgres `DATABASE_URL` and applies migrations on start.

[render.yaml](render.yaml) deploys it to Render: create a Blueprint from this repository and paste the connection string when asked.

## Structure

| Path | Contents |
|---|---|
| `packages/shared` | Scheduler, spaced repetition, Zod schemas, types and date helpers: pure code used by both sides |
| `apps/api/src/plans.ts` | Transactions and persistence around the domain |
| `apps/api/src/accounts.ts`, `auth.ts` | Accounts and sessions, and their HTTP layer |
| `apps/web` | React app |

## How scheduling works

1. Due reviews come first, but take at most half the day while there is new material.
2. Study blocks fill the rest: harder topics first, alternating subjects.
3. A finished topic is reviewed after 1, 3, 7, 14 and 30 days. "Forgot" restarts the sequence, "hard" repeats the interval and "easy" skips one.
4. Completing a session, changing availability or opening the plan after missed days rebuilds everything ahead. History is never rewritten.

## Design decisions

- **Greedy, not optimal.** The scheduler is deterministic, fast and easy to explain. An optimizer would be harder to trust and test.
- **One scheduler, two runtimes.** It has no I/O, so the API uses it to save plans and the browser uses the same code for the home page demo and the live preview.
- **Progress is derived, not stored.** Review state comes from replaying completed sessions, so it cannot drift from the history.
- **Dates are `YYYY-MM-DD` strings** and "today" is computed in the plan's time zone, which avoids off-by-one-day bugs.
- **Guests are real users without an email.** Signing up fills in the same row, so nothing has to be copied. Signing in to an existing account moves the guest's plans over.
- **Server-side sessions, not JWTs.** Signing out really ends the session. The cookie is `HttpOnly` and the database stores only a hash of the token. Passwords use scrypt.
- **Color is never the only cue.** Subject colors were checked for color vision deficiency, each subject has its own shape, every day is keyboard reachable, and the schedule is also available as a table.
- **Replans lock the plan row**, so two open tabs cannot corrupt a schedule.

## Roadmap

See [docs/scope.md](docs/scope.md).
