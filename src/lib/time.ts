/** Time zone helpers. Dates are "YYYY-MM-DD" in the user's configured zone. */

export interface LocalNow {
  date: string;
  minutes: number; // minutes since local midnight
  weekday: number; // 1 = Monday ... 7 = Sunday
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(tz: string) {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    formatters.set(tz, f);
  }
  return f;
}

export function isValidTimeZone(tz: string): boolean {
  try {
    formatter(tz);
    return true;
  } catch {
    return false;
  }
}

export function localNow(tz: string, at: Date = new Date()): LocalNow {
  const p: Record<string, string> = {};
  for (const part of formatter(isValidTimeZone(tz) ? tz : "UTC").formatToParts(at)) {
    p[part.type] = part.value;
  }
  const date = `${p.year}-${p.month}-${p.day}`;
  return { date, minutes: Number(p.hour) * 60 + Number(p.minute), weekday: weekdayOf(date) };
}

/** Epoch ms of a wall-clock time in a zone. */
export function zonedToEpoch(date: string, minutes: number, tz: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const wall = Date.UTC(y, m - 1, d, 0, minutes);
  const offsetAt = (epoch: number) => {
    const l = localNow(tz, new Date(epoch));
    const [ly, lm, ld] = l.date.split("-").map(Number);
    return Date.UTC(ly, lm - 1, ld, 0, l.minutes) - Math.floor(epoch / 60000) * 60000;
  };
  // Two passes handle offsets that change around daylight-saving transitions.
  const first = wall - offsetAt(wall);
  return wall - offsetAt(first);
}

const utcDate = (date: string) => new Date(`${date}T00:00:00Z`);

export function weekdayOf(date: string): number {
  return utcDate(date).getUTCDay() || 7;
}

export function addDays(date: string, n: number): string {
  const d = utcDate(date);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function diffDays(from: string, to: string): number {
  return Math.round((utcDate(to).getTime() - utcDate(from).getTime()) / 86_400_000);
}

export function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function fromMinutes(total: number): string {
  const t = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

export function format12h(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

export function formatDate(
  date: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
): string {
  return utcDate(date).toLocaleDateString("en-IN", { ...options, timeZone: "UTC" });
}

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const WEEKDAYS_LONG = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
