import { test } from "node:test";
import assert from "node:assert/strict";
import { createSearch } from "./search.mjs";
import { countries, validCountry, searchUrl } from "./countries.mjs";
const sleep = ms => new Promise(r=>setTimeout(r,ms));
test("country options and worldwide parameter", () => {
  assert.equal(countries().length,249);
  assert(validCountry("BD")); assert(!validCountry("XX"));
  assert.equal(new URL(searchUrl("Paris","FR")).searchParams.get("countrycode"),"FR");
  assert.equal(new URL(searchUrl("Paris","")).searchParams.has("countrycode"),false);
});
test("debounce and ignore aborted stale results", async () => {
  const calls=[], states=[], callbacks=[];
  const search=createSearch((q,country,signal)=>new Promise(resolve=>{
    calls.push({q,country,signal}); callbacks.push(resolve);
  }),s=>states.push(s),10,0);
  search.start("Dha","BD"); search.start("Dhak","BD"); search.start("Dhaka","BD");
  await sleep(30); assert.equal(calls.length,1);
  search.start("Dhaka","US"); await sleep(30);
  assert(calls[0].signal.aborted); callbacks[0](["old"]); callbacks[1](["new"]);
  await sleep(5); assert.deepEqual(states.at(-1).results,["new"]);
  search.cancel();
});
