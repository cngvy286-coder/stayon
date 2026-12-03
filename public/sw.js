// STAYON service worker (Task 4.3): shows reminder pushes and opens the right page on click.
// No caching / offline support here on purpose.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }

  const title = typeof data.title === "string" && data.title ? data.title : "STAYON";
  const href =
    typeof data.href === "string" && data.href.startsWith("/") ? data.href : "/dashboard";

  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof data.body === "string" ? data.body : "",
      // Same tag as the in-tab notification (Task 4.2): the OS shows only one of them.
      tag: typeof data.tag === "string" ? data.tag : undefined,
      icon: "/apple-icon",
      badge: "/apple-icon",
      data: { href },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const href = (event.notification.data && event.notification.data.href) || "/dashboard";
  const url = new URL(href, self.location.origin).href;

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      // Reuse an open STAYON tab when there is one.
      const open = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (open) {
        try {
          await open.focus();
          // Only works on tabs this worker controls; otherwise open a new one below.
          await open.navigate(url);
          return;
        } catch {
          // fall through
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
