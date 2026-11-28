"use client";

import { Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useData } from "@/components/DataProvider";
import { Card, Empty, IconButton, PageHeader, Tabs } from "@/components/ui";
import { PlanEditor } from "@/components/workout/PlanEditor";
import { clock, SessionView } from "@/components/workout/SessionView";
import { formatDate } from "@/lib/time";

type Tab = "today" | "plan" | "history";

function History() {
  const { data, remove } = useData();
  const sessions = [...data.workout_sessions].sort((a, b) => b.date.localeCompare(a.date));
  if (!sessions.length) return <Empty>Finished workouts will appear here.</Empty>;
  return (
    <>
      <p className="text-muted text-sm">
        {sessions.filter((s) => s.completed).length} completed in the last 120 days
      </p>
      {sessions.map((s) => (
        <Card key={s.id}>
          <details>
            <summary className="cursor-pointer">
              <span className="font-semibold">{s.name}</span>
              <span className="text-muted block text-sm">
                {formatDate(s.date, { weekday: "short", day: "numeric", month: "short" })} · {s.completed ? clock(s.duration_sec) : "Not finished"} ·{" "}
                {s.entries.filter((e) => e.done).length}/{s.entries.length} exercises{s.cardio_done ? " · cardio" : ""}
              </span>
            </summary>
            <ul className="mt-2 space-y-1 text-sm">
              {s.entries.map((e) => (
                <li key={e.exercise_id} className={e.done ? "" : "text-muted"}>
                  {e.done ? "✓" : "–"} {e.name} · {e.sets} × {e.reps}
                  {e.weight_kg !== null ? ` · ${e.weight_kg} kg` : ""}
                  {e.notes && <span className="text-muted block pl-4">{e.notes}</span>}
                </li>
              ))}
            </ul>
            <div className="flex justify-end">
              <IconButton
                label="Delete this workout"
                onClick={() => {
                  if (confirm(`Delete the ${s.name} log from ${formatDate(s.date)}?`)) void remove("workout_sessions", s.id);
                }}
              >
                <Trash2 className="size-4" />
              </IconButton>
            </div>
          </details>
        </Card>
      ))}
    </>
  );
}

function WorkoutTabs() {
  // The tab lives in the URL so other screens can link straight to it.
  const router = useRouter();
  const wanted = useSearchParams().get("tab");
  const tab: Tab = wanted === "plan" || wanted === "history" ? wanted : "today";
  const setTab = (next: Tab) => router.replace(next === "today" ? "/workouts" : `/workouts?tab=${next}`, { scroll: false });
  return (
    <>
      <PageHeader title="Workouts" subtitle="Weekly split, today's session and history" />
      <Tabs tabs={[["today", "Session"], ["plan", "Weekly plan"], ["history", "History"]]} value={tab} onChange={setTab} />
      {tab === "today" ? <SessionView /> : tab === "plan" ? <PlanEditor /> : <History />}
    </>
  );
}

export default function Workouts() {
  return (
    <Suspense>
      <WorkoutTabs />
    </Suspense>
  );
}
