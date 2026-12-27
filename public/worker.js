import { network } from "./engine.js";
const pause = () => new Promise((r) => setTimeout(r, 0));
let net,
  seq = 0;
async function load(path, hash) {
  const r = await fetch(path);
  if (!r.ok) throw Error(path);
  const bytes = await r.arrayBuffer();
  if (hash) {
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const hex = Array.from(new Uint8Array(digest), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("");
    if (hex !== hash) throw Error("Network version mismatch");
  }
  return new Response(
    new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
  ).json();
}
async function regionalNetwork(region) {
  const files = ["s", "a"].map((k) => region + "." + k);
  // A refresh never mixes a new walking index with an old timetable.
  const read = async (prefix, manifest) =>
    network(
      ...(await Promise.all(files.map((f) => load(prefix + f, manifest?.[f])))),
    );
  const bundled = await fetch("network.json")
    .then((r) => r.json())
    .catch(() => null);
  if (bundled && location.hostname.endsWith("vercel.app")) {
    try {
      const latest = await fetch("/current/network.json", {
        signal: AbortSignal.timeout(1600),
      }).then((r) => r.json());
      if (
        files.every((f) => /^[a-f0-9]{64}$/.test(latest[f])) &&
        files.some((f) => latest[f] !== bundled[f])
      ) {
        return await read("/current/", latest);
      }
    } catch {
      /* Cold starts and offline sessions can still use the packaged network. */
    }
  }
  return read("", bundled);
}
self.onmessage = async ({ data }) => {
  const { region, opt, time, job, edit, task, range } = data;
  const key = ++seq,
    send = (x) => {
      if (key === seq) postMessage({ job, ...x });
    };
  try {
    if (region != null) {
      net = await regionalNetwork(region);
      send({ info: net.info });
      return;
    }
    const { c } = net.info;
    let base = net.run(opt, time, null, true);
    const result = edit ? net.run(opt, time, edit, true) : base;
    const later = net.run(opt, time + opt.late * 60, edit);
    const dest = opt.dest,
      route = result.journey(dest);
    let gain = 0,
      loss = 0,
      risk = 0;
    let mask = new Int16Array(c.length);
    for (let i = 0; i < c.length; i++) {
      const yes = result.arr[i] < 1e8,
        was = base.arr[i] < 1e8;
      if (yes && !was) gain += c[i][2];
      if (!yes && was) loss += c[i][2];
      if (yes && later.arr[i] >= 1e8) risk += c[i][2];
      mask[i] = !yes
        ? was
          ? -2
          : 0
        : !was
          ? -3
          : later.arr[i] >= 1e8
            ? -1
            : Math.max(1, Math.ceil((result.arr[i] - time) / 60));
    }
    const options = net.departures(opt, time - 1800, time + 3600);
    send({
      summary: {
        mask,
        pop: result.pop,
        stops: result.stops,
        count: result.count,
        gain,
        loss,
        risk,
        route,
        options: options.reverse(),
        best: result.best,
        arr: result.arr,
      },
    });
    await pause();
    if (key !== seq) return;
    if (task === "sim") {
      const seen = new Set(),
        rows = [];
      for (let x of options
        .slice()
        .reverse()
        .filter((x) => x.last < time)) {
        if (seen.has(x.key)) continue;
        seen.add(x.key);
        for (let shift of [5, 10, 15, 20, 30]) {
          if (x.last + shift * 60 < time) continue;
          const trial = net.run(opt, time, { ...x, shift });
          let add = 0,
            drop = 0;
          for (let i = 0; i < c.length; i++) {
            if (trial.arr[i] < 1e8 && base.arr[i] >= 1e8) add += c[i][2];
            if (trial.arr[i] >= 1e8 && base.arr[i] < 1e8) drop += c[i][2];
          }
          rows.push({ ...x, shift, add, drop, net: add - drop });
        }
        await pause();
        if (key !== seq) return;
        if (seen.size >= 15) break;
      }
      send({
        rows: rows.sort((a, b) => b.net - a.net || a.shift - b.shift),
        tested: seen.size,
      });
      return;
    }
    if (task === "event") {
      let rows = [];
      for (let t = range[0]; t <= range[1]; t += 300) {
        let r = net.run(opt, t + range[2]);
        rows.push({ time: t, pop: r.pop, stops: r.stops });
        await pause();
        if (key !== seq) return;
      }
      send({ events: rows });
      return;
    }
    if (task === "last") {
      let times = [
        ...new Set(net.departures(opt, range[0], range[1]).map((x) => x.last)),
      ];
      if (!times.includes(range[1])) times.unshift(range[1]);
      const final = new Int32Array(c.length).fill(-1),
        cuts = [];
      let latest = null,
        processed = 0;
      for (let t of times) {
        let r = net.run(opt, t, null, !!dest && !latest);
        if (dest && !latest && r.journey(dest)) {
          latest = { t, route: r.journey(dest) };
          send({ early: latest });
        }
        if (++processed % 8 === 0 && !latest)
          send({ progress: Math.round((100 * processed) / times.length) });
        let groups = {};
        for (let i = 0; i < c.length; i++)
          if (final[i] < 0 && r.arr[i] < 1e8) {
            final[i] = t;
            const id = c[i][3];
            groups[id] = (groups[id] || 0) + c[i][2];
          }
        if (t !== range[1])
          for (let [id, pop] of Object.entries(groups))
            cuts.push({ id: +id, pop, t });
        await pause();
        if (key !== seq) return;
      }
      send({ cuts: cuts.sort((a, b) => b.pop - a.pop), latest, final });
      return;
    }
    if (range) {
      const series = [];
      for (let t = range[0]; t <= range[1]; t += 600) {
        const row = net.run(opt, t, edit);
        series.push(row.pop);
        if (series.length % 4 === 0) {
          await pause();
          if (key !== seq) return;
        }
      }
      send({ series });
    }
  } catch (e) {
    send({ error: e.message });
  }
};
