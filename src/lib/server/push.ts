import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import webpush from "web-push";

export interface Subscription {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export function configurePush(): boolean {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return false;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:admin@example.com",
    publicKey,
    privateKey,
  );
  return true;
}

/** Sends to every device; expired subscriptions are deleted. Returns the success count. */
export async function sendToAll(
  db: SupabaseClient,
  subscriptions: Subscription[],
  payload: object,
): Promise<number> {
  const results = await Promise.all(
    subscriptions.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload),
          { TTL: 1800, urgency: "high", timeout: 8000 },
        );
        return true;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await db.from("push_subscriptions").delete().eq("id", s.id);
        } else {
          console.error("Push failed", status ?? error);
        }
        return false;
      }
    }),
  );
  return results.filter(Boolean).length;
}
