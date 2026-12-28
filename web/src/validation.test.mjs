import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {HEADER,MAX_ROWS,parseMeasurements,compareMeasurements,recordedQueues,EXAMPLE_OBSERVED,EXAMPLE_SIMULATED} from "./validation.mjs";
const csv = (...rows) => HEADER+"\n"+rows.join("\n");
test("CSV supports BOM, CRLF and escaped quotes",()=>{
  const [r]=parseMeasurements("\uFEFF"+HEADER+"\r\n"+'"peak, ""rain""",A-B,0,10,queue_vehicles,2\r\n');
  assert.equal(r.scenario,'peak, "rain"'); assert.equal(r.value,2);
});
test("validates schema, duplicate keys, times, bounds and no empty values",()=>{
  for(const row of ["s,a,0,0,queue_vehicles,2","s,a,0,10,unknown,1","s,a,0,10,queue_vehicles,","s,a,0,10,queue_vehicles,-1","s,a,0,10,congestion_fraction,1.1","s,a,0,10,queue_vehicles,1e99","s,a,0.5,10,queue_vehicles,1","s,a,0,10,queue_vehicles,1,2",'s,"a,0,10,queue_vehicles,1']) assert.throws(()=>parseMeasurements(csv(row)));
  assert.throws(()=>parseMeasurements(HEADER));
  assert.throws(()=>parseMeasurements(csv("s,a,0,10,queue_vehicles,1","s,a,0,10,queue_vehicles,2")),/duplicate/);
  assert.throws(()=>parseMeasurements(csv(...Array.from({length:MAX_ROWS+1},(_,i)=>"s,a,"+i+","+(i+1)+",queue_vehicles,1"))),/maximum/);
  assert.throws(()=>parseMeasurements("x".repeat(2*1024*1024+1)),/2 MiB/);
});
test("match exact keys; unmatched not treated as zero; MAE/RMSE/bias calculated per scenario and metric",()=>{
  const obs=parseMeasurements(csv("s,a,0,10,queue_vehicles,10","s,b,0,10,queue_vehicles,20","s,c,0,10,queue_vehicles,30","other,a,0,10,queue_vehicles,8"));
  const sim=parseMeasurements(csv("s,b,0,10,queue_vehicles,24","s,a,0,10,queue_vehicles,8","s,c,0,20,queue_vehicles,30","other,a,0,10,queue_vehicles,8"));
  const r=compareMeasurements(obs,sim);
  assert.equal(r.pairs.length,3); assert.equal(r.missingObservation.length,1); assert.equal(r.missingSimulation.length,1);
  assert.deepEqual(r.groups[0],{scenario:"s",metric:"queue_vehicles",count:2,mae:3,rmse:Math.sqrt(10),bias:1,meanGeh:null});
  assert.equal(r.groups[1].mae,0);
});
test("GEH zero and nonzero, synthetic examples match",()=>{
  const a=parseMeasurements(csv("s,a,0,10,volume_veh_per_hour,0","s,b,0,10,volume_veh_per_hour,100"));
  const b=parseMeasurements(csv("s,a,0,10,volume_veh_per_hour,0","s,b,0,10,volume_veh_per_hour,120"));
  const r=compareMeasurements(a,b);
  assert.equal(r.pairs[0].geh,0); assert.equal(r.pairs[1].geh,Math.sqrt(800/220));
  assert.equal(compareMeasurements(parseMeasurements(EXAMPLE_OBSERVED),parseMeasurements(EXAMPLE_SIMULATED)).pairs.length,7);
  assert.equal(compareMeasurements(a,parseMeasurements(csv("z,a,0,10,queue_vehicles,0"))).groups.length,0);
});
test("recorded trial exports actual directional queue snapshots",()=>{
  const data=JSON.parse(readFileSync(new URL("./trials.json",import.meta.url)));
  for (const run of data.runs) {
    const rows=recordedQueues(data,run);
    assert.equal(rows.length,data.edges.length*run.frames.length);
    assert.equal(rows[0].value,run.frames[0][3]);
    assert.equal(rows.at(-1).end,data.duration);
    const roundtrip=parseMeasurements(csv(...rows.map(r=>[r.scenario,r.segment,r.start,r.end,r.metric,r.value].join(","))));
    assert.deepEqual(roundtrip,rows);
  }
});
