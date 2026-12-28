// Treat a wheel or trackpad gesture as one continuous Leaflet zoom, like a pinch.
export function camera(map, covered) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (z) =>
    Math.min(map.getMaxZoom(), Math.max(map.getMinZoom(), z));
  let wheel,
    idle,
    raf,
    flight = false;
  function finish() {
    cancelAnimationFrame(raf);
    clearTimeout(idle);
    raf = 0;
    if (wheel) {
      wheel = null;
      map._moveEnd(true);
    }
  }
  function interrupt() {
    finish();
    // Public stop() also resets the view and can force a repaint on every tap.
    map._stop();
    if (flight) map._moveEnd(true);
  }
  map.on("moveend", () => {
    flight = false;
  });
  function go(center, zoom, duration = 0.19) {
    interrupt();
    if (!map._loaded || reduced.matches)
      return map.setView(center, zoom, { animate: false });
    flight = true;
    map.flyTo(center, zoom, { duration });
  }
  function bounds(points, options) {
    const { center, zoom } = map._getBoundsCenterZoom(
      L.latLngBounds(points),
      options,
    );
    go(center, zoom);
  }
  function zoom(delta, pt) {
    const z = clamp(map.getZoom() + delta);
    if (z === map.getZoom()) return;
    const mid = map.getSize().divideBy(2);
    const anchor = pt || mid.subtract([0, covered() / 2]);
    const target = map
      .project(map.containerPointToLatLng(anchor), z)
      .add(mid.subtract(anchor));
    go(map.unproject(target, z), z, 0.115);
  }
  function applyWheel() {
    raf = 0;
    const { center, z } = wheel;
    map._move(map.unproject(center, z), z, { pinch: true });
    // End the gesture after a short pause. No further movement is applied.
    idle = setTimeout(finish, 85);
  }
  const el = map.getContainer();
  el.addEventListener(
    "wheel",
    (e) => {
      if (!map._loaded) return;
      e.preventDefault();
      // Pixel deltas already include the trackpad gesture. Using the device
      // pixel ratio here would make identical gestures slower on Retina screens.
      const pixels =
        e.deltaMode === 0 ? -e.deltaY : L.DomEvent.getWheelDelta(e);
      const delta = Math.max(-1, Math.min(1, pixels / (e.ctrlKey ? 70 : 145)));
      if (!delta) return;
      const z = wheel?.z ?? map.getZoom(),
        next = clamp(z + delta);
      if (next === z) return;
      if (!wheel) {
        interrupt();
        wheel = { center: map.project(map.getCenter(), z), z };
        map._moveStart(true);
      }
      const offset = map
        .mouseEventToContainerPoint(e)
        .subtract(map.getSize().divideBy(2));
      // Keep an unrounded world point across events, even when the cursor moves.
      wheel.center = wheel.center
        .add(offset)
        .multiplyBy(2 ** (next - z))
        .subtract(offset);
      wheel.z = next;
      clearTimeout(idle);
      if (!raf) raf = requestAnimationFrame(applyWheel);
    },
    { passive: false },
  );
  map.on("dblclick", (e) =>
    zoom(e.originalEvent.shiftKey ? -1 : 1, e.containerPoint),
  );
  el.addEventListener("pointerdown", interrupt, { passive: true });
  el.addEventListener("keydown", interrupt);
  function slide(offset) {
    if (!offset) return;
    interrupt();
    map.panBy([0, offset], {
      animate: !reduced.matches,
      duration: 0.13,
      easeLinearity: 0.42,
    });
  }
  return { go, bounds, zoom, slide };
}
