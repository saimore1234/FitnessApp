"use client";

import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useActions } from "@/components/actions";
import { TimeChart } from "@/components/Charts";
import { useData } from "@/components/DataProvider";
import { Button, Card, CommitInput, Empty, Field, IconButton, Input, inputClass, PageHeader, Ring, SectionTitle, Toggle } from "@/components/ui";
import { recentDates } from "@/lib/day";
import { format12h, fromMinutes, localNow } from "@/lib/time";
import type { Reminder } from "@/lib/types";
import { uid } from "@/lib/uid";

export default function Water() {
  const { data, settings, today, remove, save, saveSettings } = useData();
  const { addWater } = useActions();
  const [custom, setCustom] = useState("");

  const entries = data.water_logs
    .filter((l) => l.date === today.date)
    .sort((a, b) => b.logged_at.localeCompare(a.logged_at));
  const total = entries.reduce((s, l) => s + l.amount_ml, 0);
  const goal = settings.waterGoalMl;

  const history = recentDates(today.date, 14).map((date) => {
    const logs = data.water_logs.filter((l) => l.date === date);
    return { date, value: logs.length ? logs.reduce((s, l) => s + l.amount_ml, 0) : null };
  });

  const interval: Reminder = data.reminders.find((r) => r.key === "water_interval") ?? {
    id: uid(),
    key: "water_interval",
    title: "Hydration check",
    message: "A few sips of water.",
    category: "water",
    time: "09:00",
    days: [1, 2, 3, 4, 5, 6, 7],
    enabled: false,
    interval_min: 120,
    end_time: "19:00",
  };
  const updateInterval = (patch: Partial<Reminder>) => {
    const next = { ...interval, ...patch };
    if (next.end_time! <= next.time) return;
    void save("reminders", next);
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    addWater(Number(custom));
    setCustom("");
  }

  return (
    <>
      <PageHeader title="Water" subtitle="Steady sips through the day" />
      <Card className="flex flex-col items-center gap-3 text-center">
        <Ring percent={Math.round((total / goal) * 100)} size={160}>
          <span className="text-2xl tabular-nums">
            {total}
            <span className="text-muted block text-sm font-normal">of {goal} ml</span>
          </span>
        </Ring>
        <p className="text-muted text-sm" aria-live="polite">
          {total >= goal + 1000
            ? "You are well past your target. Please do not force more water."
            : total >= goal
              ? "Goal reached. Drink only if you are thirsty."
              : `${goal - total} ml to go. Spread it out.`}
        </p>
        <div className="grid w-full grid-cols-2 gap-2">
          <Button onClick={() => addWater(250)}>+ 250 ml</Button>
          <Button onClick={() => addWater(500)}>+ 500 ml</Button>
        </div>
        <form onSubmit={submit} className="flex w-full gap-2">
          <Input type="number" inputMode="numeric" min={1} max={2000} required placeholder="Other amount in ml" aria-label="Other amount in ml" value={custom} onChange={(e) => setCustom(e.target.value)} />
          <Button type="submit" variant="soft">
            Add
          </Button>
        </form>
      </Card>

      <Card>
        <SectionTitle>Today&apos;s intake</SectionTitle>
        {!entries.length && <Empty>Nothing logged yet.</Empty>}
        <ul className="divide-line divide-y">
          {entries.map((l) => (
            <li key={l.id} className="flex items-center justify-between text-sm">
              <span className="tabular-nums">{l.amount_ml} ml</span>
              <span className="text-muted ml-auto">
                {format12h(fromMinutes(localNow(settings.timezone, new Date(l.logged_at)).minutes))}
              </span>
              <IconButton label={`Remove ${l.amount_ml} ml entry`} onClick={() => void remove("water_logs", l.id)}>
                <Trash2 className="size-4" />
              </IconButton>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <TimeChart title="Water, last 14 days" unit="ml" type="bar" goal={goal} points={history} />
      </Card>

      <Card className="space-y-3">
        <SectionTitle>Target and reminders</SectionTitle>
        <Field label="Daily target in ml (1500 to 4000)">
          <CommitInput type="number" min={1500} max={4000} step={50} required value={String(goal)} onCommit={(v) => void saveSettings({ waterGoalMl: Number(v) })} />
        </Field>
        <p className="text-muted text-xs">Needs vary with heat, sweat and health. If a doctor has limited your fluids, follow their advice.</p>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Interval reminders</span>
          <Toggle label="Interval water reminders" checked={interval.enabled} onChange={(enabled) => updateInterval({ enabled })} />
        </div>
        {interval.enabled && (
          <div className="grid grid-cols-3 gap-2">
            <Field label="Every">
              <select className={inputClass} value={interval.interval_min ?? 120} onChange={(e) => updateInterval({ interval_min: Number(e.target.value) })}>
                {[60, 90, 120, 180, 240].map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </select>
            </Field>
            <Field label="From">
              <CommitInput type="time" required value={interval.time} onCommit={(time) => updateInterval({ time })} />
            </Field>
            <Field label="Until">
              <CommitInput type="time" required value={interval.end_time ?? "19:00"} onCommit={(end_time) => updateInterval({ end_time })} />
            </Field>
          </div>
        )}
        <p className="text-muted text-xs">Water reminders stop for the day once you reach your target.</p>
      </Card>
    </>
  );
}
