// Samo potisna obvestila (brez predpomnjenja strani).
self.addEventListener("push", (e) => {
  const o = e.data ? e.data.json() : {};
  e.waitUntil(
    self.registration.showNotification(o.naslov || "Pripravljalnica", {
      tag: o.oznaka,
      renotify: !!o.oznaka,
      requireInteraction: true,
      vibrate: [400, 200, 400, 200, 400],
      icon: "/ikona-192.png",
      data: { url: o.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    (async () => {
      const [okno] = await self.clients.matchAll({ type: "window" });
      if (!okno) return self.clients.openWindow(e.notification.data.url);
      await okno.focus();
      // navigate() uspe le za okna, ki jih ta delavec že nadzira
      await okno.navigate(e.notification.data.url).catch(() => self.clients.openWindow(e.notification.data.url));
    })(),
  );
});
