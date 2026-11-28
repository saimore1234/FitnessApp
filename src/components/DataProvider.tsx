"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { defaultMeals, defaultReminders, defaultSettings, defaultWorkoutDays } from "@/lib/defaults";
import { syncPush } from "@/lib/push-client";
import { CONFLICT, getStore, type Store } from "@/lib/store";
import { addDays, localNow, type LocalNow } from "@/lib/time";
import type { Data, Settings, TableName, Tables, Theme } from "@/lib/types";

const TABLES = Object.keys(CONFLICT) as TableName[];
const HISTORY_DAYS = 120;

interface Context {
  data: Data;
  settings: Settings;
  now: Date;
  today: LocalNow;
  store: Store;
  save: <T extends TableName>(table: T, row: Tables[T] | Tables[T][]) => Promise<void>;
  remove: (table: TableName, id: string) => Promise<void>;
  saveSettings: (patch: Partial<Settings>) => Promise<void>;
  notify: (message: string) => void;
}

const DataContext = createContext<Context | null>(null);

export function useData(): Context {
  const context = useContext(DataContext);
  if (!context) throw new Error("useData must be used inside DataProvider");
  return context;
}

const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";

async function fetchAll(store: Store): Promise<Data> {
  const since = addDays(localNow(deviceTimeZone()).date, -HISTORY_DAYS);
  const results = await Promise.all(TABLES.map((t) => store.list(t, since)));
  return Object.fromEntries(TABLES.map((t, i) => [t, results[i]])) as unknown as Data;
}

// Shared so that concurrent mounts cannot seed the starting plan twice.
let initial: Promise<Data> | null = null;

async function loadAndSeed(store: Store): Promise<Data> {
  let data = await fetchAll(store);
  if (data.profiles.length === 0) {
    const tz = deviceTimeZone();
    await store.upsert("workout_days", defaultWorkoutDays());
    await store.upsert("meals", defaultMeals());
    await store.upsert("reminders", defaultReminders(), ["user_id", "key"]);
    // The profile is written last: if seeding fails part-way it simply runs again.
    await store.upsert("profiles", [{ settings: defaultSettings(localNow(tz).date, tz) }]);
    data = await fetchAll(store);
  }
  return data;
}

export function applyTheme(theme: Theme) {
  const dark =
    theme === "dark" ||
    (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  localStorage.setItem("fitday-theme", theme);
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<Store | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);

  const load = useCallback(async () => {
    const s = getStore();
    setStore(s);
    setError(null);
    try {
      initial ??= loadAndSeed(s);
      const loaded = await initial;
      setData(loaded);
      if (s.mode === "supabase") syncPush().catch(() => {});
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your data.");
    } finally {
      initial = null;
    }
  }, []);

  const refresh = useCallback(async () => {
    if (pending.current > 0) return;
    try {
      const fresh = await fetchAll(getStore());
      if (pending.current === 0 && fresh.profiles.length) setData(fresh);
    } catch {
      // Offline: keep what is on screen.
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load from storage
    void load();
    const tick = setInterval(() => setNow(new Date()), 15_000);
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      setNow(new Date());
      void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load, refresh]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const theme = data?.profiles[0]?.settings.theme;
  useEffect(() => {
    if (!theme) return;
    applyTheme(theme);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme(theme);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme]);

  /** Writes run one at a time; the screen updates first and reloads if a write fails. */
  const enqueue = useCallback(
    (write: () => Promise<void>) => {
      pending.current++;
      const run = queue.current.then(write).then(
        () => {
          pending.current--;
        },
        async (e) => {
          pending.current--;
          setToast(`Not saved: ${e instanceof Error ? e.message : "unknown error"}`);
          await refresh();
          throw e;
        },
      );
      queue.current = run.catch(() => {});
      return queue.current as Promise<void>;
    },
    [refresh],
  );

  const save = useCallback(
    <T extends TableName>(table: T, input: Tables[T] | Tables[T][]) => {
      const rows = Array.isArray(input) ? input : [input];
      const columns = CONFLICT[table].filter((c) => c !== "user_id");
      setData((current) => {
        if (!current) return current;
        const next = [...(current[table] as unknown as Record<string, unknown>[])];
        for (const row of rows as unknown as Record<string, unknown>[]) {
          const i = next.findIndex((r) => columns.every((c) => r[c] === row[c]));
          if (i >= 0) next[i] = { ...next[i], ...row };
          else next.push(row);
        }
        return { ...current, [table]: next };
      });
      return enqueue(() => getStore().upsert(table, rows));
    },
    [enqueue],
  );

  const remove = useCallback(
    (table: TableName, id: string) => {
      setData((current) => {
        if (!current) return current;
        const without = (rows: object[]) => rows.filter((r) => (r as { id?: string }).id !== id);
        const next = { ...current, [table]: without(current[table]) } as Data;
        if (table === "reminders") {
          next.reminder_logs = current.reminder_logs.filter((l) => l.reminder_id !== id);
        }
        if (table === "meals") next.meal_logs = current.meal_logs.filter((l) => l.meal_id !== id);
        return next;
      });
      return enqueue(() => getStore().remove(table, id));
    },
    [enqueue],
  );

  const settings = data?.profiles[0]?.settings;

  const saveSettings = useCallback(
    (patch: Partial<Settings>) => {
      const profile = data?.profiles[0];
      if (!profile) return Promise.resolve();
      return save("profiles", { ...profile, settings: { ...profile.settings, ...patch } });
    },
    [data, save],
  );

  if (!data || !settings || !store) {
    return (
      <div className="grid min-h-dvh place-items-center p-6 text-center">
        {error ? (
          <div className="max-w-sm space-y-3">
            <h1 className="text-lg font-semibold">FitDay could not load</h1>
            <p className="text-muted text-sm break-words">{error}</p>
            <button className="bg-accent text-accent-ink rounded-xl px-5 py-3 font-medium" onClick={() => void load()}>
              Try again
            </button>
            {store?.mode === "supabase" && (
              <button
                className="text-muted block w-full text-sm underline"
                onClick={() => void store.signOut().then(() => location.assign("/login"))}
              >
                Sign out
              </button>
            )}
          </div>
        ) : (
          <p className="text-muted animate-pulse" role="status">
            Loading your day…
          </p>
        )}
      </div>
    );
  }

  return (
    <DataContext.Provider
      value={{
        data,
        settings,
        now,
        today: localNow(settings.timezone, now),
        store,
        save,
        remove,
        saveSettings,
        notify: setToast,
      }}
    >
      {children}
      {toast && (
        <div role="alert" className="bg-ink text-bg rise fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md rounded-xl px-4 py-3 text-sm shadow-lg">
          {toast}
        </div>
      )}
    </DataContext.Provider>
  );
}
