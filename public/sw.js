self.addEventListener("push", (event) => {
  let payload = {};

  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {
      title: "Health Focus",
      message: event.data ? event.data.text() : "You have a new notification.",
    };
  }

  const title = payload.title || "Health Focus";
  const options = {
    body: payload.message || "You have a new notification.",
    data: {
      url: payload.href || "/admin",
    },
    badge: "/favicon.ico",
    tag: payload.tag || "health-focus-notification",
    renotify: true,
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const targetUrl = new URL(
    event.notification.data?.url || "/admin",
    self.location.origin
  );

  if (targetUrl.origin !== self.location.origin) {
    return;
  }

  event.waitUntil(
    clients.matchAll({
      type: "window",
      includeUncontrolled: true,
    }).then((windowClients) => {
      for (const client of windowClients) {
        if ("focus" in client) {
          return client.navigate(targetUrl.href).then(() => client.focus());
        }
      }

      return clients.openWindow(targetUrl.href);
    })
  );
});
