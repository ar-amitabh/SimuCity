import {test} from "node:test";
import assert from "node:assert/strict";
import {projectControls,pollInterval} from "./controls.mjs";
test("pending small changes project without mutating confirmed state; rollback drops change",()=>{
  const s={paused:false,speed:1,demand:1,closed:[],metrics:{seconds:3}};
  const changes=[{action:"pause"},{action:"close",entry:"E2"},{action:"speed",speed:4}];
  const view=projectControls(s,changes);
  assert(view.paused); assert.equal(view.speed,4); assert.deepEqual(view.closed,["E2"]);
  assert.deepEqual(projectControls(s,[]),s); assert.equal(s.paused,false);
  assert.deepEqual(s.closed,[]); assert.equal(view.metrics,s.metrics);
  assert.equal(pollInterval(view),1000); assert.equal(pollInterval(s),500);
});
