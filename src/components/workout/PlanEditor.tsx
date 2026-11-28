"use client";

import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useData } from "@/components/DataProvider";
import { ExerciseArt } from "@/components/ExerciseArt";
import { Button, Card, CommitInput, Field, IconButton, Input, inputClass, Sheet } from "@/components/ui";
import { LIBRARY } from "@/lib/exercises";
import { WEEKDAYS_LONG } from "@/lib/time";
import type { DayKind, Exercise, WorkoutDay } from "@/lib/types";
import { uid } from "@/lib/uid";

const blank = (): Exercise => ({
  id: uid(),
  ref: null,
  name: "",
  group: "Other",
  sets: 3,
  reps: "10",
  rest_sec: 60,
  instructions: "",
  image_url: null,
});

function ExerciseSheet({ exercise, onSave, onClose }: { exercise: Exercise; onSave: (e: Exercise) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(exercise);
  const set = (patch: Partial<Exercise>) => setDraft((d) => ({ ...d, ...patch }));

  function submit(event: FormEvent) {
    event.preventDefault();
    onSave({ ...draft, name: draft.name.trim() || "Exercise" });
    onClose();
  }

  return (
    <Sheet title="Exercise" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Start from the library">
          <select
            className={inputClass}
            value={draft.ref ?? ""}
            onChange={(e) => {
              const info = LIBRARY[e.target.value];
              set(info ? { ref: e.target.value, name: info.name, group: info.group, instructions: info.instructions } : { ref: null });
            }}
          >
            <option value="">Custom exercise</option>
            {Object.entries(LIBRARY).map(([key, info]) => (
              <option key={key} value={key}>
                {info.group}: {info.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Name">
          <Input value={draft.name} required maxLength={80} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Muscle group">
          <Input value={draft.group} maxLength={40} onChange={(e) => set({ group: e.target.value })} />
        </Field>
        <div className="grid grid-cols-3 gap-2">
          <Field label="Sets">
            <Input type="number" min={1} max={10} required value={draft.sets} onChange={(e) => set({ sets: Number(e.target.value) })} />
          </Field>
          <Field label="Reps">
            <Input value={draft.reps} required maxLength={20} onChange={(e) => set({ reps: e.target.value })} />
          </Field>
          <Field label="Rest (sec)">
            <Input type="number" min={0} max={600} required value={draft.rest_sec} onChange={(e) => set({ rest_sec: Number(e.target.value) })} />
          </Field>
        </div>
        <Field label="Form instructions">
          <textarea className={`${inputClass} py-2`} rows={4} maxLength={800} value={draft.instructions} onChange={(e) => set({ instructions: e.target.value })} />
        </Field>
        <Field label="Image link (optional, https)">
          <Input type="url" pattern="https://.*" value={draft.image_url ?? ""} onChange={(e) => set({ image_url: e.target.value || null })} />
        </Field>
        <Button type="submit" className="w-full">
          Save
        </Button>
      </form>
    </Sheet>
  );
}

export function PlanEditor() {
  const { data, save, today } = useData();
  const [open, setOpen] = useState<number | null>(today.weekday);
  const [editing, setEditing] = useState<{ day: WorkoutDay; exercise: Exercise } | null>(null);
  const days = [...data.workout_days].sort((a, b) => a.weekday - b.weekday);

  const update = (day: WorkoutDay, patch: Partial<WorkoutDay>) => void save("workout_days", { ...day, ...patch });

  function move(day: WorkoutDay, index: number, by: number) {
    const exercises = [...day.exercises];
    const [item] = exercises.splice(index, 1);
    exercises.splice(index + by, 0, item);
    update(day, { exercises });
  }

  /** Swaps the contents of two weekdays; the weekday rows themselves stay put. */
  function swap(a: WorkoutDay, weekday: number) {
    const b = days.find((d) => d.weekday === weekday);
    if (!b) return;
    void save("workout_days", [
      { ...b, id: a.id, weekday: a.weekday },
      { ...a, id: b.id, weekday: b.weekday },
    ]);
  }

  return (
    <>
      {days.map((day) => (
        <Card key={day.weekday}>
          <button type="button" className="flex w-full items-center justify-between text-left" aria-expanded={open === day.weekday} onClick={() => setOpen(open === day.weekday ? null : day.weekday)}>
            <span>
              <span className="text-muted block text-xs">{WEEKDAYS_LONG[day.weekday - 1]}</span>
              <span className="font-semibold">{day.name}</span>
            </span>
            <span className="text-muted text-sm">{day.exercises.length} exercises</span>
          </button>

          {open === day.weekday && (
            <div className="rise mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <Field label="Name">
                  <CommitInput value={day.name} required maxLength={60} onCommit={(name) => update(day, { name })} />
                </Field>
                <Field label="Type">
                  <select className={inputClass} value={day.kind} onChange={(e) => update(day, { kind: e.target.value as DayKind })}>
                    <option value="strength">Strength</option>
                    <option value="recovery">Recovery</option>
                    <option value="rest">Rest</option>
                  </select>
                </Field>
              </div>
              <Field label="Swap this workout with">
                <select className={inputClass} value="" onChange={(e) => e.target.value && swap(day, Number(e.target.value))}>
                  <option value="">Choose a day</option>
                  {days
                    .filter((d) => d.weekday !== day.weekday)
                    .map((d) => (
                      <option key={d.weekday} value={d.weekday}>
                        {WEEKDAYS_LONG[d.weekday - 1]}: {d.name}
                      </option>
                    ))}
                </select>
              </Field>

              <ul className="divide-line divide-y">
                {day.exercises.map((e, i) => (
                  <li key={e.id} className="flex items-center gap-2 py-2">
                    <ExerciseArt exercise={e} className="h-10 w-12 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug font-medium">{e.name}</p>
                      <p className="text-muted text-xs">
                        {e.sets} × {e.reps}
                      </p>
                    </div>
                    <div className="flex">
                      <IconButton label={`Move ${e.name} up`} className="size-8!" disabled={i === 0} onClick={() => move(day, i, -1)}>
                        <ArrowUp className="size-4" />
                      </IconButton>
                      <IconButton label={`Move ${e.name} down`} className="size-8!" disabled={i === day.exercises.length - 1} onClick={() => move(day, i, 1)}>
                        <ArrowDown className="size-4" />
                      </IconButton>
                      <IconButton label={`Edit ${e.name}`} className="size-8!" onClick={() => setEditing({ day, exercise: e })}>
                        <Pencil className="size-4" />
                      </IconButton>
                      <IconButton
                        label={`Remove ${e.name}`}
                        className="size-8!"
                        onClick={() => {
                          if (confirm(`Remove ${e.name}?`)) update(day, { exercises: day.exercises.filter((x) => x.id !== e.id) });
                        }}
                      >
                        <Trash2 className="size-4" />
                      </IconButton>
                    </div>
                  </li>
                ))}
              </ul>
              <Button variant="soft" className="w-full" onClick={() => setEditing({ day, exercise: blank() })}>
                <Plus className="size-4" /> Add exercise
              </Button>
              <div className="grid grid-cols-[7rem_1fr] gap-2">
                <Field label="Cardio (min)">
                  <CommitInput
                    type="number"
                    min={0}
                    max={180}
                    required
                    value={String(day.cardio_min)}
                    onCommit={(v) => update(day, { cardio_min: Math.round(Number(v)) })}
                  />
                </Field>
                <Field label="Cardio note">
                  <CommitInput value={day.cardio_note} maxLength={200} onCommit={(cardio_note) => update(day, { cardio_note })} />
                </Field>
              </div>
            </div>
          )}
        </Card>
      ))}

      {editing && (
        <ExerciseSheet
          exercise={editing.exercise}
          onClose={() => setEditing(null)}
          onSave={(exercise) => {
            const day = data.workout_days.find((d) => d.weekday === editing.day.weekday)!;
            const exists = day.exercises.some((x) => x.id === exercise.id);
            update(day, {
              exercises: exists ? day.exercises.map((x) => (x.id === exercise.id ? exercise : x)) : [...day.exercises, exercise],
            });
          }}
        />
      )}
    </>
  );
}
