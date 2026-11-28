"use client";

import { Check, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { TimeChart } from "@/components/Charts";
import { useData } from "@/components/DataProvider";
import { Photos } from "@/components/progress/Photos";
import { Button, Card, cx, Empty, Field, IconButton, Input, numberOrNull, PageHeader, ProgressBar, SectionTitle, Tabs } from "@/components/ui";
import { daySummary, gymAttendance, JOURNEY_DAYS, journeyDay, recentDates } from "@/lib/day";
import { addDays, formatDate, WEEKDAYS, weekdayOf } from "@/lib/time";
import type { Measurement } from "@/lib/types";
import { uid } from "@/lib/uid";

type Tab = "overview" | "body" | "photos";

const FIELDS = [
  ["weight_kg", "Weight (kg)", 20, 400],
  ["waist_cm", "Waist (cm)", 30, 300],
  ["chest_cm", "Chest (cm)", 30, 300],
  ["hips_cm", "Hips (cm)", 30, 300],
  ["arm_cm", "Arm (cm)", 10, 100],
  ["thigh_cm", "Thigh (cm)", 20, 150],
] as const;

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Card className="p-3!">
      <p className="text-muted text-xs">{label}</p>
      <p className="text-xl font-bold">{value}</p>
      {note && <p className="text-muted text-xs">{note}</p>}
    </Card>
  );
}

function Overview() {
  const { data, settings, today } = useData();
  const day = journeyDay(settings, today.date);
  const end = addDays(settings.journeyStart, JOURNEY_DAYS - 1);
  const to = today.date < end ? today.date : end;
  const attendance = gymAttendance(data, settings.journeyStart, to);

  const measured = [...data.measurements].sort((a, b) => a.date.localeCompare(b.date));
  const weights = measured.filter((m) => m.weight_kg !== null);
  const waists = measured.filter((m) => m.waist_cm !== null);
  const start = settings.startWeightKg ?? weights[0]?.weight_kg ?? null;
  const current = weights.at(-1)?.weight_kg ?? null;
  const change = start !== null && current !== null ? Math.round((current - start) * 10) / 10 : null;
  const startWaist = settings.startWaistCm ?? waists[0]?.waist_cm ?? null;
  const waist = waists.at(-1)?.waist_cm ?? null;

  const week = recentDates(today.date, 7);
  const summaries = week.map((date) => ({ date, ...daySummary(data, settings, date) }));
  const month = recentDates(today.date, 30, settings.journeyStart);

  return (
    <>
      <Card>
        <SectionTitle aside={`Ends ${formatDate(end)}`}>
          {day < 1 ? "Journey not started" : day > JOURNEY_DAYS ? "90-day journey complete" : `Day ${day} of ${JOURNEY_DAYS}`}
        </SectionTitle>
        <ProgressBar value={day / JOURNEY_DAYS} label="Journey progress" />
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Stat label="Starting weight" value={start !== null ? `${start} kg` : "–"} />
        <Stat
          label="Current weight"
          value={current !== null ? `${current} kg` : "–"}
          note={change !== null ? `${change > 0 ? "+" : ""}${change} kg since start` : "Log it under Body"}
        />
        <Stat label="Waist" value={waist !== null ? `${waist} cm` : "–"} note={startWaist !== null ? `Started at ${startWaist} cm` : undefined} />
        <Stat label="Goal weight" value={settings.goalWeightKg !== null ? `${settings.goalWeightKg} kg` : "–"} />
        <Stat label="Gym attendance" value={`${attendance.attended} / ${attendance.planned}`} note="Sessions done / planned" />
        <Stat
          label="Workouts this week"
          value={String(summaries.filter((s) => s.workoutDone).length)}
          note="Last 7 days"
        />
      </div>

      <Card>
        <SectionTitle aside="Last 7 days">Weekly consistency</SectionTitle>
        <table className="w-full text-center text-xs">
          <thead>
            <tr className="text-muted">
              <th className="text-left font-medium">Habit</th>
              {week.map((d) => (
                <th key={d} className={cx("font-medium", d === today.date && "text-ink")}>
                  {WEEKDAYS[weekdayOf(d) - 1].slice(0, 2)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {summaries[0].habits.map((habit, i) => (
              <tr key={habit.key} className="border-line border-t">
                <th className="py-2 text-left font-normal capitalize">{habit.key}</th>
                {summaries.map((s) => {
                  const h = s.habits[i];
                  const before = s.date < settings.journeyStart;
                  const label = before ? "before the journey" : !h.applicable ? "not scheduled" : h.done ? "done" : "not done";
                  return (
                    <td key={s.date} aria-label={`${h.label} ${formatDate(s.date)}: ${label}`}>
                      <span
                        className={cx(
                          "mx-auto grid size-6 place-items-center rounded-md",
                          h.done && h.applicable && !before ? "bg-accent text-accent-ink" : h.applicable && !before ? "bg-card-2" : "text-muted",
                        )}
                      >
                        {before || !h.applicable ? "–" : h.done ? <Check className="size-4" /> : ""}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="space-y-6">
        <TimeChart title="Weight" unit="kg" points={weights.map((m) => ({ date: m.date, value: Number(m.weight_kg) }))} goal={settings.goalWeightKg} />
        <TimeChart title="Waist" unit="cm" points={waists.map((m) => ({ date: m.date, value: Number(m.waist_cm) }))} />
        <TimeChart
          title="Steps"
          unit="steps"
          type="bar"
          goal={settings.stepGoal}
          points={month.map((date) => ({ date, value: data.daily_logs.find((l) => l.date === date)?.steps ?? null }))}
        />
        <TimeChart
          title="Daily progress"
          unit="%"
          type="bar"
          points={month.map((date) => ({ date, value: daySummary(data, settings, date).percent }))}
        />
      </Card>
    </>
  );
}

function Body() {
  const { data, today, save, remove, notify } = useData();
  const [date, setDate] = useState(today.date);
  const existing = data.measurements.find((m) => m.date === date);
  const rows = [...data.measurements].sort((a, b) => b.date.localeCompare(a.date));

  // Latest entry of each month, newest first.
  const monthly = rows.filter((m, i) => rows.findIndex((x) => x.date.slice(0, 7) === m.date.slice(0, 7)) === i);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries(FIELDS.map(([key]) => [key, numberOrNull(String(form.get(key) ?? ""))]));
    if (Object.values(values).every((v) => v === null)) return notify("Enter at least one measurement.");
    void save("measurements", {
      id: existing?.id ?? uid(),
      date,
      notes: String(form.get("notes") ?? ""),
      ...values,
    } as Measurement);
    notify("Measurements saved.");
  }

  const line = (m: Measurement) =>
    FIELDS.filter(([key]) => m[key] !== null)
      .map(([key, label]) => `${label.split(" ")[0]} ${m[key]}`)
      .join(" · ");

  return (
    <>
      <Card>
        <SectionTitle>Log measurements</SectionTitle>
        <form key={`${date}-${existing?.id ?? "new"}`} onSubmit={submit} className="space-y-3">
          <Field label="Date">
            <Input type="date" value={date} max={today.date} required onChange={(e) => setDate(e.target.value || today.date)} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            {FIELDS.map(([key, label, min, max]) => (
              <Field key={key} label={label}>
                <Input name={key} type="number" inputMode="decimal" min={min} max={max} step="0.1" defaultValue={existing?.[key] ?? ""} />
              </Field>
            ))}
          </div>
          <Field label="Notes">
            <Input name="notes" maxLength={300} defaultValue={existing?.notes ?? ""} />
          </Field>
          <Button type="submit" className="w-full">
            {existing ? "Update" : "Save"}
          </Button>
        </form>
        <p className="text-muted mt-2 text-xs">Weigh in the morning, and compare weekly trends rather than single days.</p>
      </Card>

      <Card>
        <SectionTitle>Monthly measurements</SectionTitle>
        {!monthly.length && <Empty>No measurements yet.</Empty>}
        <ul className="divide-line divide-y">
          {monthly.map((m) => (
            <li key={m.id} className="py-2 text-sm">
              <p className="font-medium">{formatDate(m.date, { month: "long", year: "numeric" })}</p>
              <p className="text-muted">{line(m)}</p>
            </li>
          ))}
        </ul>
      </Card>

      {rows.length > 0 && (
        <Card>
          <SectionTitle>All entries</SectionTitle>
          <ul className="divide-line divide-y">
            {rows.map((m) => (
              <li key={m.id} className="flex items-center gap-2 py-1 text-sm">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setDate(m.date)}>
                  <span className="font-medium">{formatDate(m.date)}</span>
                  <span className="text-muted block">{line(m)}</span>
                </button>
                <IconButton
                  label={`Delete entry from ${formatDate(m.date)}`}
                  onClick={() => {
                    if (confirm("Delete this entry?")) void remove("measurements", m.id);
                  }}
                >
                  <Trash2 className="size-4" />
                </IconButton>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

export default function Progress() {
  const [tab, setTab] = useState<Tab>("overview");
  return (
    <>
      <PageHeader title="Progress" subtitle="Your 90-day journey" />
      <Tabs tabs={[["overview", "Overview"], ["body", "Body"], ["photos", "Photos"]]} value={tab} onChange={setTab} />
      {tab === "overview" ? <Overview /> : tab === "body" ? <Body /> : <Photos />}
    </>
  );
}
