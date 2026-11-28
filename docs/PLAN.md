# FitDay implementation plan

## Architecture
- Next.js (App Router) + TypeScript + Tailwind CSS, mobile-first PWA.
- Supabase: Auth (email + password), Postgres with row-level security, private Storage bucket.
- `src/lib/schedule.ts` is the single schedule engine, used by the UI and by the push sender.
- Push: Supabase `pg_cron` calls `/api/cron/reminders` every minute. The route sends Web Push
  (VAPID) and records each delivery so a reminder is sent once. No open tab or `setTimeout` needed.
- Data access goes through a small `Store` interface with two implementations: Supabase, and a
  browser-only store used when no Supabase keys are configured.

## Build order
1. Schema, row-level security and storage migration.
2. Domain library: time zones, schedule engine, daily summary, default routine/workouts/diet.
3. Store, authentication and data provider.
4. Pages: Dashboard, Routine, Workouts, Diet, Water, Progress, Settings.
5. Service worker, manifest, subscription and cron API routes.
6. Unit tests, migration tests (in-process Postgres), type check, lint, build, browser smoke test.
7. Deployment guide (README).

## Known platform limits
- A web app cannot read the phone's step counter or sleep data; both are entered by hand.
- iPhone push needs iOS 16.4+ and the app added to the Home Screen.
