"use client";

import { Droplets, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useActions } from "@/components/actions";
import { useData } from "@/components/DataProvider";
import { Button, Card, Checkbox, CommitInput, cx, Field, IconButton, Input, inputClass, PageHeader, ProgressBar, Sheet, Tabs } from "@/components/ui";
import { daySummary } from "@/lib/day";
import { mealTotals } from "@/lib/food";
import { format12h } from "@/lib/time";
import type { FoodItem, Meal } from "@/lib/types";
import { uid } from "@/lib/uid";

const itemsKey = (items: FoodItem[]) => JSON.stringify(items.map((i) => i.name));

function ItemList({ items, calories }: { items: FoodItem[]; calories: boolean }) {
  return (
    <ul className="space-y-1 text-sm">
      {items.map((item, i) => (
        <li key={i} className="flex justify-between gap-3">
          <span>
            {item.name} <span className="text-muted">· {item.portion}</span>
          </span>
          <span className="text-muted shrink-0 tabular-nums">
            ~{item.protein_g} g{calories ? ` · ${item.kcal} kcal` : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}

function MealSheet({ meal, isNew, onClose }: { meal: Meal; isNew: boolean; onClose: () => void }) {
  const { data, save, remove } = useData();
  const reminder = data.reminders.find((r) => r.key === meal.slot);
  const [draft, setDraft] = useState(meal);
  const [time, setTime] = useState(reminder?.time ?? "16:00");

  const setItem = (index: number, patch: Partial<FoodItem>) =>
    setDraft((d) => ({ ...d, items: d.items.map((item, i) => (i === index ? { ...item, ...patch } : item)) }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const name = draft.name.trim() || "Meal";
    onClose();
    await save("meals", { ...draft, name });
    await save("reminders", reminder
      ? { ...reminder, time }
      : { id: uid(), key: draft.slot, title: name, message: `Time for ${name.toLowerCase()}.`, category: "meal", time, days: [1, 2, 3, 4, 5, 6, 7], enabled: true, interval_min: null, end_time: null });
  }

  return (
    <Sheet title={isNew ? "New meal" : `Edit ${meal.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-[1fr_8rem] gap-2">
          <Field label="Meal name">
            <Input value={draft.name} required maxLength={60} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </Field>
          <Field label="Time">
            <Input type="time" value={time} required onChange={(e) => setTime(e.target.value)} />
          </Field>
        </div>
        {draft.items.map((item, i) => (
          <fieldset key={i} className="border-line space-y-2 rounded-xl border p-3">
            <div className="flex items-end gap-1">
              <div className="min-w-0 flex-1">
                <Field label="Food">
                  <Input value={item.name} required maxLength={80} onChange={(e) => setItem(i, { name: e.target.value })} />
                </Field>
              </div>
              <IconButton label="Remove food" onClick={() => setDraft({ ...draft, items: draft.items.filter((_, j) => j !== i) })}>
                <Trash2 className="size-4" />
              </IconButton>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Portion">
                <Input value={item.portion} maxLength={40} onChange={(e) => setItem(i, { portion: e.target.value })} />
              </Field>
              <Field label="Protein g">
                <Input type="number" min={0} max={200} step="0.5" value={item.protein_g} onChange={(e) => setItem(i, { protein_g: Number(e.target.value) })} />
              </Field>
              <Field label="kcal">
                <Input type="number" min={0} max={3000} value={item.kcal} onChange={(e) => setItem(i, { kcal: Number(e.target.value) })} />
              </Field>
            </div>
          </fieldset>
        ))}
        <Button variant="soft" className="w-full" onClick={() => setDraft({ ...draft, items: [...draft.items, { name: "", portion: "", protein_g: 0, kcal: 0 }] })}>
          <Plus className="size-4" /> Add food
        </Button>

        <div>
          <p className="mb-1 text-sm font-semibold">Alternatives</p>
          {draft.alternatives.map((option, i) => (
            <div key={i} className="flex items-center justify-between text-sm">
              <span>{option.name}</span>
              <IconButton label={`Remove ${option.name}`} onClick={() => setDraft({ ...draft, alternatives: draft.alternatives.filter((_, j) => j !== i) })}>
                <Trash2 className="size-4" />
              </IconButton>
            </div>
          ))}
          <Button
            small
            variant="ghost"
            disabled={!draft.items.length}
            onClick={() => {
              const name = prompt("Name this alternative", draft.items.map((i) => i.name).filter(Boolean).join(" + "))?.trim();
              if (name) setDraft({ ...draft, alternatives: [...draft.alternatives, { name, items: draft.items }] });
            }}
          >
            Save current foods as an alternative
          </Button>
        </div>

        <div className="flex gap-2">
          {!isNew && (
            <Button
              variant="danger"
              onClick={() => {
                if (!confirm(`Delete ${meal.name}, its history and its reminder?`)) return;
                void remove("meals", meal.id);
                if (reminder) void remove("reminders", reminder.id);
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

export default function Diet() {
  const { data, settings, today, save } = useData();
  const { logMeal, logDaily } = useActions();
  const [tab, setTab] = useState<"today" | "plan">("today");
  const [editing, setEditing] = useState<{ meal: Meal; isNew: boolean } | null>(null);
  const summary = daySummary(data, settings, today.date);

  const meals = data.meals
    .map((meal) => ({ meal, time: data.reminders.find((r) => r.key === meal.slot)?.time }))
    .sort((a, b) => (a.time ?? "99").localeCompare(b.time ?? "99") || a.meal.sort - b.meal.sort);

  const planned = mealTotals(data.meals.flatMap((m) => m.items));

  return (
    <>
      <PageHeader
        title="Diet"
        subtitle="Vegetarian plan for steady fat loss and recovery"
        action={
          <Link href="/water" className="bg-accent-soft text-accent flex min-h-9 items-center gap-1 rounded-xl px-3 text-sm font-medium">
            <Droplets className="size-4" /> Water
          </Link>
        }
      />
      <Tabs tabs={[["today", "Today"], ["plan", "Edit plan"]]} value={tab} onChange={setTab} />

      {tab === "today" ? (
        <>
          <Card>
            <div className="flex items-baseline justify-between">
              <h2 className="font-semibold">Protein today</h2>
              <p className="text-sm tabular-nums">
                ~{summary.proteinG} / {settings.proteinGoalG} g
              </p>
            </div>
            <div className="my-2">
              <ProgressBar value={summary.proteinG / settings.proteinGoalG} label="Protein progress" />
            </div>
            {settings.showCalories && <p className="text-muted text-sm">About {summary.kcal} kcal logged. Estimates only.</p>}
            <label className="mt-2 flex min-h-11 items-center gap-3 text-sm">
              <Checkbox checked={Boolean(summary.daily?.protein_focus)} label="Protein-focused meals today" onChange={(protein_focus) => void logDaily({ protein_focus })} />
              I had a protein source with my main meals
            </label>
          </Card>

          {meals.map(({ meal, time }) => {
            const log = data.meal_logs.find((l) => l.meal_id === meal.id && l.date === today.date);
            const items = log?.items ?? meal.items;
            const options = [{ name: "Usual plan", items: meal.items }, ...meal.alternatives];
            const selected = options.findIndex((o) => itemsKey(o.items) === itemsKey(items));
            const totals = mealTotals(items);
            return (
              <Card key={meal.id}>
                <div className="mb-3 flex items-center gap-3">
                  <Checkbox checked={Boolean(log?.completed)} label={`${meal.name} eaten`} onChange={(completed) => void logMeal(meal, { completed, items })} />
                  <div className="flex-1">
                    <h2 className={cx("font-semibold", log?.completed && "text-muted line-through")}>{meal.name}</h2>
                    <p className="text-muted text-xs">
                      {time ? `${format12h(time)} · ` : ""}~{totals.protein_g} g protein
                      {settings.showCalories ? ` · ${totals.kcal} kcal` : ""}
                    </p>
                  </div>
                </div>
                <ItemList items={items} calories={settings.showCalories} />
                {meal.alternatives.length > 0 && (
                  <select
                    aria-label={`Choose an option for ${meal.name}`}
                    className={cx(inputClass, "mt-3")}
                    value={selected}
                    onChange={(e) => void logMeal(meal, { items: options[Number(e.target.value)].items })}
                  >
                    {selected < 0 && <option value={-1}>Earlier choice</option>}
                    {options.map((o, i) => (
                      <option key={i} value={i}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                )}
                <CommitInput
                  className="mt-2"
                  placeholder="Food notes"
                  aria-label={`Notes for ${meal.name}`}
                  maxLength={300}
                  value={log?.notes ?? ""}
                  onCommit={(notes) => void logMeal(meal, { notes, items })}
                />
              </Card>
            );
          })}
          <p className="text-muted px-1 text-xs">
            Protein and calories are approximate. Adjust portions to your hunger and training, and see a doctor or dietitian if you have a health condition.
          </p>
        </>
      ) : (
        <>
          <p className="text-muted text-sm">
            Usual plan total: ~{planned.protein_g} g protein{settings.showCalories ? `, ${planned.kcal} kcal` : ""}
          </p>
          {meals.map(({ meal, time }) => (
            <Card key={meal.id}>
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <h2 className="font-semibold">{meal.name}</h2>
                  <p className="text-muted text-xs">{time ? format12h(time) : "No reminder"}</p>
                </div>
                <IconButton label={`Edit ${meal.name}`} onClick={() => setEditing({ meal, isNew: false })}>
                  <Pencil className="size-4" />
                </IconButton>
              </div>
              <ItemList items={meal.items} calories={settings.showCalories} />
              {meal.alternatives.length > 0 && (
                <p className="text-muted mt-2 text-xs">Or: {meal.alternatives.map((a) => a.name).join(" · ")}</p>
              )}
            </Card>
          ))}
          <Button
            variant="soft"
            className="w-full"
            onClick={() => {
              const id = uid();
              setEditing({ isNew: true, meal: { id, slot: `custom-${id}`, name: "", items: [], alternatives: [], sort: data.meals.length } });
            }}
          >
            <Plus className="size-4" /> Add meal
          </Button>
          <label className="flex min-h-11 items-center justify-between text-sm">
            Show calorie estimates
            <input type="checkbox" className="accent-accent size-5" checked={settings.showCalories} onChange={(e) => void save("profiles", { ...data.profiles[0], settings: { ...settings, showCalories: e.target.checked } })} />
          </label>
        </>
      )}
      {editing && <MealSheet {...editing} onClose={() => setEditing(null)} />}
    </>
  );
}
