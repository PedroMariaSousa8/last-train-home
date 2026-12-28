import test from "node:test";
import assert from "node:assert/strict";
import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { network } from "../public/engine.js";
const options = {
  day: 1,
  duration: 90,
  walk: 800,
  speed: 4.5,
  buffer: 3,
  transfers: 3,
  origin: { s: 0 },
  late: 5,
};
const make = (mask = 2, board = 0, exit = 0) =>
  network(
    {
      dates: ["0", "1", "2", "3"],
      s: ["a", "b", "c", "d"].map((name) => [name, 0, 0, "rail"]),
      p: [
        ["A", [0, 0, 0, board, 1, 300, 300, exit], [[86460, mask, "A1"]]],
        ["B", [2, 0, 0, 0, 3, 200, 200, 0], [[87060, mask, "B1"]]],
      ],
    },
    {
      c: [
        [0, 0, 100, 0],
        [1, 1, 80, 0],
      ],
      n: ["Town"],
      w: [[], [-3, 150, 0, 100], [], [1, 200, 0, 100]],
    },
  );
test("overnight transfer, final walk, overlapping cell counted once", () => {
  const r = make().run(options, 86400, null, true);
  assert.equal(r.pop, 180);
  assert.equal(r.journey({ c: 1 }).arrival, 87420);
  assert.equal(r.journey({ c: 1 }).legs.length, 2);
});
test("previous service day, exceptions and midnight", () => {
  assert.equal(make(1).run(options, 0).pop, 180);
  assert.equal(make(2).run(options, 0).pop, 0);
});
test("pickup, dropoff, travel and transfer constraints", () => {
  assert.equal(make(2, 1).run(options, 86400).pop, 0);
  assert.equal(make(2, 0, 2).run(options, 86400).pop, 0);
  for (let limit of [
    { walk: 120 },
    { buffer: 4 },
    { transfers: 0 },
    { duration: 10 },
  ])
    assert.equal(make().run({ ...options, ...limit }, 86400).pop, 100);
});
test("last second threshold, simulated gain, cancellation, negative impact", () => {
  const n = make(),
    x = n.departures(options, 86400, 86461)[0];
  assert.equal(x.last, 86460);
  assert.equal(n.run(options, x.last + 1).pop, 0);
  assert.equal(n.run(options, x.last + 1, { ...x, shift: 5 }).pop, 100);
  assert.equal(n.run(options, x.last, { ...x, shift: 5 }).pop, 100);
  assert.equal(n.run(options, x.last, { ...x, cancel: true }).pop, 0);
  assert.equal(
    n.run(options, x.last, { ...x, extra: true, shift: 5 }).pop,
    180,
  );
});
for (let j of [0, 1])
  test(["Lisbon", "Porto"][j] + " published snapshot integrity", () => {
    let [s, a] = ["s", "a"].map((k) =>
      JSON.parse(gunzipSync(readFileSync("public/" + j + "." + k))),
    );
    assert.equal(a.w.length, s.s.length);
    assert.equal(a.n.length, j ? 17 : 18);
    assert.ok(a.c.length > 30000);
    assert.ok(s.s.length > (j ? 2200 : 12000));
    for (let [line, v] of s.p)
      for (let k = 0; k < v.length; k += 4) {
        assert.ok(s.s[v[k]]);
        assert.ok(v[k + 2] >= v[k + 1]);
        if (k) assert.ok(v[k + 1] >= v[k - 2], line);
      }
    const n = network(s, a),
      origin = {
        s: s.s.findIndex(
          (v) => v[0] === (j ? "Porto Sao Bento" : "Cais do Sodre"),
        ),
      };
    const r = n.run({ ...options, origin }, 81000, null, true);
    assert.ok(r.pop > 0);
    if (s.dates[1] === "20261227") {
      let route = r.journey({
        s: s.s.findIndex((v) => v[0] === (j ? "Espinho" : "Cascais")),
      });
      assert.equal(route.arrival, j ? 83730 : 83460);
      assert.equal(route.legs[0].trip.code, j ? "15761" : "19103");
    }
  });
test("regional checksums match the published pairs", async () => {
  const { createHash } = await import("node:crypto");
  const manifest = JSON.parse(readFileSync("public/network.json"));
  assert.equal(Object.keys(manifest).length, 12);
  for (const [name, hash] of Object.entries(manifest))
    assert.equal(
      createHash("sha256")
        .update(readFileSync("public/" + name))
        .digest("hex"),
      hash,
    );
});
