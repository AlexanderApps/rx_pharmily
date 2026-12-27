// Service worker for web push. Must be served from the site root
// (public/sw.js → https://yoursite.com/sw.js) — a service worker's scope
// is limited to the directory it's served from and everything below it,
// so serving it from anywhere deeper (e.g. /static/sw.js) would only
// ever cover /static/*, not the whole app.

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload;
  try {
    payload = event.data.json();
  } catch {
    // Not JSON — show something rather than silently dropping it.
    payload = { title: "New notification", body: event.data.text() };
  }

  const title = payload.title || "New notification";
  const options = {
    body: payload.body || "",
    icon: "/icon.png",
    badge: "/badge.png",
    data: payload.data || {}, // carries link.pathname/params through to the click handler below
    tag: payload.category, // same category replaces an unread, still-showing notification instead of stacking a duplicate
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Clicking the notification brings the open app to the front and tells it what to open
// (see push.web.ts). With no tab open it starts one: the app turns the address into the
// record's page.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { link_pathname: pathname = "/notifications", link_params: params } = event.notification.data || {};

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((tabs) => {
      const tab = tabs[0];
      if (tab) {
        tab.postMessage({ type: "notification-click", pathname, params });
        return tab.focus();
      }
      const query = params ? `?${new URLSearchParams(params)}` : "";
      return self.clients.openWindow((pathname || "/notifications") + query);
    }),
  );
});
