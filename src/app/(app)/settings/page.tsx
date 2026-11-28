"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { applyTheme, useData } from "@/components/DataProvider";
import { NotificationSetup } from "@/components/NotificationSetup";
import { Button, Card, CommitInput, DayPicker, Field, inputClass, numberOrNull, PageHeader, SectionTitle, Tabs, Toggle } from "@/components/ui";
import { isValidTimeZone } from "@/lib/time";
import type { Settings, Theme } from "@/lib/types";

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <SectionTitle>{title}</SectionTitle>
      <div className="space-y-3">{children}</div>
    </Card>
  );
}

export default function SettingsPage() {
  const { data, settings, store, save, saveSettings, notify } = useData();
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => {
    void store.userEmail().then(setEmail);
  }, [store]);

  const zones = Intl.supportedValuesOf("timeZone");
  if (!zones.includes(settings.timezone) && isValidTimeZone(settings.timezone)) zones.unshift(settings.timezone);

  const scheduled = data.reminders
    .filter((r) => r.key && r.key !== "water_interval")
    .sort((a, b) => a.time.localeCompare(b.time));

  type NumberKey = "waterGoalMl" | "stepGoal" | "sleepGoalHours" | "proteinGoalG";
  const goal = (key: NumberKey, label: string, min: number, max: number, step: number) => (
    <Field label={label}>
      <CommitInput type="number" inputMode="decimal" min={min} max={max} step={step} required value={String(settings[key])} onCommit={(v) => void saveSettings({ [key]: Number(v) })} />
    </Field>
  );

  type BodyKey = "heightCm" | "startWeightKg" | "goalWeightKg" | "startWaistCm";
  const body = (key: BodyKey, label: string, min: number, max: number) => (
    <Field label={label}>
      <CommitInput type="number" inputMode="decimal" min={min} max={max} step="0.1" value={settings[key]?.toString() ?? ""} onCommit={(v) => void saveSettings({ [key]: numberOrNull(v) } as Partial<Settings>)} />
    </Field>
  );

  async function exportData() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "fitday-export.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <>
      <PageHeader title="Settings" />

      <Group title="You and your journey">
        <Field label="Name">
          <CommitInput maxLength={40} value={settings.name} onCommit={(name) => void saveSettings({ name: name.trim() })} />
        </Field>
        <Field label="90-day journey start date">
          <CommitInput type="date" required value={settings.journeyStart} onCommit={(journeyStart) => void saveSettings({ journeyStart })} />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          {body("heightCm", "Height (cm)", 90, 250)}
          {body("startWeightKg", "Starting weight (kg)", 20, 400)}
          {body("goalWeightKg", "Goal weight (kg)", 35, 300)}
          {body("startWaistCm", "Starting waist (cm)", 30, 300)}
        </div>
        <p className="text-muted text-xs">
          A gradual pace of about 0.25 to 0.75 kg a week is easier to keep. <Link href="/progress" className="text-accent underline">Log current measurements</Link>.
        </p>
      </Group>

      <Group title="Schedule times">
        {scheduled.map((r) => (
          <label key={r.id} className="flex items-center justify-between gap-3 text-sm">
            <span>{r.title}</span>
            <CommitInput type="time" required className="w-36!" value={r.time} onCommit={(time) => void save("reminders", { ...r, time })} />
          </label>
        ))}
        <p className="text-muted text-xs">
          These are your reminder times. Add, disable or repeat reminders in <Link href="/routine" className="text-accent underline">Routine</Link>.
        </p>
      </Group>

      <Group title="Office">
        <div className="grid grid-cols-2 gap-2">
          <Field label="Starts">
            <CommitInput type="time" required value={settings.officeStart} onCommit={(officeStart) => void saveSettings({ officeStart })} />
          </Field>
          <Field label="Ends">
            <CommitInput type="time" required value={settings.officeEnd} onCommit={(officeEnd) => void saveSettings({ officeEnd })} />
          </Field>
        </div>
        <DayPicker value={settings.officeDays} onChange={(officeDays) => void saveSettings({ officeDays })} />
      </Group>

      <Group title="Daily goals">
        <div className="grid grid-cols-2 gap-2">
          {goal("waterGoalMl", "Water (ml)", 1500, 4000, 50)}
          {goal("stepGoal", "Steps", 1000, 30000, 500)}
          {goal("sleepGoalHours", "Sleep (hours)", 6, 10, 0.5)}
          {goal("proteinGoalG", "Protein (g)", 30, 200, 5)}
        </div>
        <div className="flex items-center justify-between text-sm">
          <span>Show calorie estimates</span>
          <Toggle label="Show calorie estimates" checked={settings.showCalories} onChange={(showCalories) => void saveSettings({ showCalories })} />
        </div>
      </Group>

      <Group title="Workout schedule">
        <Link href="/workouts?tab=plan" className="bg-accent-soft text-accent flex min-h-11 items-center justify-center rounded-xl font-medium">
          Edit weekly split and exercises
        </Link>
      </Group>

      <NotificationSetup />

      <Group title="Appearance and region">
        <Tabs<Theme>
          tabs={[["system", "System"], ["light", "Light"], ["dark", "Dark"]]}
          value={settings.theme}
          onChange={(theme) => {
            applyTheme(theme);
            void saveSettings({ theme });
          }}
        />
        <Field label="Time zone">
          <select className={inputClass} value={settings.timezone} onChange={(e) => void saveSettings({ timezone: e.target.value })}>
            {zones.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </Field>
      </Group>

      <Group title="Privacy and account">
        <div className="flex items-center justify-between text-sm">
          <span>Blur progress photos until tapped</span>
          <Toggle label="Blur progress photos until tapped" checked={settings.blurPhotos} onChange={(blurPhotos) => void saveSettings({ blurPhotos })} />
        </div>
        <Button variant="ghost" className="w-full" onClick={() => void exportData()}>
          Export my data (without photos)
        </Button>
        {store.mode === "supabase" ? (
          <>
            {email && <p className="text-muted text-sm break-all">Signed in as {email}</p>}
            <Button
              variant="danger"
              className="w-full"
              onClick={async () => {
                const { disablePush } = await import("@/lib/push-client");
                // Stop this device receiving reminders once signed out.
                await disablePush().catch(() => notify("Could not unsubscribe this device."));
                await store.signOut();
                location.assign("/login");
              }}
            >
              Sign out
            </Button>
          </>
        ) : (
          <p className="text-muted text-sm">
            Device-only mode: your data lives in this browser. Clearing site data erases it.
          </p>
        )}
      </Group>
    </>
  );
}
