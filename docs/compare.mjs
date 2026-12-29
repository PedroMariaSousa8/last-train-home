// Run from the repository root. See method.md for the archived revision.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";

const root = pathToFileURL(resolve(process.argv[2] || ".", "public") + "/");
const { network } = await import(new URL("engine.js", root));
const { venueOrigin, venues } = await import(new URL("venues.js", root));
const read = (file) => JSON.parse(gunzipSync(readFileSync(new URL(file, root))));
const timetable = read("0.s");
const access = read("0.a");
const model = network(timetable, access);
const options = {
  day: timetable.dates.indexOf("20261229"),
  origin: venueOrigin(venues[0].find(([name]) => name === "MEO Arena"), access.c),
  walk: 800, speed: 4.5, transfers: 3, buffer: 3, duration: 90,
};
if (options.day < 1 || options.day >= timetable.dates.length - 1)
  throw new Error("Use the archived timetable described in docs/method.md.");

const start = 25 * 3600;
const times = [23 * 3600 + 1800, 24 * 3600 + 900, start];
for (const time of times) {
  const result = model.run(options, time);
  const clock = new Date(time * 1000).toISOString().slice(11, 16);
  console.log(clock, Math.round(result.pop), "residents in reach");
}
const trip = model.departures(options, start - 600, start).find(
  (x) => x.code === "18204" && x.dep === start + 480 &&
    timetable.s[x.i][0] === "Lisboa Oriente" && timetable.s[x.to][0] === "Sintra"
);
if (!trip) throw new Error("The archived 01:08 service was not found.");
const before = model.run(options, start);
const after = model.run(options, start, { ...trip, shift: 10 });
console.log("01:00 with CP 18204 ten minutes later", Math.round(after.pop));
console.log("Net change", Math.round(after.pop - before.pop));
