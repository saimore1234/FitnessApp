import { NextResponse } from "next/server";
import { configurePush, sendToAll } from "@/lib/server/push";
import { sameOrigin } from "@/lib/server/validate";
import { userClient } from "@/lib/supabase/server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("Forbidden", 403);
  const session = await userClient();
  if (!session) return fail("Sign in first", 401);
  if (!configurePush()) return fail("VAPID keys are not set on the server", 503);

  const { data, error } = await session.supabase
    .from("push_subscriptions")
    .select("id,endpoint,p256dh,auth");
  if (error) return fail("Could not read subscriptions", 500);
  if (!data.length) return fail("No device is subscribed yet", 404);

  const sent = await sendToAll(session.supabase, data, {
    title: "FitDay is connected",
    body: "Reminders will arrive like this.",
    url: "/",
  });
  if (!sent) return fail("The push service rejected the message", 502);
  return NextResponse.json({ sent });
}
