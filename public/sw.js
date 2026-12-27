const cache = "last-train-v1";
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(cache)
      .then((c) =>
        c.addAll([
          "/",
          "/app.js",
          "/venues.js",
          "/map.js",
          "/engine.js",
          "/worker.js",
          "/style.css",
          "/app.webmanifest",
          "/leaflet.js",
          "/leaflet.css",
          "/mark.svg",
          "/network.json",
          "/github.svg",
          "/icon192.png",
          "/icon512.png",
          "/ibm-plex-sans-latin-400-normal.woff2",
          "/ibm-plex-sans-latin-600-normal.woff2",
        ]),
      ),
  ),
);
self.addEventListener("activate", (event) => event.waitUntil(clients.claim()));
self.addEventListener("fetch", (event) => {
  if (
    new URL(event.request.url).origin !== location.origin ||
    event.request.method !== "GET"
  )
    return;
  event.respondWith(
    (async () => {
      const c = await caches.open(cache);
      try {
        const r = await fetch(event.request);
        if (r.ok) await c.put(event.request, r.clone()).catch(() => {});
        return r;
      } catch {
        return (
          (await c.match(event.request, { ignoreSearch: true })) ||
          Response.error()
        );
      }
    })(),
  );
});
