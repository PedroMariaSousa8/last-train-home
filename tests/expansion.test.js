import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { network } from "../public/engine.js";
import { parseStreets } from "../public/streets.js";
import { artifacts, dataset } from "../public/dataset.js";
const file = (name) => readFileSync("public/" + name);
const json = (name) => JSON.parse(gunzipSync(file(name)));
for (const r of [0, 1]) {
  test("Regional streets, accents and visible paths " + r, () => {
    const raw = gunzipSync(
      Buffer.concat([0, 1, 2].map((n) => file(r + ".r" + n))),
    );
    const streets = parseStreets(
      raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length),
    );
    assert.ok(streets.count > 150000);
    const hits = streets.lookup(
      r ? "santa catarina porto" : "rua augusta lisboa",
    );
    const street = hits.find(
      (row) => row.name === (r ? "Rua de Santa Catarina" : "Rua Augusta"),
    );
    assert.ok(street);
    const { lon, lat } = street,
      scale = 256 * 2 ** 17;
    const x = (0.5 + lon / 360) * scale,
      y =
        (0.5 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / (2 * Math.PI)) *
        scale;
    const paths = streets.visible(17, x - 200, y - 200, 400, 400);
    assert.ok(paths[2].length + paths[3].length > 0);
    assert.ok(
      streets.lookup(r ? "rua de sao joao porto" : "rua de sao nicolau lisboa")
        .length,
    );
  });
  test("Published local buses connect to walking samples " + r, () => {
    const schedule = json(r + ".s"),
      walk = json(r + ".a"),
      n = network(schedule, walk);
    const { s, p, dates } = schedule;
    for (const op of r ? ["unir"] : ["mobi", "tcb"]) {
      if (dates[1] === "20261228") {
        assert.ok(n.meta[op] & 2);
        if (op !== "mobi")
          assert.equal(n.meta[op] >>> dates.indexOf("20270101"), 0);
      }
      if (!n.meta[op]) continue; // An expired plan must not be extended to pass a test.
      const stops = s.flatMap((v, i) => (v[3] === op ? [i] : []));
      assert.ok(
        stops.some((i) => walk.w[i].some((x, j) => j % 2 === 0 && x >= 0)),
      );
      assert.ok(
        stops.some((i) =>
          walk.w[i].some((x, j) => j % 2 === 0 && x < 0 && s[-x - 1][3] !== op),
        ),
      );
      const first = p.find(
        ([, a, trips]) =>
          s[a[0]][3] === op &&
          !(a[3] & 1) &&
          trips.some(([, m]) => m & 0x7ffffffe),
      );
      if (!first) continue;
      const [line, a, trips] = first,
        [time, mask] = trips.find(([, m]) => m & 0x7ffffffe);
      const day = 31 - Math.clz32(mask & 0x7ffffffe);
      const opt = {
        day,
        origin: { s: a[0] },
        walk: 0,
        speed: 4.5,
        transfers: 0,
        duration: 90,
        buffer: 3,
      };
      assert.ok(
        n.departures(opt, time - 2, time + 1).some((d) => d.line === line),
      );
      const run = n.run(opt, time - 2, null, true);
      assert.ok(run.stops > 0);
    }
  });
}
test("Each update asset has a same-site endpoint and a published checksum", () => {
  const rewrites = JSON.parse(readFileSync("vercel.json")).rewrites;
  const hashes = JSON.parse(file("network.json"));
  for (const name of artifacts) {
    assert.match(hashes[name], /^[a-f0-9]{64}$/);
    assert.ok(
      rewrites.some(
        (r) =>
          r.source === "/current/" + name &&
          r.destination === "/api/current?asset=" + name,
      ),
    );
    assert.ok(file(name).length <= 4200000);
  }
});
test("A mixed update falls back to the complete bundled set", async (t) => {
  const digest = async (s) =>
    Buffer.from(await crypto.subtle.digest("SHA-256", Buffer.from(s))).toString(
      "hex",
    );
  const bundled = { a: await digest("a"), b: await digest("b") },
    latest = { a: await digest("A"), b: await digest("B") };
  globalThis.location = { hostname: "example.org" };
  t.after(() => delete globalThis.location);
  t.mock.method(
    globalThis,
    "fetch",
    async (path) =>
      new Response(
        {
          "/network.json": JSON.stringify(bundled),
          "/current/network.json": JSON.stringify(latest),
          "/a": "a",
          "/b": "b",
          "/current/a": "A",
          "/current/b": "corrupt",
        }[path],
      ),
  );
  const bytes = await dataset(["a", "b"]);
  assert.deepEqual(
    bytes.map((v) => Buffer.from(v).toString()),
    ["a", "b"],
  );
});
