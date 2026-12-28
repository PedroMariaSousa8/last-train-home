import { dataset, parts, unpack } from "./dataset.js";

export async function streetMap(region) {
  const files = await dataset(parts.map((k) => region + "." + k));
  return parseStreets(await unpack(files).arrayBuffer());
}
const normal = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
export function parseStreets(buffer) {
  const length = new DataView(buffer).getUint32(0, true);
  const { groups, names, areas, search, count } = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 4, length)),
  );
  const data = new Uint8Array(buffer, 4 + length);
  const labels = names.map(normal),
    places = areas.map((a) => normal(a.join(" ")));
  function lookup(value, limit = 12, center) {
    const words = normal(value).split(/\s+/);
    const hits = [];
    if (value.trim().length < 2) return hits;
    for (const [id, area, x, y] of search) {
      const street = labels[id],
        place = places[area];
      if (
        !words.every((w) => street.includes(w) || place.includes(w)) ||
        !words.some((w) => street.includes(w))
      )
        continue;
      const pos = street.indexOf(words.join(" "));
      const distance = center
        ? Math.hypot((x / 1e6 - center.lng) * 0.78, y / 1e6 - center.lat)
        : 0;
      const score =
        (pos < 0 ? 100 : pos) +
        (street === words.join(" ") ? 0 : 1) +
        distance +
        street.length / 100;
      hits.push({
        score,
        name: names[id],
        area: areas[area].join(" · "),
        lon: x / 1e6,
        lat: y / 1e6,
      });
    }
    return hits.sort((a, b) => a.score - b.score).slice(0, limit);
  }
  function decode(start, end) {
    let x = 0,
      y = 0,
      i = start;
    function read() {
      let n = 0,
        s = 0,
        b;
      do {
        b = data[i++];
        n |= (b & 127) << s;
        s += 7;
      } while (b & 128);
      return n;
    }
    const lines = [];
    while (i < end) {
      const kind = data[i++],
        id = read(),
        n = read();
      const points = new Int32Array(n * 2);
      let l = Infinity,
        r = -Infinity,
        t = Infinity,
        b = -Infinity;
      for (let j = 0; j < n * 2;) {
        const dx = read(),
          dy = read();
        x += (dx >>> 1) ^ -(dx & 1);
        y += (dy >>> 1) ^ -(dy & 1);
        points[j++] = x;
        points[j++] = y;
        l = Math.min(l, x);
        r = Math.max(r, x);
        t = Math.min(t, y);
        b = Math.max(b, y);
      }
      lines.push({ kind, id, points, l, t, r, b });
    }
    if (i !== end) throw Error("Invalid street geometry");
    return lines;
  }
  const cache = new Map();
  function visible(z, x, y, w, h) {
    const scale = 2 ** (z - 18),
      left = x / scale,
      top = y / scale,
      right = (x + w) / scale,
      bottom = (y + h) / scale;
    const paths = [[], [], [], [], []];
    let min = z < 13.75 ? 2 : z < 15 ? 1 : 0;
    for (const [l, t, r, b, start, end] of groups) {
      if (l > right || t > bottom || r < left || b < top) continue;
      const lines = cache.get(start) || decode(start, end);
      cache.delete(start);
      cache.set(start, lines);
      for (const line of lines) {
        if (
          line.kind >= min &&
          line.l <= right &&
          line.t <= bottom &&
          line.r >= left &&
          line.b >= top
        )
          paths[line.kind].push(line);
      }
    }
    while (cache.size > 110) cache.delete(cache.keys().next().value);
    return paths;
  }
  function draw(ctx, z, x, y, w, h) {
    const lines = visible(z, x, y, w, h);
    const s = 2 ** (z - 18),
      unit = Math.min(2.2, 2 ** ((z - 16) * 0.52));
    const widths = [1, 1.9, 3.8, 5, 7].map((a) => Math.max(1, a * unit));
    const paths = lines.map((group) => {
      const path = new Path2D();
      for (const { points: p } of group) {
        path.moveTo(p[0] * s - x, p[1] * s - y);
        for (let i = 2; i < p.length; i += 2)
          path.lineTo(p[i] * s - x, p[i + 1] * s - y);
      }
      return path;
    });
    ctx.save();
    ctx.lineJoin = ctx.lineCap = "round";
    if (z >= 15) {
      ctx.strokeStyle = "#c9c9c2";
      for (let i = 1; i < 5; i++) {
        ctx.lineWidth = widths[i] + 1.4;
        ctx.stroke(paths[i]);
      }
    }
    for (let i = 0; i < 5; i++) {
      ctx.setLineDash(i ? [] : [2, 3]);
      ctx.strokeStyle = i === 0 ? "#aeada3" : i === 4 ? "#fff2cb" : "#fffefa";
      ctx.lineWidth = widths[i];
      ctx.stroke(paths[i]);
    }
    ctx.restore();
    return lines;
  }
  function label(ctx, lines, z, x, y, w, h, boxes) {
    if (z < 14.5) return;
    const s = 2 ** (z - 18),
      used = new Set();
    ctx.save();
    ctx.font = (z >= 17 ? 12 : 11) + "px Plex,Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#4a5254";
    ctx.strokeStyle = "rgba(255,255,251,.95)";
    ctx.lineWidth = 3.1;
    for (let k = 4; k >= (z < 16 ? 2 : 0); k--)
      for (const { points: p, id, l, t, r, b } of lines[k]) {
        if (!id || used.has(id) || (r - l + b - t) * s < 42) continue;
        const text = names[id],
          len = ctx.measureText(text).width;
        if (Math.hypot(r - l, b - t) * s < len + 6) continue;
        // Find a reasonably straight, visible stretch long enough for the name.
        for (let a = 0; a < p.length - 2; a += 2) {
          let u = p[a] * s - x,
            v = p[a + 1] * s - y;
          if (u < -len || v < -len || u > w + len || v > h + len) continue;
          let j = a + 2,
            d = 0;
          for (; j < p.length; j += 2) {
            d += Math.hypot(p[j] - p[j - 2], p[j + 1] - p[j - 1]) * s;
            if (d >= len + 5) break;
          }
          if (j >= p.length) break;
          let dx = (p[j] - p[a]) * s,
            dy = (p[j + 1] - p[a + 1]) * s;
          if (Math.hypot(dx, dy) < d * 0.96) continue;
          const cx = u + dx / 2,
            cy = v + dy / 2;
          if (cx < 0 || cy < 0 || cx > w || cy > h) continue;
          let angle = Math.atan2(dy, dx);
          if (dx < 0) angle += Math.PI;
          let rx = 9 + (Math.abs(Math.cos(angle)) * len) / 2,
            ry = 10 + (Math.abs(Math.sin(angle)) * len) / 2;
          if (
            boxes.some(
              ([u, v, bh, bv = 12]) =>
                Math.abs(u - cx) < bh + rx && Math.abs(v - cy) < bv + ry,
            )
          )
            continue;
          boxes.push([cx, cy, rx, ry]);
          used.add(id);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(angle);
          ctx.strokeText(text, 0, 0);
          ctx.fillText(text, 0, 0);
          ctx.restore();
          break;
        }
      }
    ctx.restore();
  }
  return { buffer, count, lookup, draw, label, visible };
}
