import { HAS_SUPABASE } from "../env";
import type { TableName, Tables } from "../types";
import { localStore } from "./local";
import { supabaseStore } from "./supabase";

/** Natural keys used to decide whether a write updates an existing row. */
export const CONFLICT: Record<TableName, string[]> = {
  profiles: ["user_id"],
  reminders: ["id"],
  reminder_logs: ["user_id", "reminder_id", "date", "slot"],
  workout_days: ["user_id", "weekday"],
  workout_sessions: ["user_id", "date"],
  meals: ["user_id", "slot"],
  meal_logs: ["user_id", "date", "meal_id"],
  water_logs: ["id"],
  daily_logs: ["user_id", "date"],
  measurements: ["user_id", "date"],
  progress_photos: ["id"],
};

/** Tables that grow daily and are only loaded for a recent window. */
export const DATED: Partial<Record<TableName, string>> = {
  reminder_logs: "date",
  workout_sessions: "date",
  meal_logs: "date",
  water_logs: "date",
  daily_logs: "date",
};

export interface Store {
  mode: "local" | "supabase";
  list<T extends TableName>(table: T, since?: string): Promise<Tables[T][]>;
  upsert<T extends TableName>(table: T, rows: Tables[T][], conflict?: string[]): Promise<void>;
  remove(table: TableName, id: string): Promise<void>;
  /** Returns the stored path. */
  uploadPhoto(blob: Blob, filename: string): Promise<string>;
  photoUrl(path: string): Promise<string>;
  removePhoto(path: string): Promise<void>;
  userEmail(): Promise<string | null>;
  signOut(): Promise<void>;
}

let store: Store | null = null;

export function getStore(): Store {
  store ??= HAS_SUPABASE ? supabaseStore() : localStore();
  return store;
}
