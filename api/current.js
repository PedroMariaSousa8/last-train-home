// Fixed upstream resources only. Never copy visitor headers, query strings or bodies.
const assets = new Set([
  "network.json",
  "0.r0",
  "0.r1",
  "0.r2",
  "1.r0",
  "1.r1",
  "1.r2",
  "0.a",
  "0.s",
  "1.a",
  "1.s",
  "0.m",
  "1.m",
]);
export default async function current(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD")
    return res.status(405).end();
  const file = req.query.asset;
  if (!assets.has(file)) return res.status(404).end();
  try {
    const upstream = await fetch(
      "https://raw.githubusercontent.com/PedroMariaSousa8/last-train-home/main/public/" +
        file,
      {
        method: "GET",
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!upstream.ok) throw Error();
    const data = Buffer.from(await upstream.arrayBuffer());
    if (!data.length || data.length > 4200000) throw Error();
    res.setHeader(
      "Content-Type",
      file === "network.json" ? "application/json" : "application/octet-stream",
    );
    res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
    res.setHeader(
      "Vercel-CDN-Cache-Control",
      "public, s-maxage=600, stale-while-revalidate=120",
    );
    return res.status(200).end(req.method === "HEAD" ? undefined : data);
  } catch {
    res.setHeader("Cache-Control", "no-store");
    return res.status(502).end();
  }
}
