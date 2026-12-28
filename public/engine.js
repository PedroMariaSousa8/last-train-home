/* Time-dependent round scan. Times are integer seconds relative to the selected date.
   A pattern groups trips with identical stop sequences, offsets and pickup rules. */
export function network({ s, p, dates, hash }, { c, w, n }) {
  const boards = s.map(() => []),
    access = c.map(() => []),
    meta = {};
  for (let i = 0; i < p.length; i++) {
    const [, a, trips] = p[i],
      k = s[a[0]][3];
    for (let j = 0; j < a.length - 4; j += 4)
      if (!(a[j + 3] & 1)) boards[a[j]].push(i, j);
    for (const [, mask] of trips) meta[k] = (meta[k] || 0) | mask;
  }
  for (let i = 0; i < w.length; i++)
    for (let j = 0; j < w[i].length; j += 2) {
      let x = w[i][j];
      if (x >= 0) access[x].push(i, w[i][j + 1]);
    }
  let day = -1,
    all;
  function setDate(d) {
    if (day === d) return;
    if (d < 1 || d >= dates.length - 1) throw Error("Date outside archive");
    day = d;
    all = p.map(([l, a, trips], id) => {
      let xs = [];
      for (let diff = -1; diff <= Math.min(2, dates.length - day - 1); diff++)
        for (let i = 0; i < trips.length; i++) {
          const [t, m, code] = trips[i];
          if ((m >>> (day + diff)) & 1)
            xs.push({
              t: t + diff * 86400,
              id,
              key: id + "/" + diff + "/" + i,
              code,
            });
        }
      return xs.sort((a, b) => a.t - b.t);
    });
  }
  function inputs(o, opt) {
    const m = new Map(),
      add = (i, d) => {
        if (d <= opt.walk && (!m.has(i) || d < m.get(i))) m.set(i, d);
      };
    if (o.s != null) {
      add(o.s, 0);
      const a = w[o.s];
      for (let j = 0; j < a.length; j += 2)
        if (a[j] < 0) add(-1 - a[j], a[j + 1]);
    } else if (o.c != null) {
      const a = access[o.c];
      for (let j = 0; j < a.length; j += 2) add(a[j], a[j + 1] + (o.gap || 0));
    }
    return m;
  }
  function run(opt, time, edit = null, detail = false) {
    setDate(opt.day);
    const end = time + opt.duration * 60,
      secs = (d) => Math.ceil((d * 3.6) / opt.speed);
    const best = new Int32Array(s.length).fill(1e8),
      arr = new Int32Array(c.length).fill(1e8);
    const path = detail ? [] : null,
      from = detail ? [] : null;
    let ready = new Map(),
      altered;
    const seenTimes = new Int32Array(s.length).fill(1e8);
    if (edit) {
      altered = all[edit.id]
        .flatMap((x) =>
          x.key !== edit.key
            ? [x]
            : edit.cancel
              ? []
              : [
                  ...(edit.extra ? [x] : []),
                  { ...x, t: x.t + edit.shift * 60, changed: true },
                ],
        )
        .sort((a, b) => a.t - b.t);
    }
    for (const [i, d] of inputs(opt.origin, opt))
      ready.set(i, { t: time + secs(d), d });
    for (let r = 0; r <= opt.transfers && ready.size; r++) {
      const changed = new Set();
      for (const [i, prev] of ready) {
        if (prev.t >= seenTimes[i]) continue;
        seenTimes[i] = prev.t;
        const board = boards[i];
        for (let u = 0; u < board.length; u += 2) {
          const id = board[u],
            j = board[u + 1],
            a = p[id][1],
            list = edit?.id === id ? altered : all[id];
          const threshold = prev.t - a[j + 2];
          let lo = 0,
            hi = list.length;
          while (lo < hi) {
            const mid = (lo + hi) >> 1;
            if (list[mid].t < threshold) lo = mid + 1;
            else hi = mid;
          }
          const trip = list[lo];
          if (!trip || trip.t + a[j + 2] > end) continue;
          for (let v = j + 4; v < a.length; v += 4) {
            const k = a[v],
              at = trip.t + a[v + 1];
            if (at > end) break;
            if (best[k] <= at || a[v + 3] & 2) continue;
            best[k] = at;
            changed.add(k);
            if (detail)
              path[k] = {
                prev: prev.link,
                trip,
                board: j,
                exit: v,
                dep: trip.t + a[j + 2],
                at,
                dist: prev.d,
                margin: trip.t + a[j + 2] - prev.t,
              };
          }
        }
      }
      ready = new Map();
      if (r < opt.transfers)
        for (const k of changed) {
          function relax(i, d) {
            const t = best[k] + secs(d) + opt.buffer * 60;
            if (t <= end && (!ready.has(i) || t < ready.get(i).t))
              ready.set(i, { t, d, link: path?.[k] });
          }
          relax(k, 0);
          const a = w[k];
          for (let q = 0; q < a.length; q += 2)
            if (a[q] < 0 && a[q + 1] <= Math.min(opt.walk, 600))
              relax(-1 - a[q], a[q + 1]);
        }
    }
    let pop = 0,
      count = 0,
      stops = 0;
    for (let i = 0; i < best.length; i++)
      if (best[i] <= end) {
        stops++;
        const a = w[i];
        for (let j = 0; j < a.length; j += 2) {
          let k = a[j];
          if (k < 0 || a[j + 1] > opt.walk) continue;
          const at = best[i] + secs(a[j + 1]);
          if (at > end || at >= arr[k]) continue;
          if (arr[k] > end) {
            pop += c[k][2];
            count++;
          }
          arr[k] = at;
          if (detail) from[k] = [i, a[j + 1]];
        }
      }
    function journey(dest) {
      if (!dest) return null;
      let [i, walk] = dest.s != null ? [dest.s, 0] : from[dest.c] || [];
      if (dest.gap) {
        // The fastest stop at the sample may leave too little walking allowance.
        let earliest = Infinity;
        i = undefined;
        const a = access[dest.c];
        for (let j = 0; j < a.length; j += 2) {
          const d = a[j + 1] + dest.gap,
            at = best[a[j]] + secs(d);
          if (d <= opt.walk && at <= end && at < earliest) {
            earliest = at;
            i = a[j];
            walk = d;
          }
        }
      }
      if (!path?.[i]) return null;
      let legs = [];
      for (let link = path[i]; link; link = link.prev) {
        const { trip, board, exit, dep, at, dist, margin } = link,
          [line, a] = p[trip.id],
          nodes = [];
        for (let j = board; j <= exit; j += 4) nodes.push(a[j]);
        legs.unshift({ trip, line, nodes, dep, at, dist, margin });
      }
      return { legs, walk, arrival: best[i] + secs(walk) };
    }
    return { pop, count, stops, best, arr, journey };
  }
  function departures(opt, lo, hi) {
    setDate(opt.day);
    let a = [];
    for (const [i, d] of inputs(opt.origin, opt)) {
      const board = boards[i];
      for (let u = 0; u < board.length; u += 2) {
        let id = board[u],
          j = board[u + 1],
          [line, seq] = p[id];
        for (let trip of all[id]) {
          let dep = trip.t + seq[j + 2],
            last = dep - Math.ceil((d * 3.6) / opt.speed);
          if (last >= lo && last <= hi)
            a.push({ ...trip, line, i, dep, last, to: seq.at(-4) });
        }
      }
    }
    return a.sort((a, b) => b.last - a.last);
  }
  return { run, departures, meta, info: { s, c, n, dates, meta, hash } };
}
