"use client";

import { useEffect, useState } from "react";
import { disablePush, enablePush, pushState, sendTestPush, type PushState } from "@/lib/push-client";
import { useData } from "./DataProvider";
import { Button, Card, SectionTitle } from "./ui";

const MESSAGES: Record<PushState, string> = {
  on: "Notifications are on for this device.",
  off: "Notifications are off for this device.",
  denied: "Notifications are blocked. Allow them for FitDay in your browser or phone settings, then reopen the app.",
  unsupported: "This browser does not support push notifications.",
  "needs-install": "On iPhone, first add FitDay to your Home Screen (steps below), then open it from there.",
  unconfigured: "The server has no VAPID public key yet. See the README.",
};

export function NotificationSetup() {
  const { store, notify } = useData();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const cloud = store.mode === "supabase";

  useEffect(() => {
    pushState().then(setState, () => setState("unsupported"));
  }, []);

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    try {
      await action();
      notify(success);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setState(await pushState().catch(() => "unsupported" as const));
      setBusy(false);
    }
  }

  return (
    <Card className="scroll-mt-4 space-y-3">
      <div id="notifications">
        <SectionTitle>Notifications</SectionTitle>
        <p className="text-muted text-sm" aria-live="polite">
          {!cloud ? "Push notifications need Supabase to be configured. In device-only mode there are none." : state ? MESSAGES[state] : "Checking…"}
        </p>
      </div>
      {cloud && state === "off" && (
        <Button className="w-full" disabled={busy} onClick={() => void run(enablePush, "Notifications enabled.")}>
          Enable notifications
        </Button>
      )}
      {cloud && state === "on" && (
        <div className="flex gap-2">
          <Button className="flex-1" disabled={busy} onClick={() => void run(sendTestPush, "Test sent. It should arrive shortly.")}>
            Send test
          </Button>
          <Button variant="ghost" disabled={busy} onClick={() => void run(disablePush, "Notifications turned off.")}>
            Turn off
          </Button>
        </div>
      )}
      <details className="text-sm">
        <summary className="text-accent cursor-pointer font-medium">Install on iPhone (iOS 16.4 or later)</summary>
        <ol className="text-muted mt-2 list-decimal space-y-1 pl-5">
          <li>Open this site in Safari.</li>
          <li>Tap the Share button (the square with an arrow).</li>
          <li>Choose &quot;Add to Home Screen&quot;, then &quot;Add&quot;.</li>
          <li>Open FitDay from the new icon and sign in.</li>
          <li>Come back to Settings and tap &quot;Enable notifications&quot;, then &quot;Allow&quot;.</li>
          <li>If nothing arrives, check iPhone Settings, Notifications, FitDay, and your Focus modes.</li>
        </ol>
      </details>
      <details className="text-sm">
        <summary className="text-accent cursor-pointer font-medium">Install on Android</summary>
        <p className="text-muted mt-2">In Chrome, open the menu and choose &quot;Install app&quot; or &quot;Add to Home screen&quot;.</p>
      </details>
    </Card>
  );
}
