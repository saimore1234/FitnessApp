"use client";

import { Info, Timer } from "lucide-react";
import { useEffect, useState } from "react";
import { useActions } from "@/components/actions";
import { useData } from "@/components/DataProvider";
import { ExerciseArt } from "@/components/ExerciseArt";
import { Button, Card, Checkbox, CommitInput, Empty, Field, inputClass, numberOrNull, ProgressBar } from "@/components/ui";
import { formatDate, WEEKDAYS_LONG } from "@/lib/time";
import type { Entry, Exercise, WorkoutSession } from "@/lib/types";

export const clock = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, "0");
  return `${h ? `${h}:` : ""}${mm}:${String(s % 60).padStart(2, "0")}`;
};

/** Ticks once a second while enabled. Elapsed time comes from timestamps, so it survives reloads. */
function useSeconds(enabled: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [enabled]);
  return now;
}

export function SessionView() {
  const { data, today, save, remove, notify } = useData();
  const { newSession } = useActions();
  const session = data.workout_sessions.find((s) => s.date === today.date);
  const [picked, setPicked] = useState(today.weekday);
  const [rest, setRest] = useState<{ until: number; name: string } | null>(null);
  const weekday = session?.weekday ?? picked;
  const plan = data.workout_days.find((d) => d.weekday === weekday);
  const running = Boolean(session?.started_at && !session.completed);
  const now = useSeconds(running || rest !== null);

  const restLeft = rest ? (rest.until - now) / 1000 : 0;
  useEffect(() => {
    if (!rest) return;
    const timer = setTimeout(() => {
      navigator.vibrate?.([200, 100, 200]);
      setRest(null);
    }, Math.max(0, rest.until - Date.now()));
    return () => clearTimeout(timer);
  }, [rest]);

  if (!plan) return <Empty>No workout is planned.</Empty>;

  const update = (patch: Partial<WorkoutSession>) =>
    void save("workout_sessions", { ...(session ?? newSession(weekday)), ...patch });

  const entryFor = (e: Exercise): Entry =>
    session?.entries.find((x) => x.exercise_id === e.id) ?? {
      exercise_id: e.id,
      name: e.name,
      sets: e.sets,
      reps: e.reps,
      done: false,
      weight_kg: null,
      notes: "",
    };

  const setEntry = (e: Exercise, patch: Partial<Entry>) => {
    const base = session ?? newSession(weekday);
    const exists = base.entries.some((x) => x.exercise_id === e.id);
    const entries = exists
      ? base.entries.map((x) => (x.exercise_id === e.id ? { ...x, ...patch } : x))
      : [...base.entries, { ...entryFor(e), ...patch }];
    void save("workout_sessions", { ...base, entries });
  };

  const lastWeight = (name: string) => {
    const past = data.workout_sessions
      .filter((s) => s.date < today.date)
      .sort((a, b) => b.date.localeCompare(a.date));
    for (const s of past) {
      const hit = s.entries.find((e) => e.name === name && e.weight_kg !== null);
      if (hit) return { weight: hit.weight_kg, date: s.date };
    }
    return null;
  };

  const doneCount = plan.exercises.filter((e) => entryFor(e).done).length;
  const elapsed = session?.completed
    ? session.duration_sec
    : session?.started_at
      ? (now - Date.parse(session.started_at)) / 1000
      : 0;

  function finish() {
    const base = session ?? newSession(weekday);
    const remaining = plan!.exercises.length - plan!.exercises.filter((e) => entryFor(e).done).length;
    if (remaining > 0 && !confirm(`${remaining} exercise(s) are not ticked. Finish anyway?`)) return;
    const finished = new Date();
    // A session left open overnight is capped at four hours.
    const duration = base.started_at ? Math.min(14400, Math.max(0, Math.round((finished.getTime() - Date.parse(base.started_at)) / 1000))) : 0;
    update({ completed: true, finished_at: finished.toISOString(), duration_sec: duration });
    notify("Workout saved to your history. Well done.");
  }

  return (
    <>
      {!session && (
        <Field label="Workout">
          <select className={inputClass} value={picked} onChange={(e) => setPicked(Number(e.target.value))}>
            {[...data.workout_days]
              .sort((a, b) => a.weekday - b.weekday)
              .map((d) => (
                <option key={d.weekday} value={d.weekday}>
                  {WEEKDAYS_LONG[d.weekday - 1]}: {d.name}
                  {d.weekday === today.weekday ? " (today)" : ""}
                </option>
              ))}
          </select>
        </Field>
      )}

      <Card>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">{plan.name}</h2>
            <p className="text-muted text-sm">
              {doneCount} of {plan.exercises.length} done
              {session?.completed ? " · Completed" : ""}
            </p>
          </div>
          <p className="font-mono text-2xl tabular-nums" aria-label="Workout timer">
            {clock(elapsed)}
          </p>
        </div>
        <div className="my-3">
          <ProgressBar value={plan.exercises.length ? doneCount / plan.exercises.length : 0} label="Exercises completed" />
        </div>
        {!session ? (
          <Button className="w-full" onClick={() => update({})}>
            Start workout
          </Button>
        ) : session.completed ? (
          <Button variant="ghost" className="w-full" onClick={() => update({ completed: false, finished_at: null })}>
            Reopen workout
          </Button>
        ) : (
          <div className="flex gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                if (confirm("Discard today's workout log?")) void remove("workout_sessions", session.id);
              }}
            >
              Discard
            </Button>
            <Button className="flex-1" onClick={finish}>
              Finish workout
            </Button>
          </div>
        )}
      </Card>

      {plan.exercises.map((e, i) => {
        const entry = entryFor(e);
        const last = lastWeight(e.name);
        const newGroup = plan.exercises[i - 1]?.group !== e.group;
        return (
          <div key={e.id} className="space-y-2">
            {newGroup && <h3 className="text-muted pt-1 text-xs font-semibold tracking-wide uppercase">{e.group}</h3>}
            <Card className={entry.done ? "opacity-75" : undefined}>
              <div className="flex gap-3">
                <ExerciseArt exercise={e} className="h-16 w-20 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="leading-snug font-semibold">{e.name}</p>
                  <p className="text-muted text-sm">
                    {e.sets} × {e.reps}
                    {e.rest_sec ? ` · rest ${e.rest_sec}s` : ""}
                  </p>
                </div>
                <Checkbox checked={entry.done} label={`${e.name} done`} onChange={(done) => setEntry(e, { done })} />
              </div>
              <div className="mt-3 grid grid-cols-[6rem_1fr] gap-2">
                <CommitInput
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={500}
                  step="0.5"
                  placeholder="kg"
                  aria-label={`Weight used for ${e.name} in kilograms`}
                  value={entry.weight_kg?.toString() ?? ""}
                  onCommit={(v) => setEntry(e, { weight_kg: numberOrNull(v) })}
                />
                <CommitInput
                  placeholder="Notes"
                  maxLength={300}
                  aria-label={`Notes for ${e.name}`}
                  value={entry.notes}
                  onCommit={(notes) => setEntry(e, { notes })}
                />
              </div>
              {last && (
                <p className="text-muted mt-1 text-xs">
                  Last time: {last.weight} kg on {formatDate(last.date)}
                </p>
              )}
              <div className="mt-2 flex items-start justify-between gap-2">
                <details className="min-w-0 flex-1 text-sm">
                  <summary className="text-accent flex min-h-9 cursor-pointer items-center gap-1 font-medium">
                    <Info className="size-4" /> Correct form
                  </summary>
                  <p className="text-muted pt-1">{e.instructions || "No instructions added."}</p>
                </details>
                {e.rest_sec > 0 && (
                  <Button small variant="soft" onClick={() => setRest({ until: Date.now() + e.rest_sec * 1000, name: e.name })}>
                    <Timer className="size-4" /> Rest
                  </Button>
                )}
              </div>
            </Card>
          </div>
        );
      })}

      {plan.cardio_min > 0 && (
        <Card className="flex items-center gap-3">
          <div className="flex-1">
            <h3 className="font-semibold">Cardio</h3>
            <p className="text-muted text-sm">{plan.cardio_note || `${plan.cardio_min} minutes`}</p>
          </div>
          <Checkbox checked={session?.cardio_done ?? false} label="Cardio done" onChange={(cardio_done) => update({ cardio_done })} />
        </Card>
      )}

      {rest && restLeft > 0 && (
        <div className="bg-ink text-bg fixed inset-x-4 bottom-24 z-40 mx-auto flex max-w-md items-center justify-between rounded-2xl px-4 py-3 shadow-lg" role="timer">
          <span className="min-w-0 truncate text-sm">Rest after {rest.name}</span>
          <span className="flex items-center gap-3">
            <span className="font-mono text-xl tabular-nums">{clock(Math.ceil(restLeft))}</span>
            <button type="button" className="text-sm underline" onClick={() => setRest(null)}>
              Skip
            </button>
          </span>
        </div>
      )}
    </>
  );
}
