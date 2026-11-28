import { NextResponse } from "next/server";
import { adminClient, userClient } from "@/lib/supabase/server";
import { isPushEndpoint, isShortString, sameOrigin } from "@/lib/server/validate";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("Forbidden", 403);
  const session = await userClient();
  if (!session) return fail("Sign in first", 401);
  const admin = adminClient();
  if (!admin) return fail("Server is missing SUPABASE_SERVICE_ROLE_KEY", 503);

  const body = await request.json().catch(() => null);
  const { endpoint, keys } = body ?? {};
  if (!isPushEndpoint(endpoint) || !isShortString(keys?.p256dh) || !isShortString(keys?.auth)) {
    return fail("Invalid subscription", 400);
  }
  // Service role: a device that was previously linked to another account moves to this one.
  const { error } = await admin.from("push_subscriptions").upsert(
    {
      user_id: session.user.id,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      user_agent: (request.headers.get("user-agent") ?? "").slice(0, 300),
    },
    { onConflict: "endpoint" },
  );
  if (error) return fail("Could not save the subscription", 500);
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return fail("Forbidden", 403);
  const session = await userClient();
  if (!session) return fail("Sign in first", 401);
  const body = await request.json().catch(() => null);
  if (!isShortString(body?.endpoint, 1000)) return fail("Invalid request", 400);
  const { error } = await session.supabase
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", body.endpoint);
  if (error) return fail("Could not remove the subscription", 500);
  return NextResponse.json({ ok: true });
}
