/** Device-only storage, used when Supabase is not configured. */
import type { TableName, Tables } from "../types";
import { uid } from "../uid";
import { CONFLICT, DATED, type Store } from "./index";

type Row = Record<string, unknown>;

const key = (table: TableName) => `fitday:${table}`;

function read(table: TableName): Row[] {
  try {
    return JSON.parse(localStorage.getItem(key(table)) ?? "[]");
  } catch {
    return [];
  }
}

function write(table: TableName, rows: Row[]) {
  try {
    localStorage.setItem(key(table), JSON.stringify(rows));
  } catch {
    throw new Error("This device's storage is full.");
  }
}

function photoDb<T>(
  mode: IDBTransactionMode,
  run: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("fitday", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("photos");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("photos", mode);
      const request = run(tx.objectStore("photos"));
      tx.oncomplete = () => {
        db.close();
        resolve(request.result);
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}

export function localStore(): Store {
  const urls = new Map<string, string>();
  return {
    mode: "local",

    async list<T extends TableName>(table: T, since?: string) {
      const column = DATED[table];
      let rows = read(table);
      if (since && column) rows = rows.filter((r) => String(r[column]) >= since);
      return rows as unknown as Tables[T][];
    },

    async upsert(table, incoming, conflict = CONFLICT[table]) {
      const rows = read(table);
      const columns = conflict.filter((c) => c !== "user_id");
      for (const row of incoming as unknown as Row[]) {
        // profiles has a single row per user, so an empty column list matches it.
        const i = rows.findIndex((r) => columns.every((c) => r[c] === row[c]));
        if (i >= 0) rows[i] = { ...rows[i], ...row };
        else rows.push(row);
      }
      write(table, rows);
    },

    async remove(table, id) {
      write(table, read(table).filter((r) => r.id !== id));
      // Mirror the database's cascading deletes.
      if (table === "reminders") {
        write("reminder_logs", read("reminder_logs").filter((r) => r.reminder_id !== id));
      }
      if (table === "meals") {
        write("meal_logs", read("meal_logs").filter((r) => r.meal_id !== id));
      }
    },

    async uploadPhoto(blob, filename) {
      const path = `${uid()}-${filename}`;
      await photoDb("readwrite", (s) => s.put(blob, path));
      return path;
    },

    async photoUrl(path) {
      let url = urls.get(path);
      if (!url) {
        const blob = await photoDb<Blob | undefined>("readonly", (s) => s.get(path));
        if (!blob) throw new Error("Photo not found on this device.");
        url = URL.createObjectURL(blob);
        urls.set(path, url);
      }
      return url;
    },

    async removePhoto(path) {
      await photoDb("readwrite", (s) => s.delete(path));
    },

    async userEmail() {
      return null;
    },

    async signOut() {},
  };
}
