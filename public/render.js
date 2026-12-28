import { parseStreets } from "./streets.js";
let layers = {},
  labels = [],
  cells = [],
  values,
  stops = [],
  detail,
  mode = "reach",
  finals,
  hi;
const proj = ([lon, lat]) => [
  256 * (0.5 + lon / 360),
  256 * (0.5 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / (2 * Math.PI)),
];
function base(bytes) {
  const data = JSON.parse(new TextDecoder().decode(bytes));
  layers = {};
  labels = [];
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
}
export function update(type, payload) {
  if (type === "base") base(payload);
  if (type === "streets") detail = parseStreets(payload);
  if (type === "geometry") {
    cells = payload.c.map(proj);
    stops = payload.s.map((s) => proj(s.slice(1)));
  }
  if (type === "paint") {
    ({ values, mode, finals, hi } = payload);
  }
}
export function render(canvas, { x, y, W, H, D, z, quick }) {
  const ctx = canvas.getContext("2d", { alpha: false });
  const scale = 2 ** z;
  if (canvas.width !== Math.floor(W * D)) canvas.width = Math.floor(W * D);
  if (canvas.height !== Math.floor(H * D)) canvas.height = Math.floor(H * D);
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
  if (roads && (!quick || z >= 15))
    detail.label(ctx, roads, z, x, y, W, H, boxes);
}
