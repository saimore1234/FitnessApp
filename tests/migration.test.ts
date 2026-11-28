/** Applies the real migration to an in-process Postgres and checks row-level security. */
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { defaultMeals, defaultReminders, defaultWorkoutDays } from "@/lib/defaults";

const ALICE = "00000000-0000-0000-0000-00000000000a";
const BOB = "00000000-0000-0000-0000-00000000000b";

// The parts of Supabase that the migration relies on.
const SUPABASE_STUB = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id serial primary key, bucket_id text, name text);
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  alter table storage.objects enable row level security;
  grant usage on schema public, auth, storage to anon, authenticated, service_role;
  grant select, insert, delete on storage.objects to authenticated;
  grant usage on sequence storage.objects_id_seq to authenticated;
`;

let db: PGlite;

async function as(user: string) {
  await db.exec(`reset role; set request.jwt.sub = '${user}'; set role authenticated;`);
}

/** Insert the way PostgREST does: only the columns present in the objects. */
async function insert(table: string, rows: object[]) {
  const columns = Object.keys(rows[0]).join(",");
  await db.query(
    `insert into public.${table} (${columns}) select ${columns} from json_populate_recordset(null::public.${table}, $1)`,
    [JSON.stringify(rows)],
  );
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STUB);
  await db.exec(readFileSync("supabase/migrations/0001_init.sql", "utf8"));
  await db.exec(`insert into auth.users values ('${ALICE}'), ('${BOB}')`);
});

describe("migration", () => {
  it("accepts the default plan", async () => {
    await as(ALICE);
    await insert("reminders", defaultReminders());
    await insert("meals", defaultMeals());
    await insert("workout_days", defaultWorkoutDays());
    const { rows } = await db.query<{ n: number }>("select count(*)::int as n from reminders");
    expect(rows[0].n).toBe(defaultReminders().length);
  });

  it("supports the upsert keys the app uses", async () => {
    await as(ALICE);
    const upsert = `insert into daily_logs (date, steps) values ('2026-11-02', $1)
      on conflict (user_id, date) do update set steps = excluded.steps`;
    await db.query(upsert, [100]);
    await db.query(upsert, [200]);
    const { rows } = await db.query<{ steps: number }>("select steps from daily_logs");
    expect(rows).toEqual([{ steps: 200 }]);
  });

  it("hides one user's rows from another", async () => {
    await as(BOB);
    for (const table of ["reminders", "meals", "workout_days", "daily_logs"]) {
      const { rows } = await db.query(`select * from ${table}`);
      expect(rows, table).toHaveLength(0);
    }
    const changed = await db.query("update reminders set title = 'x' returning id");
    expect(changed.rows).toHaveLength(0);
  });

  it("blocks writing rows for someone else", async () => {
    await as(BOB);
    await expect(db.query(`insert into water_logs (user_id, date, amount_ml) values ('${ALICE}', '2026-11-02', 250)`)).rejects.toThrow(/row-level security/);
  });

  it("blocks linking a log to someone else's reminder", async () => {
    await db.exec("reset role");
    const { rows } = await db.query<{ id: string }>("select id from reminders limit 1");
    await as(BOB);
    await expect(db.query(`insert into reminder_logs (reminder_id, date, slot, status) values ('${rows[0].id}', '2026-11-02', '07:00', 'done')`)).rejects.toThrow(/foreign key/);
  });

  it("rejects invalid values", async () => {
    await as(ALICE);
    await expect(db.query("insert into water_logs (date, amount_ml) values ('2026-11-02', 9000)")).rejects.toThrow(/check/);
  });

  it("keeps photos inside the owner's folder", async () => {
    await as(ALICE);
    await db.query(`insert into storage.objects (bucket_id, name) values ('progress-photos', '${ALICE}/a.jpg')`);
    await expect(db.query(`insert into storage.objects (bucket_id, name) values ('progress-photos', '${BOB}/a.jpg')`)).rejects.toThrow(/row-level security/);
    await expect(db.query(`insert into progress_photos (date, pose, path) values ('2026-11-02', 'front', '${BOB}/a.jpg')`)).rejects.toThrow(/check/);
    await as(BOB);
    const { rows } = await db.query("select * from storage.objects");
    expect(rows).toHaveLength(0);
  });

  it("gives clients no access to delivery records or to signed-out users", async () => {
    await as(ALICE);
    await expect(db.query("select * from notification_deliveries")).rejects.toThrow(/permission denied/);
    await db.exec("reset role; set role anon;");
    await expect(db.query("select * from reminders")).rejects.toThrow(/permission denied/);
  });

  it("cascades reminder deletion to its logs", async () => {
    await as(ALICE);
    const { rows } = await db.query<{ id: string }>("select id from reminders limit 1");
    await db.query(`insert into reminder_logs (reminder_id, date, slot, status) values ('${rows[0].id}', '2026-11-02', '07:00', 'done')`);
    await db.query(`delete from reminders where id = '${rows[0].id}'`);
    const logs = await db.query("select * from reminder_logs");
    expect(logs.rows).toHaveLength(0);
  });
});
