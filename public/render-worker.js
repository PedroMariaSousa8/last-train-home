import { update, render } from "./render.js";
const canvas = new OffscreenCanvas(1, 1);
if (self.fonts && self.FontFace)
  for (const weight of [400, 600]) {
    const font = new FontFace(
      "Plex",
      "url(/ibm-plex-sans-latin-" + weight + "-normal.woff2)",
      { weight: String(weight) },
    );
    self.fonts.add(font);
    font.load().catch(() => {});
  }
self.onmessage = ({ data: { type, payload } }) => {
  if (type !== "frame") {
    update(type, payload);
    return;
  }
  render(canvas, payload);
  const bitmap = canvas.transferToImageBitmap();
  self.postMessage({ view: payload, bitmap }, [bitmap]);
};
