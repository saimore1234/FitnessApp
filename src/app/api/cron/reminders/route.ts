import { createHash, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { dueReminders } from "@/lib/server/dispatch";
import { configurePush, sendToAll, type Subscription } from "@/lib/server/push";
import type { ScheduleData } from "@/lib/schedule";
import { addDays } from "@/lib/time";
import { adminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorised(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(
    digest(request.headers.get("authorization") ?? ""),
    digest(`Bearer ${secret}`),
  );
}

async function loadUser(db: SupabaseClient, userId: string): Promise<ScheduleData> {
  // Two UTC days back is enough for every time zone.
  const since = addDays(new Date().toISOString().slice(0, 10), -2);
  const get = async (table: string, dated = false) => {
    let query = db.from(table).select("*").eq("user_id", userId);
    if (dated) query = query.gte("date", since);
    const { data, error } = await query;
    if (error) throw new Error(`${table}: ${error.message}`);
    return data;
  };
  const [profiles, reminders, reminder_logs, workout_days, workout_sessions, meals, meal_logs, water_logs, daily_logs] =
    await Promise.all([
      get("profiles"),
      get("reminders"),
      get("reminder_logs", true),
      get("workout_days"),
      get("workout_sessions", true),
      get("meals"),
      get("meal_logs", true),
      get("water_logs", true),
      get("daily_logs", true),
    ]);
  return { profiles, reminders, reminder_logs, workout_days, workout_sessions, meals, meal_logs, water_logs, daily_logs };
}

async function run(request: Request) {
  if (!authorised(request)) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const db = adminClient();
  if (!db || !configurePush()) {
    return NextResponse.json({ error: "Server push is not configured" }, { status: 503 });
  }

  const { data: subscriptions, error } = await db
    .from("push_subscriptions")
    .select("id,user_id,endpoint,p256dh,auth");
  if (error) return NextResponse.json({ error: "Database error" }, { status: 500 });

  const byUser = new Map<string, Subscription[]>();
  for (const s of subscriptions) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);

  let sent = 0;
  let failedUsers = 0;
  for (const [userId, devices] of byUser) {
    try {
      const due = dueReminders(await loadUser(db, userId), new Date());
      for (const item of due) {
        // Claim first: a duplicate key means this reminder was already delivered.
        const claim = await db
          .from("notification_deliveries")
          .insert({ user_id: userId, fire_key: item.fireKey });
        if (claim.error) {
          if (claim.error.code === "23505") continue;
          throw new Error(claim.error.message);
        }
        const delivered = await sendToAll(db, devices, {
          title: item.title,
          body: item.body,
          url: item.url,
          tag: `${item.reminderId}:${item.slot}`,
          reminderId: item.reminderId,
          date: item.date,
          slot: item.slot,
        });
        if (delivered) sent += delivered;
        // Release the claim so the next run retries.
        else await db.from("notification_deliveries").delete().match({ user_id: userId, fire_key: item.fireKey });
      }
    } catch (e) {
      failedUsers++;
      console.error("Reminder dispatch failed", e);
    }
  }
  return NextResponse.json({ sent, failedUsers }, { status: failedUsers ? 500 : 200 });
}

export const GET = run;
export const POST = run;
