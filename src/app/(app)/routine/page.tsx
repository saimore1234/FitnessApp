"use client";

import { Bell, Pencil, Plus, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useActions } from "@/components/actions";
import { useData } from "@/components/DataProvider";
import { ReminderEditor } from "@/components/ReminderEditor";
import { Button, Card, Checkbox, cx, Empty, IconButton, PageHeader, Tabs, Toggle } from "@/components/ui";
import { occurrencesFor, type Status } from "@/lib/schedule";
import { format12h, fromMinutes, localNow, WEEKDAYS } from "@/lib/time";
import type { Reminder } from "@/lib/types";
import { uid } from "@/lib/uid";

type Filter = "all" | "upcoming" | "done" | "missed";

const FILTERS: Record<Filter, Status[] | null> = {
  all: null,
  upcoming: ["upcoming", "current", "snoozed"],
  done: ["done"],
  missed: ["overdue", "skipped"],
};

const LABELS: Record<Status, string> = {
  done: "Done",
  skipped: "Skipped",
  snoozed: "Snoozed",
  current: "Now",
  overdue: "Overdue",
  upcoming: "Upcoming",
};

const blank = (): Reminder => ({
  id: uid(),
  key: null,
  title: "",
  message: "",
  category: "custom",
  time: "12:00",
  days: [1, 2, 3, 4, 5, 6, 7],
  enabled: true,
  interval_min: null,
  end_time: null,
});

export default function Routine() {
  const { data, settings, now, today, save } = useData();
  const { complete, undo, snooze, skip } = useActions();
  const [tab, setTab] = useState<"today" | "manage">("today");
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<{ reminder: Reminder; isNew: boolean } | null>(null);

  const occurrences = occurrencesFor(today.date, data, settings.timezone, now);
  const wanted = FILTERS[filter];
  const shown = wanted ? occurrences.filter((o) => wanted.includes(o.status)) : occurrences;
  const reminders = [...data.reminders].sort((a, b) => a.time.localeCompare(b.time));

  return (
    <>
      <PageHeader
        title="Routine"
        subtitle={
          settings.officeDays.includes(today.weekday)
            ? `Office ${format12h(settings.officeStart)} to ${format12h(settings.officeEnd)}`
            : "No office today"
        }
        action={
          <Button small onClick={() => setEditing({ reminder: blank(), isNew: true })}>
            <Plus className="size-4" /> Add
          </Button>
        }
      />
      <Link href="/settings#notifications" className="bg-accent-soft text-accent flex items-center gap-2 rounded-xl px-3 py-2 text-sm">
        <Bell className="size-4 shrink-0" /> Set up phone notifications
      </Link>
      <Tabs tabs={[["today", "Today"], ["manage", "All reminders"]]} value={tab} onChange={setTab} />

      {tab === "today" ? (
        <>
          <div className="flex gap-2 overflow-x-auto">
            {(Object.keys(FILTERS) as Filter[]).map((f) => (
              <Button key={f} small variant={filter === f ? "primary" : "ghost"} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {{ all: "All", upcoming: "Upcoming", done: "Completed", missed: "Missed" }[f]}
              </Button>
            ))}
          </div>
          {!shown.length && <Empty>Nothing here today.</Empty>}
          <ol className="space-y-2">
            {shown.map((o) => {
              const time = format12h(fromMinutes(localNow(settings.timezone, new Date(o.dueAt)).minutes));
              const done = o.status === "done";
              return (
                <li key={`${o.reminder.id}${o.slot}`}>
                  <Card className={cx("p-3!", o.status === "current" && "border-accent! border-2")}>
                    <div className="flex items-center gap-3">
                      <Checkbox checked={done} label={`Mark ${o.title} complete`} onChange={(on) => (on ? complete(o) : undo(o))} />
                      <div className="min-w-0 flex-1">
                        <p className={cx("font-medium", done && "text-muted line-through")}>{o.title}</p>
                        <p className="text-muted text-sm">{o.message}</p>
                        <p className={cx("mt-0.5 text-xs font-semibold", o.status === "overdue" ? "text-warn" : o.status === "current" ? "text-accent" : "text-muted")}>
                          {time} · {LABELS[o.status]}
                        </p>
                      </div>
                      {o.status === "skipped" || o.status === "snoozed" ? (
                        <IconButton label="Undo" onClick={() => undo(o)}>
                          <Undo2 className="size-4" />
                        </IconButton>
                      ) : (
                        <IconButton label={`Edit ${o.title}`} onClick={() => setEditing({ reminder: o.reminder, isNew: false })}>
                          <Pencil className="size-4" />
                        </IconButton>
                      )}
                    </div>
                    {(o.status === "current" || o.status === "overdue") && (
                      <div className="mt-2 flex gap-2 pl-11">
                        <Button small variant="soft" onClick={() => snooze(o, 10)}>
                          Snooze 10 min
                        </Button>
                        <Button small variant="soft" onClick={() => snooze(o, 30)}>
                          30 min
                        </Button>
                        <Button small variant="ghost" onClick={() => skip(o)}>
                          Skip
                        </Button>
                      </div>
                    )}
                  </Card>
                </li>
              );
            })}
          </ol>
        </>
      ) : (
        <ul className="space-y-2">
          {reminders.map((r) => (
            <li key={r.id}>
              <Card className="flex items-center gap-3 p-3!">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setEditing({ reminder: r, isNew: false })}>
                  <p className={cx("font-medium", !r.enabled && "text-muted")}>{r.title}</p>
                  <p className="text-muted text-xs">
                    {format12h(r.time)}
                    {r.interval_min && r.end_time ? ` to ${format12h(r.end_time)}, every ${r.interval_min} min` : ""} ·{" "}
                    {r.days.length === 7 ? "Daily" : r.days.map((d) => WEEKDAYS[d - 1]).join(", ")}
                  </p>
                </button>
                <Toggle label={`Enable ${r.title}`} checked={r.enabled} onChange={(enabled) => void save("reminders", { ...r, enabled })} />
              </Card>
            </li>
          ))}
        </ul>
      )}

      {editing && <ReminderEditor {...editing} onClose={() => setEditing(null)} />}
    </>
  );
}
