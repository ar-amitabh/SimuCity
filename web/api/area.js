import { cachedArea } from "../lib/cache.mjs";

// Fixed providers and bounded parameters. Never forward a URL or query program.
export function requestFor(params) {
  const q = params.get("q")?.trim();
  if (params.has("q")) {
    const country = (params.get("country") || "").toUpperCase();
    if (!q || q.length > 120 || (country && !/^[A-Z]{2}$/.test(country))) return;
    const search = new URLSearchParams({limit: "5", q});
    if (country) search.set("countrycode", country);
    return ["https://photon.komoot.io/api/?" + search, 86400];
  }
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
    const {body, cache} = await cachedArea(url, ttl, async () => {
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
      if (Array.isArray(data.features)) data.features = data.features.slice(0, 5);
      return JSON.stringify(data);
    });
    res.setHeader("X-SimuCity-Cache", cache);
    res.setHeader(
      "Cache-Control",
      "public, max-age=600, s-maxage=" + ttl + ", stale-while-revalidate=3600",
    );
    res.setHeader("Content-Type", "application/json");
    res.status(200).end(body);
  } catch {
    res.setHeader("Cache-Control", "no-store");
    res.status(503).json({ error: "Map provider unavailable" });
  }
}
