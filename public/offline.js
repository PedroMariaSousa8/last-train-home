// An explicit download makes a public snapshot. No run-time cache writes or request keys.
const snapshot = "last-train-offline-v2";
const files = new Set([
  "/",
  "/app.js",
  "/statistics.js",
  "/lisboa.html",
  "/lisbon.html",
  "/porto.html",
  "/porto-en.html",
  "/guides.css",
  "/dataset.js",
  "/streets.js",
  "/camera.js",
  "/venues.js",
  "/map.js",
  "/render.js",
  "/render-worker.js",
  "/engine.js",
  "/worker.js",
  "/style.css",
  "/privacy.html",
  "/privacidade.html",
  "/privacy.css",
  "/storage.js",
  "/app.webmanifest",
  "/leaflet.js",
  "/leaflet.css",
  "/mark.svg",
  "/network.json",
  "/github.svg",
  "/apple-touch-icon.png",
  "/icon192.png",
  "/icon512.png",
  "/ibm-plex-sans-latin-400-normal.woff2",
  "/ibm-plex-sans-latin-600-normal.woff2",
  "/0.r0",
  "/0.r1",
  "/0.r2",
  "/1.r0",
  "/1.r1",
  "/1.r2",
  "/0.a",
  "/0.m",
  "/0.s",
  "/1.a",
  "/1.m",
  "/1.s",
]);
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(snapshot);
      await cache.addAll(
        [...files].map(
          (path) =>
            new Request(new URL(path, self.location.origin), {
              credentials: "omit",
              redirect: "error",
              cache: "reload",
              referrerPolicy: "no-referrer",
            }),
        ),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener("fetch", (event) => {
  const req = event.request,
    u = new URL(req.url);
  if (
    req.method !== "GET" ||
    u.origin !== location.origin ||
    !files.has(u.pathname) ||
    u.search
  )
    return;
  event.respondWith(
    fetch(req).catch(
      async () =>
        (await caches.match(u.origin + u.pathname, { cacheName: snapshot })) ||
        Response.error(),
    ),
  );
});
