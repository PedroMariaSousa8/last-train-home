// Use Leaflet's continuous move events for the canvas, markers and route alike.
export function camera(map, covered) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let goal, timer;
  function clear() {
    goal = null;
    clearTimeout(timer);
  }
  function go(center, zoom, duration = 0.48) {
    clear();
    if (!map._loaded || reduced.matches)
      return map.setView(center, zoom, { animate: false });
    map.flyTo(center, zoom, { duration });
  }
  function bounds(points, options) {
    clear();
    if (reduced.matches)
      return map.fitBounds(points, { ...options, animate: false });
    map.flyToBounds(points, { ...options, duration: 0.56 });
  }
  function zoom(delta, pt) {
    const z = Math.min(
      map.getMaxZoom(),
      Math.max(map.getMinZoom(), (goal ?? map.getZoom()) + delta),
    );
    const mid = map.getSize().divideBy(2);
    const anchor = pt || mid.subtract([0, covered() / 2]);
    const target = map
      .project(map.containerPointToLatLng(anchor), z)
      .add(mid.subtract(anchor));
    go(map.unproject(target, z), z, pt ? 0.25 : 0.34);
    goal = z;
    timer = setTimeout(clear, 420);
  }
  const el = map.getContainer();
  el.addEventListener(
    "wheel",
    (e) => {
      if (!map._loaded) return;
      e.preventDefault();
      const amount = Math.max(
        -1,
        Math.min(1, L.DomEvent.getWheelDelta(e) / 100),
      );
      if (amount) zoom(amount, map.mouseEventToContainerPoint(e));
    },
    { passive: false },
  );
  map.on("dblclick", (e) =>
    zoom(e.originalEvent.shiftKey ? -1 : 1, e.containerPoint),
  );
  map.on("dragstart", clear);
  el.addEventListener(
    "pointerdown",
    () => {
      clear();
      map.stop();
    },
    { passive: true },
  );
  function slide(offset) {
    if (!offset) return;
    clear();
    map.panBy([0, offset], {
      animate: !reduced.matches,
      duration: 0.29,
      easeLinearity: 0.35,
    });
  }
  return { go, bounds, zoom, slide };
}
