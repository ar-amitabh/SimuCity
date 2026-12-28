import { createHash } from "node:crypto";

// Cache only public provider responses; never persist user simulation state.
const inflight = new Map();
const maxBytes = 4_000_000;
export function cacheKey(url, version = process.env.SIMUCITY_CACHE_VERSION || "1") {
  return "simucity:area:" + version + ":" + createHash("sha256").update(url).digest("hex");
}
export function validBody(body, search) {
  if (typeof body !== "string" || Buffer.byteLength(body) > maxBytes) return false;
  try {
    const data = JSON.parse(body);
    return !data.remark && Array.isArray(search ? data.features : data.elements)
      && (!search || data.features.length <= 5);
  } catch { return false; }
}
function redisCommand(command) {
  const base = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!base || !token || !base.startsWith("https://")) return Promise.resolve(null);
  return fetch(base, {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    redirect: "error",
    signal: AbortSignal.timeout(350),
  }).then(async r => r.ok ? (await r.json()).result ?? null : null).catch(() => null);
}
export async function cachedArea(url, ttl, read, command = redisCommand) {
  const key = cacheKey(url), search = ttl === 86400;
  const previous = inflight.get(key);
  if (previous) return previous;
  async function work() {
    const cached = await Promise.resolve().then(() => command(["GET", key])).catch(() => null);
    if (validBody(cached, search)) return {body: cached, cache: "HIT"};
    const body = await read();
    if (!validBody(body, search)) throw Error("Invalid provider response");
    // Keep the optional cache inexpensive and avoid oversized Redis requests.
    if (Buffer.byteLength(body) <= 512_000)
      await Promise.resolve().then(() => command(["SET", key, body, "EX", search ? 3600 : 86400])).catch(() => null);
    return {body, cache: "MISS"};
  }
  if (inflight.size >= 64) return work();
  const task = work().finally(() => inflight.delete(key));
  inflight.set(key, task);
  return task;
}
