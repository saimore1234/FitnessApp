/** Decides which reminders must be pushed right now. Pure, so it can be tested. */
import { occurrencesFor, type ScheduleData } from "../schedule";
import { addDays, localNow } from "../time";

/** Reminders older than this are not pushed (covers missed or late cron runs). */
export const LOOKBACK_MIN = 10;

export interface Due {
  fireKey: string;
  reminderId: string;
  date: string;
  slot: string;
  title: string;
  body: string;
  url: string;
}

const URLS: Record<string, string> = {
  meal: "/diet",
  water: "/water",
  gym: "/workouts",
  cardio: "/workouts",
};

export function dueReminders(data: ScheduleData, now: Date): Due[] {
  const tz = data.profiles[0]?.settings.timezone;
  if (!tz) return [];
  const today = localNow(tz, now).date;
  // Yesterday is included so a reminder just before midnight is not lost.
  return [addDays(today, -1), today].flatMap((date) =>
    occurrencesFor(date, data, tz, now)
      .filter((o) => {
        const age = (now.getTime() - o.dueAt) / 60000;
        return o.status !== "done" && o.status !== "skipped" && age >= 0 && age < LOOKBACK_MIN;
      })
      .map((o) => ({
        // dueAt is part of the key, so a snoozed or re-timed reminder fires again.
        fireKey: `${o.reminder.id}:${date}:${o.slot}:${o.dueAt}`,
        reminderId: o.reminder.id,
        date,
        slot: o.slot,
        title: o.title,
        body: o.message,
        url: URLS[o.reminder.category] ?? "/",
      })),
  );
}
