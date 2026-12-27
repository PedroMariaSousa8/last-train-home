// The registration itself is the record of an explicitly requested offline download.
const legacy = "last-train-v1",
  snapshot = "last-train-offline-v2";
const supported = () => Boolean(navigator.serviceWorker && window.caches);
const isWorker = (registration, file) =>
  [registration?.active, registration?.waiting, registration?.installing].some(
    (w) => w && new URL(w.scriptURL).pathname === file,
  );

async function retire() {
  try {
    localStorage.removeItem("lang");
  } catch {}
  try {
    if (!supported()) return;
    const reg = await navigator.serviceWorker.getRegistration("/");
    const old = isWorker(reg, "/sw.js") && !isWorker(reg, "/offline.js");
    const controlled =
      navigator.serviceWorker.controller?.scriptURL ===
      location.origin + "/sw.js";
    const removed = old && (await reg.unregister());
    await caches.delete(legacy);
    if (!isWorker(reg, "/offline.js")) await caches.delete(snapshot);
    // An unregistered legacy controller can still cache requests from this document.
    // A fresh navigation releases it and removes any remaining cache entries.
    if (removed && controlled) location.reload();
  } catch {
    /* Storage can be disabled. The online planner needs no storage. */
  }
}
const cleanup = retire();
export async function offlineEnabled() {
  await cleanup;
  if (!supported()) return false;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return isWorker(reg, "/offline.js") && (await caches.has(snapshot));
}
export async function removeDownloads() {
  await cleanup;
  if (!supported()) return;
  const reg = await navigator.serviceWorker.getRegistration("/");
  if (isWorker(reg, "/offline.js") || isWorker(reg, "/sw.js"))
    await reg.unregister();
  await Promise.all([caches.delete(snapshot), caches.delete(legacy)]);
}
export async function enableOffline() {
  await cleanup;
  if (!supported()) throw Error("Unavailable");
  try {
    const reg = await navigator.serviceWorker.register("/offline.js", {
      scope: "/",
    });
    const w = reg.installing || reg.waiting || reg.active;
    if (!w) throw Error("Not installed");
    await new Promise((ok, fail) => {
      const check = () => {
        if (w.state === "activated") ok();
        if (w.state === "redundant") fail(Error("Install failed"));
      };
      w.addEventListener("statechange", check);
      check();
    });
    if (!(await offlineEnabled())) throw Error("Incomplete");
  } catch (e) {
    await removeDownloads();
    throw e;
  }
}
