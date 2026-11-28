"use client";

import { useState, type FormEvent } from "react";
import type { Category, Reminder } from "@/lib/types";
import { toMinutes } from "@/lib/time";
import { useData } from "./DataProvider";
import { Button, DayPicker, Field, Input, inputClass, Sheet, Toggle } from "./ui";

const CATEGORIES: [Category, string][] = [
  ["wake", "Wake up"],
  ["meal", "Meal"],
  ["water", "Water"],
  ["gym", "Gym"],
  ["cardio", "Cardio"],
  ["walk", "Walk"],
  ["sleep", "Sleep"],
  ["custom", "Other"],
];

export function ReminderEditor({ reminder, isNew, onClose }: { reminder: Reminder; isNew: boolean; onClose: () => void }) {
  const { save, remove, notify } = useData();
  const [draft, setDraft] = useState(reminder);
  const set = (patch: Partial<Reminder>) => setDraft((d) => ({ ...d, ...patch }));

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.days.length) return notify("Pick at least one day.");
    if (draft.interval_min && (!draft.end_time || toMinutes(draft.end_time) <= toMinutes(draft.time))) {
      return notify("The repeat end time must be after the start time.");
    }
    void save("reminders", { ...draft, title: draft.title.trim() || "Reminder" });
    onClose();
  }

  return (
    <Sheet title={isNew ? "New reminder" : "Edit reminder"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Title">
          <Input value={draft.title} maxLength={120} required onChange={(e) => set({ title: e.target.value })} />
        </Field>
        <Field label="Message">
          <Input value={draft.message} maxLength={300} onChange={(e) => set({ message: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={draft.interval_min ? "First time" : "Time"}>
            <Input type="time" value={draft.time} required onChange={(e) => set({ time: e.target.value })} />
          </Field>
          <Field label="Type">
            <select className={inputClass} value={draft.category} onChange={(e) => set({ category: e.target.value as Category })}>
              {CATEGORIES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Repeat on">
          <DayPicker value={draft.days} onChange={(days) => set({ days })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Repeat during the day">
            <select
              className={inputClass}
              value={draft.interval_min ?? ""}
              onChange={(e) => {
                const value = e.target.value ? Number(e.target.value) : null;
                set({ interval_min: value, end_time: value ? (draft.end_time ?? "19:00") : null });
              }}
            >
              <option value="">Once</option>
              {[60, 90, 120, 180, 240].map((m) => (
                <option key={m} value={m}>
                  Every {m} min
                </option>
              ))}
            </select>
          </Field>
          {draft.interval_min && (
            <Field label="Until">
              <Input type="time" value={draft.end_time ?? ""} required onChange={(e) => set({ end_time: e.target.value })} />
            </Field>
          )}
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Enabled</span>
          <Toggle label="Enabled" checked={draft.enabled} onChange={(enabled) => set({ enabled })} />
        </div>
        <div className="flex gap-2">
          {!isNew && (
            <Button
              variant="danger"
              onClick={() => {
                if (!confirm(`Delete "${reminder.title}"?`)) return;
                void remove("reminders", reminder.id);
                onClose();
              }}
            >
              Delete
            </Button>
          )}
          <Button type="submit" className="flex-1">
            Save
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
