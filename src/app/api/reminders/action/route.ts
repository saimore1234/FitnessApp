/** Used by the "Done" and "Snooze" buttons on a notification. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { mealTotals } from "@/lib/food";
import { sameOrigin } from "@/lib/server/validate";
import { userClient } from "@/lib/supabase/server";
import type { FoodItem } from "@/lib/types";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("Forbidden", 403);
  const session = await userClient();
  if (!session) return fail("Sign in first", 401);

  const body = await request.json().catch(() => null);
  const { reminderId, date, slot, action } = body ?? {};
  if (
    !/^[0-9a-f-]{36}$/i.test(reminderId ?? "") ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date ?? "") ||
    !/^\d{2}:\d{2}$/.test(slot ?? "") ||
    (action !== "done" && action !== "snooze")
  ) {
    return fail("Invalid request", 400);
  }

  const { error } = await session.supabase.from("reminder_logs").upsert(
    {
      reminder_id: reminderId,
      date,
      slot,
      status: action === "done" ? "done" : "snoozed",
      snoozed_until: action === "snooze" ? new Date(Date.now() + 10 * 60000).toISOString() : null,
    },
    { onConflict: "user_id,reminder_id,date,slot" },
  );
  if (error) return fail("Could not update the reminder", 500);
  if (action === "done" && !(await completeMeal(session.supabase, reminderId, date))) {
    return fail("Could not update the meal", 500);
  }
  return NextResponse.json({ ok: true });
}

/** Same rule as in the app: finishing a meal reminder also counts the meal. */
async function completeMeal(db: SupabaseClient, reminderId: string, date: string) {
  const reminder = await db.from("reminders").select("key").eq("id", reminderId).maybeSingle();
  if (reminder.error) return false;
  if (!reminder.data?.key) return true;
  const meal = await db.from("meals").select("id,items").eq("slot", reminder.data.key).maybeSingle();
  if (meal.error) return false;
  if (!meal.data) return true;

  const existing = await db.from("meal_logs").select("id").eq("meal_id", meal.data.id).eq("date", date).maybeSingle();
  if (existing.error) return false;
  // An existing log keeps the foods the user chose.
  const { error } = existing.data
    ? await db.from("meal_logs").update({ completed: true }).eq("id", existing.data.id)
    : await db.from("meal_logs").insert({
        meal_id: meal.data.id,
        date,
        completed: true,
        items: meal.data.items,
        ...mealTotals(meal.data.items as FoodItem[]),
      });
  return !error;
}
