import { update, render } from "./render.js";
export const map = L.map("map", {
  zoomControl: false,
  attributionControl: false,
  zoomSnap: 0,
  minZoom: 9,
  maxZoom: 19,
  scrollWheelZoom: false,
  doubleClickZoom: false,
  inertia: !matchMedia("(prefers-reduced-motion: reduce)").matches,
  inertiaDeceleration: 12000,
  easeLinearity: 0.45,
  inertiaMaxSpeed: 800,
  bounceAtZoomLimits: false,
  zoomAnimation: false,
  preferCanvas: true,
});
const canvas = L.DomUtil.create(
  "canvas",
  "leaflet-layer",
  map.getPane("overlayPane"),
);
canvas.style.cssText =
  "pointer-events:none;transform-origin:0 0;will-change:transform";
let pins = [],
  line,
  renderer,
  frame,
  busy = false,
  pending,
  scheduled;
const saved = new Map();

// Keep input and marker transforms on the UI thread. Only one render and the
// newest pending view are retained, so older gestures cannot build up a queue.
function fallback() {
  renderer?.terminate();
  renderer = null;
  busy = false;
  for (const [type, payload] of saved) update(type, payload);
  requestDraw(false);
}
if (
  typeof OffscreenCanvas !== "undefined" &&
  typeof OffscreenCanvas.prototype.transferToImageBitmap === "function"
) {
  try {
    renderer = new Worker("/render-worker.js", { type: "module" });
    renderer.onerror = fallback;
    renderer.onmessage = ({ data: { view, bitmap } }) => {
      busy = false;
      if (!bitmap) {
        fallback();
        return;
      }
      // A previous view may have finished while the user was already zooming away.
      if (!frame || !pending || fits(view, 0) || !fits(frame, 0)) {
        if (canvas.width !== bitmap.width) canvas.width = bitmap.width;
        if (canvas.height !== bitmap.height) canvas.height = bitmap.height;
        canvas.getContext("2d", { alpha: false }).drawImage(bitmap, 0, 0);
        present(view);
      }
      bitmap.close();
      if (pending) queue();
    };
  } catch {
    fallback();
  }
}
function change(type, payload) {
  saved.set(type, payload);
  if (renderer) renderer.postMessage({ type, payload });
  else update(type, payload);
  requestDraw(false);
}
export function base(data) {
  change("base", data);
}
export function geometry({ c, s }) {
  change("geometry", { c, s });
}
export function paint(values, mode = "reach", finals, hi) {
  change("paint", { values, mode, finals, hi });
}
export function showStreets(data) {
  change("streets", data.buffer);
}
function present(view) {
  frame = view;
  canvas.style.width = view.W + "px";
  canvas.style.height = view.H + "px";
  transform();
}
function transform() {
  if (!frame) return;
  const scale = 2 ** (map.getZoom() - frame.z),
    origin = map.getPixelOrigin();
  L.DomUtil.setTransform(
    canvas,
    L.point(frame.x * scale - origin.x, frame.y * scale - origin.y),
    scale,
  );
}
function fits(view, margin) {
  const size = map.getSize(),
    scale = 2 ** (map.getZoom() - view.z);
  const top = map.getPixelOrigin().add(map.containerPointToLayerPoint([0, 0]));
  const dx = top.x - view.x * scale,
    dy = top.y - view.y * scale;
  return (
    dx >= margin &&
    dy >= margin &&
    dx + size.x + margin <= view.W * scale &&
    dy + size.y + margin <= view.H * scale
  );
}
function requestDraw(quick) {
  if (!map._loaded) return;
  pending = { quick };
  if (!busy) queue();
}
function queue() {
  if (scheduled) return;
  scheduled = requestAnimationFrame(() => {
    scheduled = null;
    const { quick } = pending;
    pending = null;
    const size = map.getSize(),
      z = map.getZoom();
    // Draw ahead of the viewport, with extra space during fast zoom-outs.
    const pullingBack = quick && frame && z < frame.z;
    const pad = Math.min(
      pullingBack ? 480 : 300,
      Math.round(Math.max(size.x, size.y) * (pullingBack ? 0.52 : 0.28)),
    );
    const { x, y } = map
      .getPixelOrigin()
      .add(map.containerPointToLayerPoint([-pad, -pad]));
    const view = {
      x,
      y,
      z,
      W: size.x + 2 * pad,
      H: size.y + 2 * pad,
      D: quick ? 1 : Math.min(2, window.devicePixelRatio),
      quick,
    };
    if (renderer) {
      busy = true;
      renderer.postMessage({ type: "frame", payload: view });
    } else {
      render(canvas, view);
      present(view);
    }
  });
}
export function markers(points, nodes) {
  pins.forEach((p) => p.remove());
  pins = [];
  line?.remove();
  points.forEach(([x, y, name], i) => {
    let p = L.marker([y, x], {
      icon: L.divIcon({
        html: i ? "B" : "A",
        className: "pin" + (i ? " end" : ""),
        iconSize: [29, 29],
      }),
      title: name,
    }).addTo(map);
    const el = document.createElement("span");
    el.textContent = name;
    p.bindTooltip(el, {
      direction: "top",
      offset: [0, -12],
      permanent: points.length === 1,
    }).openTooltip();
    pins.push(p);
  });
  if (nodes?.length)
    line = L.polyline(nodes, {
      color: "#12294a",
      weight: 4,
      opacity: 0.9,
      interactive: false,
    }).addTo(map);
}

map.on("move", () => {
  transform();
  if (frame && (!fits(frame, 90) || map.getZoom() - frame.z > 1.3))
    requestDraw(true);
});
map.on("moveend resize", () => requestDraw(false));
document.fonts.ready.then(() => requestDraw(false));
