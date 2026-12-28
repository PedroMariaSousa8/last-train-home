export const map = L.map("map", {
  zoomControl: false,
  attributionControl: false,
  zoomSnap: 0.25,
  minZoom: 9,
  maxZoom: 19,
  scrollWheelZoom: false,
  doubleClickZoom: false,
  inertia: true,
  inertiaDeceleration: 2600,
  inertiaMaxSpeed: 2200,
  bounceAtZoomLimits: false,
  zoomAnimation: false,
  preferCanvas: true,
});
const canvas = L.DomUtil.create(
    "canvas",
    "leaflet-layer",
    map.getPane("overlayPane"),
  ),
  ctx = canvas.getContext("2d");
canvas.style.pointerEvents = "none";
canvas.style.transformOrigin = "0 0";
let frame, detail;
export function showStreets(data) {
  detail = data;
  draw();
}
let layers = {},
  labels = [],
  cells = [],
  values,
  stops = [],
  pins = [],
  line,
  selected,
  mode = "reach",
  finals,
  region,
  hi;
const proj = ([x, y]) => {
  let p = map.project([y, x], 0);
  return [p.x, p.y];
};
export function base(data, r) {
  region = r;
  layers = {};
  labels = [];
  cells = [];
  stops = [];
  values = null;
  const names = new Set();
  for (let [k, a, b, c] of data) {
    if (k === "label") {
      if (!names.has(a)) labels.push([a, proj(b), c]);
      names.add(a);
      continue;
    }
    let pts = a.map(proj),
      x = pts.map((p) => p[0]),
      y = pts.map((p) => p[1]);
    (layers[k] ??= []).push([
      pts,
      Math.min(...x),
      Math.min(...y),
      Math.max(...x),
      Math.max(...y),
    ]);
  }
  labels.sort(
    (a, b) =>
      "city town suburb village neighbourhood".indexOf(a[2]) -
      "city town suburb village neighbourhood".indexOf(b[2]),
  );
  draw();
}
export function geometry(info) {
  cells = info.c.map(proj);
  stops = info.s.map((s) => proj(s.slice(1)));
  draw();
}
export function paint(v, m = "reach", f, h) {
  values = v;
  mode = m;
  finals = f;
  hi = h;
  draw();
}
function draw(moving = false) {
  if (!map._loaded) return;
  const quick = moving === true;
  const size = map.getSize(),
    D = Math.min(2, window.devicePixelRatio),
    z = map.getZoom(),
    scale = 2 ** z;
  const pad = Math.min(180, Math.round(Math.max(size.x, size.y) * 0.18));
  const pt = map.containerPointToLayerPoint([-pad, -pad]);
  const { x, y } = map.getPixelOrigin().add(pt),
    W = size.x + 2 * pad,
    H = size.y + 2 * pad;
  frame = { x, y, W, H, z };
  L.DomUtil.setTransform(canvas, pt, 1);
  if (
    canvas.width !== Math.floor(W * D) ||
    canvas.height !== Math.floor(H * D)
  ) {
    canvas.width = W * D;
    canvas.height = H * D;
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
  }
  ctx.setTransform(D, 0, 0, D, 0, 0);
  let roads;
  ctx.fillStyle = "#f1efe9";
  ctx.fillRect(0, 0, W, H);
  for (const [k, col, w] of [
    ["u", "#e4e3de"],
    ["g", "#d6e1d1"],
    ["s", "#fffefa", z > 11 ? 1.6 : 0.85],
    ["m", "#ffffff", z > 11 ? 3 : 1.55],
    ["w", "#bad6df"],
    ["r", "#929999", 0.8],
  ]) {
    if (detail && z >= (quick ? 14 : 13) && (k === "s" || k === "m")) continue;
    ctx.fillStyle = ctx.strokeStyle = col;
    ctx.lineWidth = w || 1;
    ctx.beginPath();
    for (let [pts, l, t, r, b] of layers[k] || []) {
      if (
        l * scale > x + W ||
        r * scale < x ||
        t * scale > y + H ||
        b * scale < y
      )
        continue;
      ctx.moveTo(pts[0][0] * scale - x, pts[0][1] * scale - y);
      for (let p of pts) ctx.lineTo(p[0] * scale - x, p[1] * scale - y);
      if (!w) ctx.closePath();
    }
    if (w) ctx.stroke();
    else ctx.fill();
  }
  if (detail && z >= (quick ? 14 : 13)) roads = detail.draw(ctx, z, x, y, W, H);
  const radius = Math.min(10, Math.max(1.05, scale * 0.00085));
  const colors = [
    "#2553c8",
    "#e38721",
    "#20a780",
    "#b03340",
    "#738092",
    "#113c96",
    "#537edf",
    "#92b4ef",
  ];
  let groups = colors.map(() => []);
  for (let i = 0; i < cells.length; i++) {
    const [a, b] = cells[i],
      u = a * scale - x,
      v = b * scale - y;
    if (u < 0 || u > W || v < 0 || v > H) continue;
    let val = values?.[i] || 0,
      k =
        val === 0
          ? 4
          : val === -1
            ? 1
            : val === -2
              ? 3
              : val === -3
                ? 2
                : mode === "duration"
                  ? val <= 30
                    ? 5
                    : val <= 60
                      ? 6
                      : 7
                  : 0;
    if (hi != null) k = finals?.[i] === hi ? 3 : 4;
    groups[k].push(u, v);
  }
  for (let i of [4, 7, 6, 5, 0, 1, 2, 3]) {
    ctx.fillStyle = colors[i];
    ctx.globalAlpha = i === 4 ? 0.29 : z >= 15 ? 0.6 : 0.78;
    ctx.beginPath();
    let r = i === 4 ? radius * 0.46 : radius;
    for (let j = 0; j < groups[i].length; j += 2) {
      let a = groups[i][j],
        b = groups[i][j + 1];
      ctx.moveTo(a + r, b);
      ctx.arc(a, b, r, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (z >= 13) {
    ctx.lineWidth = 1.5;
    ctx.fillStyle = "white";
    ctx.strokeStyle = "#25364b";
    ctx.beginPath();
    for (const [a, b] of stops) {
      let u = a * scale - x,
        v = b * scale - y;
      if (u >= 0 && u < W && v >= 0 && v < H) {
        ctx.moveTo(u + 3, v);
        ctx.arc(u, v, 3, 0, Math.PI * 2);
      }
    }
    ctx.fill();
    ctx.stroke();
  }
  let boxes = [];
  ctx.lineJoin = "round";
  ctx.textAlign = "center";
  for (let [name, [a, b], type] of labels) {
    if (
      (type !== "city" && z < 10.5) ||
      (!["city", "town"].includes(type) && z < 11.75)
    )
      continue;
    let u = a * scale - x,
      v = b * scale - y;
    if (u < 0 || u > W || v < 0 || v > H) continue;
    let capital = ["Lisboa", "Porto"].includes(name),
      big = type === "city";
    let font = capital ? 20 : big ? 14 : 12;
    ctx.font = (big ? "600 " : "400 ") + font + "px Plex,Arial";
    let width = ctx.measureText(name).width * 0.5 + 7;
    if (
      boxes.some(
        ([cx, cy, w]) => Math.abs(cx - u) < w + width && Math.abs(cy - v) < 22,
      )
    )
      continue;
    boxes.push([u, v, width]);
    ctx.fillStyle = big ? "#293841" : "#465462";
    ctx.strokeStyle = "#fcfcf6ef";
    ctx.lineWidth = 3.6;
    ctx.strokeText(name, u, v);
    ctx.fillText(name, u, v);
  }
  if (roads && !quick) detail.label(ctx, roads, z, x, y, W, H, boxes);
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
// Move a padded frame on the compositor between full vector redraws.
map.on("move", () => {
  if (!frame) return;
  const scale = 2 ** (map.getZoom() - frame.z),
    origin = map.getPixelOrigin();
  const corner = L.point(
    frame.x * scale - origin.x,
    frame.y * scale - origin.y,
  );
  const size = map.getSize(),
    pos = map.layerPointToContainerPoint(corner);
  if (
    pos.x > 0 ||
    pos.y > 0 ||
    pos.x + frame.W * scale < size.x ||
    pos.y + frame.H * scale < size.y ||
    scale > 2.25
  )
    draw(true);
  else L.DomUtil.setTransform(canvas, corner, scale);
});
map.on("moveend resize", draw);
document.fonts.ready.then(draw);
