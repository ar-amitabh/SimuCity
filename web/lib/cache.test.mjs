import { test } from "node:test";
import assert from "node:assert/strict";
import { cachedArea, cacheKey } from "./cache.mjs";
import { requestFor } from "../api/area.js";
const body = JSON.stringify({features: []});
test("country query is bounded and included in cache key", () => {
  const make = country => requestFor(new URLSearchParams({q:"Dhaka", country}));
  assert.equal(new URL(make("BD")[0]).searchParams.get("countrycode"), "BD");
  assert.notEqual(cacheKey(make("BD")[0]), cacheKey(make("US")[0]));
  assert.equal(make("BD&limit=100"), undefined);
  assert.equal(requestFor(new URLSearchParams({q:"x".repeat(121)})), undefined);
});
test("cache miss, coalescing, hit and expiry setting", async () => {
  let stored, reads=0;
  const command = async ([op, key, value, ex, ttl]) => {
    if (op === "GET") return stored;
    assert.equal(ex, "EX"); assert.equal(ttl, 3600); stored=value;
  };
  const read = async () => { reads++; return body; };
  const url = "https://photon.komoot.io/api/?q=test";
  const pair = await Promise.all([cachedArea(url,86400,read,command),cachedArea(url,86400,read,command)]);
  assert.equal(reads,1);
  assert.equal(pair[0].cache,"MISS");
  assert.equal((await cachedArea(url,86400,read,command)).cache,"HIT");
  assert.equal(reads,1);
});
test("Redis failure falls back; invalid upstream rejected", async () => {
  const fail = async () => { throw Error("offline"); };
  assert.equal((await cachedArea("test2",86400,async()=>body,fail)).body,body);
  await assert.rejects(cachedArea("test3",86400,async()=>"{\"remark\":\"error\"}",fail));
});
