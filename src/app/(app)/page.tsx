"use client";

import { Check, ChevronRight, Dumbbell, Footprints, Moon, Salad, Sparkles } from "lucide-react";
import Link from "next/link";
import { useActions } from "@/components/actions";
import { useData } from "@/components/DataProvider";
import { Button, Card, Checkbox, CommitInput, cx, numberOrNull, ProgressBar, Ring, SectionTitle } from "@/components/ui";
import { daySummary, JOURNEY_DAYS, journeyDay, type HabitKey } from "@/lib/day";
import { focusOf, isSleepTime, occurrencesFor, type Occurrence } from "@/lib/schedule";
import { addDays, format12h, formatDate, localNow } from "@/lib/time";

const LINKS: Partial<Record<string, { href: string; label: string }>> = {
  meal: { href: "/diet", label: "See meal" },
  water: { href: "/water", label: "Log water" },
  gym: { href: "/workouts", label: "Open workout" },
  cardio: { href: "/workouts", label: "Open workout" },
};

const MANUAL: Partial<Record<HabitKey, "workout_done" | "cardio_done" | "protein_focus">> = {
  workout: "workout_done",
  cardio: "cardio_done",
  protein: "protein_focus",
};

export default function Dashboard() {
  const { data, settings, now, today, notify } = useData();
  const { complete, snooze, skip, addWater, logDaily } = useActions();
  const summary = daySummary(data, settings, today.date);
  const occurrences = occurrencesFor(today.date, data, settings.timezone, now);
  const { current, next, overdue } = focusOf(occurrences);
  const day = journeyDay(settings, today.date);

  const wake = data.reminders.find((r) => r.key === "wake")?.time ?? "07:00";
  const bed = data.reminders.find((r) => r.key === "sleep")?.time ?? "23:00";
  const asleep = isSleepTime(today.minutes, wake, bed);
  const first = occurrencesFor(addDays(today.date, 1), data, settings.timezone, now)[0];

  const greeting =
    today.minutes < 300 ? "Hello" : today.minutes < 720 ? "Good morning" : today.minutes < 1020 ? "Good afternoon" : "Good evening";

  const timeOf = (o: Occurrence) => format12h(minutesLabel(o.dueAt, settings.timezone));

  const focus = current ?? (asleep ? null : next);
  const link = focus ? LINKS[focus.reminder.category] : undefined;

  return (
    <>
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {greeting}
            {settings.name ? `, ${settings.name}` : ""}
          </h1>
          <p className="text-muted text-sm">{formatDate(today.date, { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        <Link href="/progress" className="bg-accent-soft text-accent shrink-0 rounded-xl px-3 py-2 text-center text-sm font-semibold">
          {day < 1 ? (
            `Starts ${formatDate(settings.journeyStart)}`
          ) : day > JOURNEY_DAYS ? (
            "90 days done"
          ) : (
            <>
              Day {day}
              <span className="font-normal opacity-70"> / {JOURNEY_DAYS}</span>
            </>
          )}
        </Link>
      </header>

      <section className="bg-accent text-accent-ink rise rounded-3xl p-5 shadow-lg">
        <h2 className="flex items-center gap-2 text-sm font-medium opacity-85">
          <Sparkles className="size-4" /> What should I do now?
        </h2>
        {!current && asleep ? (
          <>
            <p className="mt-3 flex items-center gap-2 text-2xl font-bold">
              <Moon /> Time to sleep
            </p>
            <p className="mt-1 opacity-90">Rest is part of the plan. Wake-up is at {format12h(wake)}.</p>
          </>
        ) : focus ? (
          <>
            <p className="mt-3 text-sm font-semibold opacity-85">{current ? "Now" : `Next at ${timeOf(focus)}`}</p>
            <p className="text-2xl leading-tight font-bold">{focus.title}</p>
            <p className="mt-1 opacity-90">{focus.message}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button small className="bg-card! text-ink!" onClick={() => complete(focus)}>
                <Check className="size-4" /> Done
              </Button>
              {current && (
                <Button small className="bg-black/15! text-inherit!" onClick={() => snooze(focus, 10)}>
                  Snooze 10 min
                </Button>
              )}
              {link && (
                <Link href={link.href} className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-black/15 px-3 text-sm font-medium">
                  {link.label} <ChevronRight className="size-4" />
                </Link>
              )}
            </div>
          </>
        ) : (
          <>
            <p className="mt-3 text-2xl font-bold">You are all caught up</p>
            <p className="mt-1 opacity-90">
              {first ? `Tomorrow starts with ${first.title.toLowerCase()} at ${timeOf(first)}.` : "Nothing else is scheduled."}
            </p>
          </>
        )}
      </section>

      {(overdue.length > 0 || (current && next)) && (
        <Card>
          <SectionTitle aside={<Link href="/routine">Full routine</Link>}>Overdue and next</SectionTitle>
          <ul className="divide-line divide-y">
            {overdue.slice(0, 4).map((o) => (
              <li key={`${o.reminder.id}${o.slot}`} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{o.title}</p>
                  <p className="text-warn text-xs">{o.status === "overdue" ? "Overdue" : "Due"} · {timeOf(o)}</p>
                </div>
                <Button small variant="ghost" onClick={() => skip(o)}>
                  Skip
                </Button>
                <Button small variant="soft" onClick={() => complete(o)}>
                  Done
                </Button>
              </li>
            ))}
            {current && next && (
              <li className="py-2">
                <p className="text-sm font-medium">{next.title}</p>
                <p className="text-muted text-xs">Up next · {timeOf(next)}</p>
              </li>
            )}
          </ul>
          {overdue.length > 4 && <p className="text-muted pt-1 text-xs">+{overdue.length - 4} more in Routine</p>}
        </Card>
      )}

      <Card className="flex items-center gap-4">
        <Ring percent={summary.percent} />
        <div>
          <h2 className="font-semibold">Today&apos;s progress</h2>
          <p className="text-muted text-sm">
            {summary.habits.filter((h) => h.applicable && h.done).length} of {summary.habits.filter((h) => h.applicable).length} habits ·{" "}
            {summary.mealsDone} of {summary.mealsTotal} meals
          </p>
        </div>
      </Card>

      <Link href="/workouts" className="block">
        <Card className="flex items-center gap-3">
          <span className="bg-accent-soft text-accent grid size-11 place-items-center rounded-xl">
            <Dumbbell />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-muted text-xs">Today&apos;s workout</p>
            <p className="truncate font-semibold">{summary.plan?.name ?? "No plan"}</p>
            <p className="text-muted text-xs">
              {summary.workoutDone
                ? "Completed"
                : summary.plan?.kind === "strength"
                  ? `${summary.exerciseDone} of ${summary.exerciseTotal} exercises done`
                  : "Take it easy today"}
            </p>
          </div>
          <ChevronRight className="text-muted" />
        </Card>
      </Link>

      <div className="grid grid-cols-2 gap-3">
        <Card>
          <Link href="/water" className="text-muted text-xs">
            Water ›
          </Link>
          <p className="text-xl font-bold tabular-nums">
            {(summary.waterMl / 1000).toFixed(2)}
            <span className="text-muted text-sm font-normal"> / {settings.waterGoalMl / 1000} L</span>
          </p>
          <div className="my-2">
            <ProgressBar value={summary.waterMl / settings.waterGoalMl} label="Water progress" />
          </div>
          <Button
            small
            variant="soft"
            className="w-full"
            onClick={() => {
              addWater(250);
              if (summary.waterMl >= settings.waterGoalMl) notify("You have already met today's goal. No need to push more.");
            }}
          >
            + 250 ml
          </Button>
        </Card>
        <Card>
          <Link href="/diet" className="text-muted flex items-center gap-1 text-xs">
            <Salad className="size-3.5" /> Meals ›
          </Link>
          <p className="text-xl font-bold tabular-nums">
            {summary.mealsDone}
            <span className="text-muted text-sm font-normal"> / {summary.mealsTotal}</span>
          </p>
          <div className="my-2">
            <ProgressBar value={summary.mealsTotal ? summary.mealsDone / summary.mealsTotal : 0} label="Meal completion" />
          </div>
          <p className="text-muted text-sm">
            Protein ~{summary.proteinG} / {settings.proteinGoalG} g
          </p>
        </Card>
      </div>

      <Card>
        <SectionTitle>
          <span className="flex items-center gap-2">
            <Footprints className="size-4" /> Steps and sleep
          </span>
        </SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-muted text-xs">
            Steps today (goal {settings.stepGoal.toLocaleString("en-IN")})
            <CommitInput
              type="number"
              inputMode="numeric"
              min={0}
              max={100000}
              className="text-ink mt-1"
              value={summary.daily?.steps?.toString() ?? ""}
              onCommit={(v) => void logDaily({ steps: numberOrNull(v) === null ? null : Math.round(Number(v)) })}
            />
          </label>
          <label className="text-muted text-xs">
            Sleep last night, hours
            <CommitInput
              type="number"
              inputMode="decimal"
              min={0}
              max={24}
              step="0.1"
              className="text-ink mt-1"
              value={summary.daily?.sleep_hours?.toString() ?? ""}
              onCommit={(v) => void logDaily({ sleep_hours: numberOrNull(v) === null ? null : Math.round(Number(v) * 10) / 10 })}
            />
          </label>
        </div>
        <div className="mt-3">
          <ProgressBar value={summary.steps / settings.stepGoal} label="Step progress" />
        </div>
      </Card>

      <Card>
        <SectionTitle>Daily habits</SectionTitle>
        <ul className="space-y-1">
          {summary.habits.map((h) => {
            const field = MANUAL[h.key];
            return (
              <li key={h.key} className="flex min-h-11 items-center gap-3">
                {field && h.applicable ? (
                  <Checkbox
                    checked={h.done}
                    label={h.label}
                    onChange={(on) => {
                      // A tick that comes from a workout or meal log cannot be cleared here.
                      if (!on && !summary.daily?.[field]) notify("This comes from your workout or meal log.");
                      else void logDaily({ [field]: on });
                    }}
                  />
                ) : (
                  <span
                    aria-hidden
                    className={cx("grid size-8 place-items-center rounded-full border-2", h.done ? "bg-accent border-accent text-accent-ink" : "border-line border-dashed")}
                  >
                    {h.done && <Check className="size-5" strokeWidth={3} />}
                  </span>
                )}
                <span className={cx("flex-1 text-sm", !h.applicable && "text-muted")}>{h.label}</span>
                <span className="text-muted text-xs">
                  {!h.applicable ? "Rest day" : h.done ? "Done" : field ? "" : "Auto"}
                </span>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}

function minutesLabel(epoch: number, timezone: string) {
  const { minutes } = localNow(timezone, new Date(epoch));
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}
