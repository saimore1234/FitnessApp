/** Daily habits, progress percentage and journey maths. */
import { addDays, diffDays, weekdayOf } from "./time";
import type { Data, Settings } from "./types";

export const JOURNEY_DAYS = 90;

export function journeyDay(settings: Settings, today: string): number {
  return diffDays(settings.journeyStart, today) + 1;
}

export type HabitKey = "workout" | "cardio" | "water" | "protein" | "steps" | "sleep";

export interface Habit {
  key: HabitKey;
  label: string;
  done: boolean;
  applicable: boolean;
  /** 0..1, for partial credit in the daily percentage. */
  progress: number;
}

const ratio = (value: number, goal: number) => (goal > 0 ? Math.min(1, value / goal) : 0);

export function daySummary(data: Data, settings: Settings, date: string) {
  const plan = data.workout_days.find((d) => d.weekday === weekdayOf(date));
  const session = data.workout_sessions.find((s) => s.date === date);
  const daily = data.daily_logs.find((l) => l.date === date);
  const mealLogs = data.meal_logs.filter((l) => l.date === date);
  const waterMl = data.water_logs
    .filter((l) => l.date === date)
    .reduce((sum, l) => sum + l.amount_ml, 0);
  const done = mealLogs.filter((l) => l.completed);
  const proteinG = Math.round(done.reduce((sum, l) => sum + Number(l.protein_g), 0));
  const kcal = done.reduce((sum, l) => sum + l.kcal, 0);
  const mealsDone = done.length;
  const mealsTotal = data.meals.length;
  const steps = daily?.steps ?? 0;
  const sleep = Number(daily?.sleep_hours ?? 0);

  const training = plan?.kind === "strength";
  const hasCardio = (plan?.cardio_min ?? 0) > 0;
  const workoutDone = Boolean(session?.completed || daily?.workout_done);
  const cardioDone = Boolean(session?.cardio_done || daily?.cardio_done);
  const proteinDone = Boolean(daily?.protein_focus) || proteinG >= settings.proteinGoalG;
  const entries = session?.entries ?? [];
  const exerciseTotal = plan?.exercises.length ?? 0;
  const exerciseDone = entries.filter((e) => e.done).length;

  const habit = (
    key: HabitKey,
    label: string,
    isDone: boolean,
    progress: number,
    applicable = true,
  ): Habit => ({ key, label, done: isDone, applicable, progress: isDone ? 1 : progress });

  const habits: Habit[] = [
    habit("workout", "Workout completed", workoutDone, ratio(exerciseDone, exerciseTotal), training),
    habit("cardio", "Cardio completed", cardioDone, 0, hasCardio),
    habit("water", "Water goal achieved", waterMl >= settings.waterGoalMl, ratio(waterMl, settings.waterGoalMl)),
    habit("protein", "Protein-focused meals", proteinDone, ratio(proteinG, settings.proteinGoalG)),
    habit("steps", "Daily steps", steps >= settings.stepGoal, ratio(steps, settings.stepGoal)),
    habit("sleep", "Sleep goal", sleep >= settings.sleepGoalHours, ratio(sleep, settings.sleepGoalHours)),
  ];

  const scores = habits.filter((h) => h.applicable).map((h) => h.progress);
  if (mealsTotal > 0) scores.push(ratio(mealsDone, mealsTotal));
  const percent = scores.length
    ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100)
    : 0;

  return {
    plan,
    session,
    daily,
    waterMl,
    proteinG,
    kcal,
    mealsDone,
    mealsTotal,
    steps,
    sleep,
    habits,
    percent,
    workoutDone,
    exerciseDone,
    exerciseTotal,
  };
}

/** The last `count` days ending today, oldest first, limited to the journey start. */
export function recentDates(today: string, count: number, notBefore?: string): string[] {
  const dates: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = addDays(today, -i);
    if (!notBefore || d >= notBefore) dates.push(d);
  }
  return dates;
}

/** Strength days completed vs. planned between two dates, inclusive. */
export function gymAttendance(data: Data, from: string, to: string) {
  let planned = 0;
  let attended = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const plan = data.workout_days.find((p) => p.weekday === weekdayOf(d));
    const did =
      data.workout_sessions.some((s) => s.date === d && s.completed) ||
      data.daily_logs.some((l) => l.date === d && l.workout_done);
    if (plan?.kind === "strength") planned++;
    if (did) attended++;
  }
  return { planned, attended };
}
