/** Schedule engine shared by the UI and the push sender. Pure functions only. */
import { fromMinutes, localNow, toMinutes, weekdayOf, zonedToEpoch } from "./time";
import type { Data, Reminder, ReminderLog, WorkoutDay } from "./types";

/** How long after its time an activity still counts as "do it now". */
export const CURRENT_WINDOW_MIN = 30;

export type Status = "done" | "skipped" | "snoozed" | "current" | "overdue" | "upcoming";

export interface Occurrence {
  reminder: Reminder;
  date: string;
  slot: string; // original scheduled time, identifies the occurrence
  dueAt: number; // epoch ms, after any snooze
  title: string;
  message: string;
  status: Status;
}

export type ScheduleData = Pick<
  Data,
  | "reminders"
  | "reminder_logs"
  | "workout_days"
  | "workout_sessions"
  | "meals"
  | "meal_logs"
  | "water_logs"
  | "daily_logs"
> & { profiles: Data["profiles"] };

export function slotsFor(r: Reminder): string[] {
  const start = toMinutes(r.time);
  if (!r.interval_min || !r.end_time) return [r.time];
  const end = toMinutes(r.end_time);
  const slots: string[] = [];
  for (let m = start; m <= end; m += r.interval_min) slots.push(fromMinutes(m));
  return slots.length ? slots : [r.time];
}

/** Wording that depends on the day's workout. Returns null when it does not apply that day. */
export function describe(r: Reminder, day: WorkoutDay | undefined) {
  const base = { title: r.title, message: r.message };
  if (!day) return base;
  const training = day.kind === "strength";
  if (r.category === "gym") {
    if (training) return { title: r.title, message: `Today is ${day.name}.` };
    return day.kind === "recovery"
      ? { title: "Recovery session", message: "Time for your evening walk, mobility and stretching." }
      : { title: "Rest day", message: "Rest up. An easy evening walk is optional." };
  }
  if (r.category === "cardio") {
    if (day.cardio_min <= 0) return null;
    return { title: r.title, message: day.cardio_note || `${day.cardio_min} minutes of cardio.` };
  }
  if (r.key === "preworkout") {
    return training
      ? { title: r.title, message: `Eat now and prepare for your gym session: ${day.name}.` }
      : { title: "Evening snack", message: "A light snack. No heavy training today." };
  }
  return base;
}

function isAutoDone(r: Reminder, slot: string, date: string, data: ScheduleData): boolean {
  const meal = data.meals.find((m) => m.slot === r.key);
  if (meal && data.meal_logs.some((l) => l.meal_id === meal.id && l.date === date && l.completed)) {
    return true;
  }
  const daily = data.daily_logs.find((l) => l.date === date);
  const session = data.workout_sessions.find((s) => s.date === date);
  if (r.category === "gym") return Boolean(session?.completed || daily?.workout_done);
  if (r.category === "cardio") return Boolean(session?.cardio_done || daily?.cardio_done);
  if (r.category === "water") {
    const goal = data.profiles[0]?.settings.waterGoalMl ?? Infinity;
    const total = data.water_logs
      .filter((l) => l.date === date)
      .reduce((sum, l) => sum + l.amount_ml, 0);
    return total >= goal;
  }
  return false;
}

export function occurrencesFor(
  date: string,
  data: ScheduleData,
  tz: string,
  now: Date,
): Occurrence[] {
  const weekday = weekdayOf(date);
  const day = data.workout_days.find((d) => d.weekday === weekday);
  const local = localNow(tz, now);
  const out: Occurrence[] = [];

  for (const r of data.reminders) {
    if (!r.enabled || !r.days.includes(weekday)) continue;
    const text = describe(r, day);
    if (!text) continue;
    for (const slot of slotsFor(r)) {
      const log: ReminderLog | undefined = data.reminder_logs.find(
        (l) => l.reminder_id === r.id && l.date === date && l.slot === slot,
      );
      const scheduled = zonedToEpoch(date, toMinutes(slot), tz);
      const snoozedUntil =
        log?.status === "snoozed" && log.snoozed_until ? Date.parse(log.snoozed_until) : null;
      const dueAt = snoozedUntil ?? scheduled;
      const age = (now.getTime() - dueAt) / 60000;

      let status: Status;
      if (log?.status === "done" || isAutoDone(r, slot, date, data)) status = "done";
      else if (log?.status === "skipped") status = "skipped";
      else if (snoozedUntil && snoozedUntil > now.getTime()) status = "snoozed";
      else if (date > local.date || age < 0) status = "upcoming";
      else if (age < CURRENT_WINDOW_MIN) status = "current";
      else status = "overdue";

      out.push({ reminder: r, date, slot, dueAt, status, ...text });
    }
  }
  return out.sort((a, b) => a.dueAt - b.dueAt);
}

export interface Focus {
  /** The thing to do right now, if any. */
  current: Occurrence | null;
  /** The next scheduled activity later today. */
  next: Occurrence | null;
  /** Missed activities, most recent first. Only the latest water nudge is kept. */
  overdue: Occurrence[];
}

export function focusOf(occurrences: Occurrence[]): Focus {
  const current = occurrences.filter((o) => o.status === "current").at(-1) ?? null;
  const next =
    occurrences.find((o) => o.status === "upcoming" || o.status === "snoozed") ?? null;
  let sawWater = occurrences.some((o) => o.reminder.category === "water" && o === current);
  const overdue = occurrences
    .filter((o) => o.status === "overdue" || (o.status === "current" && o !== current))
    .reverse()
    .filter((o) => {
      if (o.reminder.category !== "water") return true;
      if (sawWater) return false;
      sawWater = true;
      return true;
    });
  return { current, next, overdue };
}

/** True between bedtime and wake-up time, including across midnight. */
export function isSleepTime(minutes: number, wake: string, bed: string): boolean {
  const w = toMinutes(wake);
  const b = toMinutes(bed);
  return b > w ? minutes >= b || minutes < w : minutes >= b && minutes < w;
}
