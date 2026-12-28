// Download complete regional sets. A failed download never mixes generations.
let manifests;
export const parts = ["r0", "r1", "r2"];
export const artifacts = [0, 1].flatMap((i) =>
  ["s", "a", "m", ...parts].map((k) => i + "." + k),
);
const hosted = () =>
  !["127.0.0.1", "localhost", "[::1]"].includes(location.hostname);
async function request(path, timeout = 16000) {
  const response = await fetch(path, {
    signal: AbortSignal.timeout(timeout),
    credentials: "omit",
  });
  if (!response.ok) throw Error(path);
  return response;
}
const cacheName = "last-train-offline-v2";
async function saved(path) {
  const r = await caches.match(path, { cacheName });
  if (!r) throw Error("No saved data");
  return r;
}
async function loadManifests() {
  const bundled = await (await request("/network.json")).json();
  const latest = hosted()
    ? await request("/current/network.json", 4000)
        .then((r) => r.json())
        .catch(() => null)
    : null;
  const offline = latest
    ? null
    : await saved("/current/network.json")
        .then((r) => r.json())
        .catch(() => null);
  return { bundled, latest, offline };
}
async function validate(bytes, digest) {
  const raw = await crypto.subtle.digest("SHA-256", bytes);
  const actual = Array.from(new Uint8Array(raw), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  if (actual !== digest) throw Error("Network version mismatch");
}
export async function dataset(files) {
  const { bundled, latest, offline } = await (manifests ??= loadManifests());
  const read = (prefix, manifest) =>
    Promise.all(
      files.map(async (file) => {
        const response =
          prefix === "saved"
            ? await saved(
                manifest[file] === bundled[file]
                  ? "/" + file
                  : "/current/" + file,
              )
            : await request(prefix + file);
        const bytes = await response.arrayBuffer();
        await validate(bytes, manifest[file]);
        return bytes;
      }),
    );
  if (
    latest &&
    files.every((f) => /^[a-f0-9]{64}$/.test(latest[f])) &&
    files.some((f) => latest[f] !== bundled[f])
  ) {
    try {
      return await read("/current/", latest);
    } catch {
      /* Use the complete bundled set. */
    }
  }
  if (offline) {
    try {
      return await read("saved", offline);
    } catch {
      /* Unavailable or incomplete offline update. */
    }
  }
  return read("/", bundled);
}
export function unpack(parts) {
  return new Response(
    new Blob(parts).stream().pipeThrough(new DecompressionStream("gzip")),
  );
}
// Explicit offline update. Keep a complete backup until the new set passes its checks.
export async function updateOffline() {
  if (!hosted()) return;
  const root = "/current/",
    cache = await caches.open(cacheName);
  const installed = await (await saved("/network.json")).json();
  const manifest = await request(root + "network.json");
  const hashes = await manifest.clone().json();
  const files = await Promise.all(
    artifacts
      .filter((f) => hashes[f] !== installed[f])
      .map(async (file) => {
        const response = await request(root + file, 40000);
        await validate(await response.clone().arrayBuffer(), hashes[file]);
        return [root + file, response];
      }),
  );
  if (!(await navigator.serviceWorker.getRegistration("/")))
    throw Error("Download removed");
  await Promise.all(files.map(([path, response]) => cache.put(path, response)));
  await cache.put(root + "network.json", manifest);
  await Promise.all(
    artifacts
      .filter((f) => hashes[f] === installed[f])
      .map((f) => cache.delete(root + f)),
  );
}
