import { test } from "node:test";
import assert from "node:assert/strict";
import { camera } from "../public/camera.js";

test("Wheel zoom tracks the cursor, coalesces events and stops on release", (t) => {
  const jobs = new Map(),
    listeners = {};
  let id = 0,
    center = 500,
    zoom = 10,
    starts = 0,
    ends = 0,
    frames = 0;
  const pt = (x) => ({
    x,
    add: (b) => pt(x + b.x),
    subtract: (b) => pt(x - b.x),
    divideBy: (v) => pt(x / v),
    multiplyBy: (v) => pt(x * v),
  });
  const api = {
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: (cb) => {
      jobs.set(++id, cb);
      return id;
    },
    cancelAnimationFrame: (i) => jobs.delete(i),
  };
  for (const [key, value] of Object.entries(api)) {
    const previous = globalThis[key];
    globalThis[key] = value;
    t.after(() =>
      previous === undefined
        ? delete globalThis[key]
        : (globalThis[key] = previous),
    );
  }
  const map = {
    _loaded: true,
    _stop() {},
    getContainer: () => ({ addEventListener: (k, fn) => (listeners[k] = fn) }),
    getSize: () => pt(600),
    mouseEventToContainerPoint: (e) => pt(e.clientX),
    getZoom: () => zoom,
    getCenter: () => center,
    getMaxZoom: () => 19,
    getMinZoom: () => 9,
    project: (c, z) => pt(c * 2 ** z),
    unproject: (p, z) => p.x / 2 ** z,
    _moveStart: () => starts++,
    _moveEnd: () => ends++,
    _move: (c, z) => {
      center = c;
      zoom = z;
      frames++;
    },
    on: (k, fn) => (listeners[k] = fn),
  };
  camera(map, () => 0);
  const tick = () => {
    for (const [key, cb] of jobs) {
      jobs.delete(key);
      cb();
    }
  };
  const wheel = (dy) =>
    listeners.wheel({
      deltaY: dy,
      deltaMode: 0,
      clientX: 480,
      preventDefault() {},
    });
  const anchor = () => center + 180 / 2 ** zoom;
  const initial = anchor();
  for (let i = 0; i < 10; i++) wheel(-14.5);
  assert.equal(jobs.size, 1);
  tick();
  assert.equal(frames, 1);
  assert.ok(Math.abs(zoom - 11) < 1e-8);
  assert.ok(Math.abs(anchor() - initial) < 1e-8);
  wheel(14.5);
  tick();
  assert.ok(zoom < 11);
  assert.equal(starts, 1);
  assert.equal(jobs.size, 0);
  wheel(30);
  listeners.pointerdown();
  tick();
  assert.equal(ends, 1);
  assert.equal(frames, 2);
});
