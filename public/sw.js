/* FitDay service worker: offline fallback and push notifications. */
const CACHE = "fitday-v1";
const OFFLINE = "/offline";
const CACHE_STATIC = new URL(self.location.href).searchParams.get("static") === "1";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([OFFLINE, "/icons/icon-192.png"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Pages, API responses and photos are never cached: they hold private data.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE)));
    return;
  }
  if (CACHE_STATIC && (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/"))) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
  }
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data.text() };
  }
  // A notification must always be shown, or browsers revoke the subscription.
  event.waitUntil(
    self.registration.showNotification(data.title || "FitDay", {
      body: data.body || "You have a reminder.",
      icon: "/icons/icon-192.png",
      badge: "/icons/badge.png",
      tag: data.tag,
      renotify: Boolean(data.tag),
      data,
      actions: data.reminderId
        ? [
            { action: "done", title: "Done" },
            { action: "snooze", title: "Snooze 10 min" },
          ]
        : [],
    }),
  );
});

async function openApp(path) {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  if (windows.length) {
    const client = windows[0];
    await client.focus();
    if ("navigate" in client) await client.navigate(path).catch(() => {});
    return;
  }
  await self.clients.openWindow(path);
}

self.addEventListener("notificationclick", (event) => {
  const data = event.notification.data || {};
  event.notification.close();
  const path = typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/";

  if (event.action === "done" || event.action === "snooze") {
    event.waitUntil(
      fetch("/api/reminders/action", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reminderId: data.reminderId,
          date: data.date,
          slot: data.slot,
          action: event.action,
        }),
      })
        .then((res) => (res.ok ? undefined : openApp(path)))
        .catch(() => openApp(path)),
    );
    return;
  }
  event.waitUntil(openApp(path));
});
