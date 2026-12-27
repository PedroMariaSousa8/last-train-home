import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { network } from "../public/engine.js";
import { venues, venueOrigin } from "../public/venues.js";
for (const [region, places] of venues.entries())
  test("Venue pedestrian connections in " + ["Lisboa", "Porto"][region], () => {
    const net = network(
      ...["s", "a"].map((k) =>
        JSON.parse(gunzipSync(readFileSync("public/" + region + "." + k))),
      ),
    );
    for (const place of places) {
      const origin = venueOrigin(place, net.info.c);
      assert.ok(origin, place[0]);
      const d = net.departures(
        { origin, walk: 800, speed: 4.5, day: 1 },
        0,
        86400,
      );
      assert.ok(d.length, place[0]);
      assert.ok(
        d.every((x) => x.dep - x.last >= Math.ceil((origin.gap * 3.6) / 4.5)),
        place[0],
      );
    }
  });
