"use client";

/** Domain writes shared by several screens. */
import { mealTotals } from "@/lib/food";
import { weekdayOf } from "@/lib/time";
import type { Occurrence } from "@/lib/schedule";
import type { DailyLog, FoodItem, Meal, MealLog, ReminderLog, WorkoutSession } from "@/lib/types";
import { uid } from "@/lib/uid";
import { useData } from "./DataProvider";

export function useActions() {
  const { data, save, remove, today, notify } = useData();
  const date = today.date;

  const logDaily = (patch: Partial<DailyLog>) => {
    const current = data.daily_logs.find((l) => l.date === date) ?? {
      id: uid(),
      date,
      steps: null,
      sleep_hours: null,
      workout_done: false,
      cardio_done: false,
      protein_focus: false,
    };
    return save("daily_logs", { ...current, ...patch });
  };

  const addWater = (amount_ml: number) => {
    if (!Number.isInteger(amount_ml) || amount_ml < 1 || amount_ml > 2000) {
      notify("Enter between 1 and 2000 ml.");
      return;
    }
    void save("water_logs", { id: uid(), date, amount_ml, logged_at: new Date().toISOString() });
  };

  const logMeal = (meal: Meal, patch: Partial<MealLog>, day = date) => {
    const current: MealLog = data.meal_logs.find((l) => l.meal_id === meal.id && l.date === day) ?? {
      id: uid(),
      meal_id: meal.id,
      date: day,
      completed: false,
      items: meal.items,
      notes: "",
      protein_g: 0,
      kcal: 0,
    };
    const next = { ...current, ...patch };
    // Unticking a meal also reopens its reminder.
    if (patch.completed === false) {
      const reminder = data.reminders.find((r) => r.key === meal.slot);
      for (const log of data.reminder_logs) {
        if (log.reminder_id === reminder?.id && log.date === day && log.status === "done") {
          void remove("reminder_logs", log.id);
        }
      }
    }
    return save("meal_logs", { ...next, ...mealTotals(next.items) });
  };

  const logFor = (o: Occurrence) =>
    data.reminder_logs.find(
      (l) => l.reminder_id === o.reminder.id && l.date === o.date && l.slot === o.slot,
    );

  const writeReminderLog = (o: Occurrence, status: ReminderLog["status"], snoozedUntil: string | null) =>
    save("reminder_logs", {
      id: logFor(o)?.id ?? uid(),
      reminder_id: o.reminder.id,
      date: o.date,
      slot: o.slot,
      status,
      snoozed_until: snoozedUntil,
    });

  /** Marking a meal reminder done also marks the meal, so it is only ticked once. */
  const complete = (o: Occurrence) => {
    const meal = data.meals.find((m) => m.slot === o.reminder.key);
    if (meal) void logMeal(meal, { completed: true }, o.date);
    void writeReminderLog(o, "done", null);
  };

  const undo = (o: Occurrence) => {
    const log = logFor(o);
    const meal = data.meals.find((m) => m.slot === o.reminder.key);
    const mealLog = meal && data.meal_logs.find((l) => l.meal_id === meal.id && l.date === o.date);
    if (meal && mealLog?.completed) void logMeal(meal, { completed: false }, o.date);
    if (log) void remove("reminder_logs", log.id);
    else if (!mealLog?.completed) {
      notify("This was completed by your water, workout or cardio log. Change it there.");
    }
  };

  const snooze = (o: Occurrence, minutes: number) =>
    void writeReminderLog(o, "snoozed", new Date(Date.now() + minutes * 60000).toISOString());

  const skip = (o: Occurrence) => void writeReminderLog(o, "skipped", null);

  const newSession = (weekday = weekdayOf(date)): WorkoutSession => {
    const plan = data.workout_days.find((d) => d.weekday === weekday)!;
    return {
      id: uid(),
      date,
      weekday,
      name: plan.name,
      started_at: new Date().toISOString(),
      finished_at: null,
      duration_sec: 0,
      entries: plan.exercises.map((e) => ({
        exercise_id: e.id,
        name: e.name,
        sets: e.sets,
        reps: e.reps,
        done: false,
        weight_kg: null,
        notes: "",
      })),
      cardio_done: false,
      cardio_min: plan.cardio_min,
      completed: false,
      notes: "",
    };
  };

  return { logDaily, addWater, logMeal, complete, undo, snooze, skip, newSession };
}
