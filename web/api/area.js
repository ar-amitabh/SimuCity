// Fixed providers and bounded parameters. Never forward a URL or query program.
export function requestFor(params) {
  const q = params.get("q")?.trim();
  if (q && q.length <= 120)
    return [
      "https://photon.komoot.io/api/?limit=5&q=" + encodeURIComponent(q),
      86400,
    ];
  const coords = ["lat", "lon", "width"].map((key) => params.get(key));
  if (coords.some((v) => !v?.trim())) return;
  const [lat, lon, width] = coords.map(Number);
  if (!(
    Math.abs(lat) <= 85 &&
    Math.abs(lon) <= 180 &&
    [500, 1000, 2000].includes(width)
  ))
    return;
  const query =
    "[out:json][timeout:15][maxsize:33554432];way(around:" +
    width / 2 +
    "," +
    lat.toFixed(5) +
    "," +
    lon.toFixed(5) +
    ')[highway~"^(motorway|trunk|primary|secondary|tertiary|residential|living_street|unclassified|service|road)(_link)?$"];out body geom;';
  return [
    "https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(query),
    604800,
  ];
}

export default async function handler(req, res) {
  const params = new URL(req.url, "https://simucity.vercel.app").searchParams;
  const request = requestFor(params);
  if (req.method !== "GET" || !request)
    return res.status(400).json({ error: "Invalid area or search" });
  const [url, ttl] = request;
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "SimuCity/1.0 (+https://github.com/ohi07/SimuCity)",
      },
      signal: AbortSignal.timeout(18500),
      redirect: "error",
    });
    if (!response.ok) throw Error();
    const data = await response.json();
    if (data.remark || !(data.features || data.elements)) throw Error();
    const body = JSON.stringify(data);
    if (Buffer.byteLength(body) > 4000000) throw Error();
    res.setHeader(
      "Cache-Control",
      "public, max-age=600, s-maxage=" + ttl + ", stale-while-revalidate=3600",
    );
    res.setHeader("Content-Type", "application/json");
    res.status(200).end(body);
  } catch {
    res.status(503).json({ error: "Map provider unavailable" });
  }
}
