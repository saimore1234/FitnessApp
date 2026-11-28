import { browserClient } from "../supabase/client";
import type { TableName, Tables } from "../types";
import { uid } from "../uid";
import { CONFLICT, DATED, type Store } from "./index";

const BUCKET = "progress-photos";
const PAGE = 1000; // PostgREST default row cap

export function supabaseStore(): Store {
  const db = browserClient();

  const userId = async () => {
    const { data } = await db.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new Error("Your session has expired. Please sign in again.");
    return id;
  };

  const check = (error: { message: string } | null) => {
    if (error) throw new Error(error.message);
  };

  return {
    mode: "supabase",

    async list<T extends TableName>(table: T, since?: string) {
      const rows: Tables[T][] = [];
      const order = table === "profiles" ? "user_id" : "id";
      for (let from = 0; ; from += PAGE) {
        let query = db.from(table).select("*").order(order).range(from, from + PAGE - 1);
        const column = DATED[table];
        if (since && column) query = query.gte(column, since);
        const { data, error } = await query;
        check(error);
        rows.push(...((data ?? []) as unknown as Tables[T][]));
        if (!data || data.length < PAGE) return rows;
      }
    },

    async upsert(table, rows, conflict = CONFLICT[table]) {
      if (!rows.length) return;
      // user_id is filled by the column default (auth.uid()) and checked by RLS.
      const payload = rows.map((row) => {
        const copy: Record<string, unknown> = { ...row };
        delete copy.user_id;
        return copy;
      });
      const { error } = await db.from(table).upsert(payload, { onConflict: conflict.join(",") });
      check(error);
    },

    async remove(table, id) {
      const { error } = await db.from(table).delete().eq("id", id);
      check(error);
    },

    async uploadPhoto(blob, filename) {
      const path = `${await userId()}/${uid()}-${filename}`;
      const { error } = await db.storage
        .from(BUCKET)
        .upload(path, blob, { contentType: blob.type, upsert: false });
      check(error);
      return path;
    },

    async photoUrl(path) {
      // Short-lived link; the bucket itself is private.
      const { data, error } = await db.storage.from(BUCKET).createSignedUrl(path, 300);
      check(error);
      return data!.signedUrl;
    },

    async removePhoto(path) {
      const { error } = await db.storage.from(BUCKET).remove([path]);
      check(error);
    },

    async userEmail() {
      const { data } = await db.auth.getSession();
      return data.session?.user.email ?? null;
    },

    async signOut() {
      await db.auth.signOut();
    },
  };
}
