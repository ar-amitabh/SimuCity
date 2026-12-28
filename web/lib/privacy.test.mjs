import {test} from "node:test";
import assert from "node:assert/strict";
import handler, {parameters} from "../api/area.js";
import {policyRoute, policyHref} from "../src/legalConfig.mjs";

test("policy routes preserve existing demo and reject unknown names", () => {
  assert.equal(policyRoute("?demo"), null);
  assert.equal(policyRoute("?legal=privacy"), "privacy");
  assert.equal(policyRoute("?legal=__proto__"), null);
  assert.equal(policyHref("refunds", "compare.html"), "compare.html?legal=refunds");
});
test("validated POST accepts only bounded map parameters", () => {
  const request = body => ({method:"POST", headers:{"content-type":"application/json"},body});
  assert.equal(parameters(request({q:"Dhaka",country:"BD"})).get("country"), "BD");
  assert.equal(parameters(request({lat:23.7,lon:90.3,width:500})).get("width"), "500");
  assert.equal(parameters(request({q:"x", email:"x"})), undefined);
  assert.equal(parameters(request({q:"x".repeat(1100)})), undefined);
  assert.equal(parameters(request({q:["Dhaka"]})), undefined);
});
test("interactive POST and legacy search bypass persistent cache", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.match(url,/^https:\/\/(photon\.komoot\.io|overpass-api\.de)\//);
    return {ok:true,json:async()=>url.includes("photon") ? {features:[]} : {elements:[]}};
  };
  function response() {
    return {headers:{}, setHeader(k,v){this.headers[k.toLowerCase()]=v;},
      status(code){this.code=code;return this;},end(body){this.body=body;},json(body){this.body=body;}};
  }
  try {
    for(const req of [{method:"GET",url:"/api/area?q=Dhaka"},
      {method:"GET",url:"/api/area?lat=23.7&lon=90.3&width=500"},
      {method:"POST",headers:{"content-type":"application/json"},body:{q:"Dhaka"}},
      {method:"POST",headers:{"content-type":"application/json"},body:{lat:23.7,lon:90.3,width:500}}]) {
      const res=response(); await handler(req,res);
      assert.equal(res.code,200); assert.equal(res.headers["cache-control"],"private, no-store");
      assert.equal(res.headers["x-simucity-cache"],"BYPASS");
    }
    const denied=response();
    await handler({method:"POST",headers:{"content-type":"application/json"},body:{q:"x",extra:"private"}},denied);
    assert.equal(denied.code,400); assert.equal(denied.headers["cache-control"],"no-store");
  } finally { globalThis.fetch=original; }
});
