# FitDay

A mobile-first PWA that works as a personal fitness coach: daily routine and reminders, gym
workouts, a vegetarian Indian diet plan, water, habits and a 90-day progress journey.

Next.js, TypeScript, Tailwind CSS, Supabase and Web Push.

## Try it locally (no accounts needed)

```bash
npm install
npm run dev
```

Open http://localhost:3000. Without Supabase keys the app runs in **device-only mode**: data stays
in that browser, there is no login and there are no push notifications.

## Deploy (Supabase + Vercel)

You need free accounts on [Supabase](https://supabase.com) and [Vercel](https://vercel.com).

### 1. Supabase

1. Create a project.
2. In **SQL Editor**, paste and run `supabase/migrations/0001_init.sql`. It creates the tables,
   row-level security and the private `progress-photos` bucket.
3. In **Authentication > Users**, choose **Add user** and create your account (tick auto-confirm).
4. In **Authentication > Sign In / Providers**, turn **off** "Allow new users to sign up".
5. From **Project Settings > API**, copy the project URL, the `anon` (publishable) key and the
   `service_role` (secret) key.

### 2. Keys

```bash
npm run vapid                                                              # VAPID key pair
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # CRON_SECRET
```

### 3. Environment variables

Copy `.env.example` to `.env.local` and fill it in. Add the same variables in Vercel.

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key (secret) |
| `NEXT_PUBLIC_ALLOW_SIGNUP` | `false` |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | VAPID public key |
| `VAPID_PRIVATE_KEY` | VAPID private key (secret) |
| `VAPID_SUBJECT` | `mailto:` followed by your email |
| `CRON_SECRET` | the random string (secret) |

`NEXT_PUBLIC_*` values are built into the app, so redeploy after changing them.

### 4. Vercel

Run `npx vercel` and then `npx vercel --prod` from this folder, or push it to a Git repository and
import it in Vercel. If the repository also holds other projects, set **Root Directory** to this
folder.

### 5. Reminder scheduler

Open `supabase/cron.sql`, replace the URL and secret placeholders **in the SQL editor** (not in the
file), and run it. Supabase then calls the app every minute.

Vercel's own cron is not used because the free plan only runs it once a day.

Check it is working:

```sql
select status_code, content, created from net._http_response order by created desc limit 5;
```

`200` is good, `401` means the secrets differ, `503` means a server variable is missing.

### 6. Install on your phone

**iPhone (iOS 16.4+):** open the site in Safari, tap Share, then **Add to Home Screen**. Open
FitDay from that icon, sign in, go to **Settings > Notifications** and tap **Enable notifications**,
then **Send test**.

**Android:** in Chrome choose **Install app**, then enable notifications the same way.

## How reminders behave

- Times follow the time zone in Settings.
- A reminder is sent once, within 10 minutes of its time. Older ones are not sent late.
- Completed items are not sent. Water reminders stop once the daily target is met.
- Cardio is skipped on days with no cardio; the gym reminder becomes a recovery nudge on rest days.
- "Done" and "Snooze" buttons on notifications work on Android and desktop. iPhone does not show
  them: tap the notification to open the app.

## Limits

- A web app cannot read the phone's step counter or sleep data, so you type them in.
- The app needs a connection; offline it shows an offline page.
- History screens load the last 120 days. Older rows stay in the database.
- Delivery depends on Apple's and Google's push services and on Focus / battery settings.
- Calorie and protein figures are rough estimates, not medical or dietary advice.

## Privacy

- Every table has row-level security tied to your user id.
- Progress photos are in a private bucket, shown through links that expire after five minutes,
  re-encoded before upload (which removes location data) and blurred until tapped.
- The service worker does not cache pages, data or photos.

## Development

```bash
npm test            # schedule engine, push dispatch, and the migration + security rules
npm run typecheck
npm run lint
npm run build
npm start           # then, in another terminal:
npm run smoke       # browser test (device-only mode, uses installed Microsoft Edge)
```

| Path | Contents |
|---|---|
| `src/lib/schedule.ts` | Schedule engine shared by the screens and the push sender |
| `src/lib/defaults.ts` | Starting routine, workouts and meals |
| `src/lib/store/` | Supabase and device-only storage |
| `src/app/api/` | Push subscription, test, cron and notification-action routes |
| `public/sw.js` | Service worker |
| `supabase/` | Migration and scheduler SQL |
