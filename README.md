# Email Scheduler

A full-stack app that lets a logged-in user schedule an email to be sent at a future
date/time, see it move from "Scheduled" to "Sent" on a dashboard, and survive a
server restart without losing scheduled jobs.

## How to run the backend

1. Install Node.js (v18 or later) and Redis (see the step-by-step setup guide
   provided separately for exact install commands per OS).
2. Start Redis (e.g. `docker run -d -p 6379:6379 redis`).
3. `cd backend`
4. `npm install`
5. `cp .env.example .env`
6. `npm run create-ethereal` and paste the printed `ETHEREAL_USER` / `ETHEREAL_PASS`
   into `.env`.
7. `npm start` -> runs the Express server + serves the frontend at
   http://localhost:5000
8. In a **second terminal**: `npm run worker` -> starts the BullMQ worker that
   actually sends the scheduled emails.

Both processes (`npm start` and `npm run worker`) must be running at the same time.

## How to run the frontend

No separate step needed - `npm start` in the backend also serves the frontend
folder as static files at http://localhost:5000.

## Architecture overview

### How scheduling works
When a user submits a new email, the server:
1. Saves a row to the SQLite `emails` table with `status = 'pending'`.
2. Calculates `delay = send_at - now` in milliseconds.
3. Adds a delayed job to a BullMQ queue (`emailQueue`) with that delay.

BullMQ stores this job inside Redis, not in server memory. Redis holds it until
the delay elapses, then makes it available to any worker listening on that queue.

### How persistence on restart is handled
Because the job lives in Redis (which persists to disk) and not in the Node
process's memory, restarting the Express server or the worker does **not**
lose scheduled jobs. When the worker restarts, it simply reconnects to the
same Redis queue and picks up any jobs whose delay has already elapsed, plus
waits for the rest as normal. The database itself (`backend/data.json`) is
also a file on disk, so all email records survive a restart too.

### How rate limiting & concurrency are implemented
Both are built into the BullMQ `Worker` config in `backend/src/worker.js`:
```js
{
  concurrency: 5,                      // process up to 5 jobs in parallel
  limiter: { max: 10, duration: 1000 } // but never more than 10 jobs/second
}
```
This prevents overwhelming the (fake) SMTP provider if many emails become due
at the same time.

## Features implemented

**Backend:**
- Scheduler (delayed BullMQ jobs)
- Persistence (Redis-backed queue + SQLite database, both survive restarts)
- Rate limiting (max 10 jobs/sec via BullMQ limiter)
- Concurrency (5 parallel workers via BullMQ concurrency option)
- JWT-based authentication (signup/login)

**Frontend:**
- Login / signup page
- Dashboard with two tables: Scheduled and Sent/Failed (auto-refreshes every 5s)
- Compose form (to, subject, body, send date/time)

## Assumptions, shortcuts, and trade-offs

- Used a simple **JSON file** (`backend/data.json`) instead of Postgres/MongoDB
  to avoid any native compilation step during setup. It still fully
  demonstrates persistence: the file lives on disk and survives restarts.
- Used **Ethereal Email** as instructed - no real emails are ever sent; each
  sent email has a "preview" link instead.
- Frontend is plain HTML/CSS/JS (no React/build step) to keep the project
  runnable with zero extra tooling - it hits the same backend on the same port.
- Auth is intentionally minimal: no refresh tokens, no email verification,
  no password reset flow.
- No custom retry/backoff logic beyond BullMQ's defaults - a failed send is
  marked `failed` in the database with the error message attached.
