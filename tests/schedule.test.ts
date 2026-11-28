import { describe, expect, it } from "vitest";
import { daySummary, journeyDay } from "@/lib/day";
import { defaultMeals, defaultReminders, defaultSettings, defaultWorkoutDays } from "@/lib/defaults";
import { focusOf, isSleepTime, occurrencesFor, slotsFor, type ScheduleData } from "@/lib/schedule";
import { dueReminders } from "@/lib/server/dispatch";
import { isPushEndpoint } from "@/lib/server/validate";
import { addDays, localNow, weekdayOf, zonedToEpoch } from "@/lib/time";

const TZ = "Asia/Kolkata";
const MONDAY = "2026-11-02";
const THURSDAY = "2026-11-05";
const SUNDAY = "2026-11-08";

function fixture(): ScheduleData {
  return {
    profiles: [{ settings: defaultSettings(MONDAY, TZ) }],
    reminders: defaultReminders(),
    reminder_logs: [],
    workout_days: defaultWorkoutDays(),
    workout_sessions: [],
    meals: defaultMeals(),
    meal_logs: [],
    water_logs: [],
    daily_logs: [],
  };
}

const full = (d: ScheduleData) => ({ ...d, measurements: [], progress_photos: [] });
const at = (date: string, time: string, tz = TZ) => {
  const [h, m] = time.split(":").map(Number);
  return new Date(zonedToEpoch(date, h * 60 + m, tz));
};
const keyed = (d: ScheduleData, key: string) => d.reminders.find((r) => r.key === key)!;

describe("time zones", () => {
  it("converts both ways in India", () => {
    const now = new Date("2026-11-02T20:00:00Z"); // 01:30 the next day in IST
    expect(localNow(TZ, now)).toEqual({ date: "2026-11-03", minutes: 90, weekday: 2 });
    expect(new Date(zonedToEpoch("2026-11-03", 90, TZ)).toISOString()).toBe(now.toISOString());
  });

  it("handles daylight saving", () => {
    expect(new Date(zonedToEpoch("2026-07-01", 9 * 60, "Europe/London")).toISOString()).toBe("2026-07-01T08:00:00.000Z");
    expect(new Date(zonedToEpoch("2026-01-01", 9 * 60, "Europe/London")).toISOString()).toBe("2026-01-01T09:00:00.000Z");
  });

  it("uses Monday as day 1", () => {
    expect(weekdayOf(MONDAY)).toBe(1);
    expect(weekdayOf(SUNDAY)).toBe(7);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("schedule engine", () => {
  const find = (d: ScheduleData, date: string, time: string) => occurrencesFor(date, d, TZ, at(date, time));

  it("shows the current activity and the next one", () => {
    const { current, next } = focusOf(find(fixture(), MONDAY, "13:35"));
    expect(current?.title).toBe("Lunch");
    expect(next?.reminder.key).toBe("water_pm");
  });

  it("names the day's workout", () => {
    const gym = find(fixture(), addDays(MONDAY, 1), "20:15").find((o) => o.reminder.key === "gym")!;
    expect(gym.message).toBe("Today is Back + Biceps.");
  });

  it("drops cardio and changes the gym nudge on recovery and rest days", () => {
    for (const date of [THURSDAY, SUNDAY]) {
      const list = find(fixture(), date, "20:00");
      expect(list.some((o) => o.reminder.category === "cardio")).toBe(false);
      expect(list.find((o) => o.reminder.key === "gym")!.title).not.toBe("Gym");
    }
  });

  it("marks missed items overdue and keeps only one water nudge", () => {
    const { overdue } = focusOf(find(fixture(), MONDAY, "17:00"));
    expect(overdue.filter((o) => o.reminder.category === "water")).toHaveLength(1);
    expect(overdue.some((o) => o.reminder.key === "lunch")).toBe(true);
  });

  it("treats a completed meal as a completed reminder", () => {
    const d = fixture();
    const lunch = d.meals.find((m) => m.slot === "lunch")!;
    d.meal_logs.push({ id: "1", meal_id: lunch.id, date: MONDAY, completed: true, items: [], notes: "", protein_g: 20, kcal: 500 });
    expect(find(d, MONDAY, "13:35").find((o) => o.reminder.key === "lunch")!.status).toBe("done");
  });

  it("moves a snoozed reminder to its new time", () => {
    const d = fixture();
    const lunch = keyed(d, "lunch");
    d.reminder_logs.push({ id: "1", reminder_id: lunch.id, date: MONDAY, slot: "13:30", status: "snoozed", snoozed_until: at(MONDAY, "13:50").toISOString() });
    expect(find(d, MONDAY, "13:40").find((o) => o.reminder.id === lunch.id)!.status).toBe("snoozed");
    expect(find(d, MONDAY, "13:51").find((o) => o.reminder.id === lunch.id)!.status).toBe("current");
  });

  it("respects enabled flags and selected days", () => {
    const d = fixture();
    keyed(d, "lunch").enabled = false;
    keyed(d, "dinner").days = [2];
    const keys = find(d, MONDAY, "08:00").map((o) => o.reminder.key);
    expect(keys).not.toContain("lunch");
    expect(keys).not.toContain("dinner");
  });

  it("expands interval reminders", () => {
    const r = { ...keyed(fixture(), "water_interval"), enabled: true };
    expect(slotsFor(r)).toEqual(["09:00", "11:00", "13:00", "15:00", "17:00", "19:00"]);
  });

  it("knows when it is sleep time, across midnight", () => {
    expect(isSleepTime(23 * 60 + 5, "07:00", "23:00")).toBe(true);
    expect(isSleepTime(60, "07:00", "23:00")).toBe(true);
    expect(isSleepTime(12 * 60, "07:00", "23:00")).toBe(false);
    expect(isSleepTime(90, "07:00", "01:00")).toBe(true);
    expect(isSleepTime(30, "07:00", "01:00")).toBe(false);
  });
});

describe("push dispatch", () => {
  const titles = (d: ScheduleData, now: Date) => dueReminders(d, now).map((x) => x.title);

  it("sends only what is due within the lookback window", () => {
    expect(titles(fixture(), at(MONDAY, "13:30"))).toEqual(["Lunch"]);
    expect(titles(fixture(), at(MONDAY, "13:39"))).toEqual(["Lunch"]);
    expect(titles(fixture(), at(MONDAY, "13:41"))).toEqual([]);
    expect(titles(fixture(), at(MONDAY, "13:29"))).toEqual([]);
  });

  it("keeps the same key between runs so it is delivered once", () => {
    const d = fixture();
    expect(dueReminders(d, at(MONDAY, "13:30"))[0].fireKey).toBe(dueReminders(d, at(MONDAY, "13:33"))[0].fireKey);
  });

  it("stops water reminders once the goal is met", () => {
    const d = fixture();
    d.water_logs.push({ id: "1", date: MONDAY, amount_ml: 2500, logged_at: at(MONDAY, "09:00").toISOString() });
    expect(titles(d, at(MONDAY, "15:30"))).toEqual([]);
  });

  it("fires again after a snooze, with a new key", () => {
    const d = fixture();
    const first = dueReminders(d, at(MONDAY, "13:30"))[0];
    d.reminder_logs.push({ id: "1", reminder_id: keyed(d, "lunch").id, date: MONDAY, slot: "13:30", status: "snoozed", snoozed_until: at(MONDAY, "13:45").toISOString() });
    expect(titles(d, at(MONDAY, "13:35"))).toEqual([]);
    const again = dueReminders(d, at(MONDAY, "13:45"))[0];
    expect(again.fireKey).not.toBe(first.fireKey);
  });

  it("does not lose a reminder just before midnight", () => {
    const d = fixture();
    keyed(d, "sleep").time = "23:58";
    const [due] = dueReminders(d, at(addDays(MONDAY, 1), "00:02"));
    expect(due.date).toBe(MONDAY);
  });
});

describe("daily summary", () => {
  it("counts journey days from 1", () => {
    expect(journeyDay(defaultSettings(MONDAY, TZ), MONDAY)).toBe(1);
    expect(journeyDay(defaultSettings(MONDAY, TZ), addDays(MONDAY, 89))).toBe(90);
  });

  it("starts at zero and reaches 100 percent", () => {
    const d = fixture();
    const settings = d.profiles[0].settings;
    expect(daySummary(full(d), settings, MONDAY).percent).toBe(0);
    d.workout_sessions.push({ id: "s", date: MONDAY, weekday: 1, name: "x", started_at: null, finished_at: null, duration_sec: 0, entries: [], cardio_done: true, cardio_min: 20, completed: true, notes: "" });
    d.water_logs.push({ id: "w", date: MONDAY, amount_ml: 2500, logged_at: "" });
    d.daily_logs.push({ id: "d", date: MONDAY, steps: 9000, sleep_hours: 8, workout_done: false, cardio_done: false, protein_focus: true });
    for (const meal of d.meals) {
      d.meal_logs.push({ id: meal.id, meal_id: meal.id, date: MONDAY, completed: true, items: [], notes: "", protein_g: 20, kcal: 400 });
    }
    expect(daySummary(full(d), settings, MONDAY).percent).toBe(100);
  });

  it("does not require a workout on a rest day", () => {
    const d = fixture();
    const { habits } = daySummary(full(d), d.profiles[0].settings, SUNDAY);
    expect(habits.find((h) => h.key === "workout")!.applicable).toBe(false);
  });
});

describe("push endpoint check", () => {
  it("accepts real push services only", () => {
    expect(isPushEndpoint("https://web.push.apple.com/abc")).toBe(true);
    expect(isPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(isPushEndpoint("https://evil.example.com/fcm.googleapis.com")).toBe(false);
    expect(isPushEndpoint("https://notpush.apple.com.evil.test/x")).toBe(false);
    expect(isPushEndpoint("http://fcm.googleapis.com/x")).toBe(false);
    expect(isPushEndpoint("https://localhost/x")).toBe(false);
  });
});
