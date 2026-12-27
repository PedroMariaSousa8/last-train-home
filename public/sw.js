// Retire the previous automatic, broad cache on browser update.
// New offline downloads register /offline.js only after an explicit request.
self.addEventListener("install", (event) =>
  event.waitUntil(self.skipWaiting()),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      await caches.delete("last-train-v1");
      if (self.registration.active?.scriptURL === self.location.href)
        await self.registration.unregister();
    })(),
  ),
);
