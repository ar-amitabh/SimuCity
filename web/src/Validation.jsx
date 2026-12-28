import React, {useState, useRef, useMemo} from "react";
import {LegalFooter, SkipLink} from "./Legal.jsx";
import {MAX_BYTES, METRICS, HEADER, EXAMPLE_OBSERVED, EXAMPLE_SIMULATED, parseMeasurements, compareMeasurements, recordedQueues} from "./validation.mjs";
import data from "./trials.json";
import "./validation.css";

function download(content, name, type) {
  const url = URL.createObjectURL(new Blob([content], {type}));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const fmt = n => n === null ? "—" : new Intl.NumberFormat("en",{maximumFractionDigits:3}).format(n);
const PAGE = 20;
function Results({result, sources}) {
  const [page, setPage] = useState(0);
  const groupCount = result.groups.length;
  return <section className="validationCard" aria-labelledby="validation-results">
    <h2 id="validation-results">Comparison results</h2>
    <p role="status">{result.pairs.length} matched measurements · {result.missingSimulation.length} observation-only · {result.missingObservation.length} simulation-only</p>
    <p>Observed coverage: {fmt(100*result.pairs.length/result.observedCount)}% · Simulated coverage: {fmt(100*result.pairs.length/result.simulatedCount)}%.</p>
    {(!result.pairs.length || result.missingSimulation.length > 0 || result.missingObservation.length > 0) && <p className="validationWarning">Unmatched keys are excluded from error calculations. Check scenario, segment, time and metric definitions before interpreting this report.</p>}
    {groupCount > 0 && <><p>Positive bias means the simulation overestimates observations. Metrics are never mixed across units. GEH is descriptive for hourly flow only, not a pass/fail certification.</p>
      <div className="validationTable" tabIndex={0} role="region" aria-label="Error metrics by scenario">
        <table><caption>Errors by scenario and metric</caption><thead><tr>{["Scenario","Metric","Pairs","MAE","RMSE","Bias","Mean GEH"].map(x=><th scope="col" key={x}>{x}</th>)}</tr></thead><tbody>
        {result.groups.slice(page * PAGE,(page+1)*PAGE).map(g=><tr key={JSON.stringify([g.scenario,g.metric])}><td>{g.scenario}</td><td>{METRICS[g.metric]}</td><td>{g.count}</td><td>{fmt(g.mae)}</td><td>{fmt(g.rmse)}</td><td>{fmt(g.bias)}</td><td>{fmt(g.meanGeh)}</td></tr>)}
        </tbody></table>
      </div>
      {groupCount > PAGE && <div className="validationActions"><button disabled={!page} onClick={()=>setPage(p=>p-1)}>Previous results</button><span>Page {page+1} of {Math.ceil(groupCount/PAGE)}</span><button disabled={(page+1)*PAGE>=groupCount} onClick={()=>setPage(p=>p+1)}>Next results</button></div>}
    </>}
    <button onClick={()=>download(JSON.stringify({schemaVersion:1,sources,warning:"Matched measurements only; not evidence of field validity without defensible observations and protocol.",...result},null,2),"simucity-validation.json","application/json")}>Download full comparison (JSON)</button>
    <p>The full report includes individual errors and unmatched measurements. It contains your supplied data; share only if authorized.</p>
  </section>;
}
export default function Validation() {
  const [observed,setObserved] = useState(null), [simulated,setSimulated] = useState(null);
  const [runIndex,setRunIndex] = useState("0");
  const [errors,setErrors] = useState({});
  const [busy,setBusy] = useState({});
  const tokens = useRef({observed:0,simulated:0});
  const inputs = useRef({});
  const result = useMemo(()=>observed && simulated ? compareMeasurements(observed.rows,simulated.rows) : null,[observed,simulated]);
  const sources = {observed:observed?.source,simulated:simulated?.source};
  const [version,setVersion] = useState(0);
  function cancel(kind) { tokens.current[kind]++; setBusy(s=>({...s,[kind]:false})); setErrors(s=>({...s,[kind]:null})); if (inputs.current[kind]) inputs.current[kind].value=""; }
  async function load(kind,file) {
    if (!file) return;
    const set = kind === "observed" ? setObserved : setSimulated;
    cancel(kind); const token = tokens.current[kind];
    set(null); setBusy(s=>({...s,[kind]:true})); setVersion(v=>v+1);
    try {
      if (file.size > MAX_BYTES) throw new Error("CSV exceeds 2 MiB");
      const rows = parseMeasurements(await file.text());
      if (tokens.current[kind] === token) set({rows,source:"user-supplied " + kind + " CSV"});
    } catch(e) { if(tokens.current[kind] === token) setErrors(s=>({...s,[kind]:e.message})); }
    finally { if(tokens.current[kind] === token) setBusy(s=>({...s,[kind]:false})); }
  }
  function example() {
    cancel("observed"); cancel("simulated");
    setObserved({rows:parseMeasurements(EXAMPLE_OBSERVED),source:"synthetic example (not field data)"});
    setSimulated({rows:parseMeasurements(EXAMPLE_SIMULATED),source:"synthetic example"});
    setVersion(v=>v+1);
  }
  function useRecorded() {
    cancel("simulated");
    const run = data.runs[Number(runIndex)];
    setSimulated({rows:recordedQueues(data,run),source:"recorded SUMO queue snapshots: "+run.case+" / "+run.controller+" / seed "+run.seed});
    setVersion(v=>v+1);
  }
  function clear() { cancel("observed"); cancel("simulated"); setObserved(null); setSimulated(null); setVersion(v=>v+1); }
  return <>
    <SkipLink/>
    <header><div className="wrap row"><div className="brand">SimuCity</div><a className="legalHome" href="?">Back to simulator</a></div></header>
    <main id="main-content" tabIndex={-1} className="wrap validationPage">
      <h1>Traffic validation lab</h1>
      <p>Compare observed traffic measurements against simulation results across roads, time windows and scenarios. This is an evaluation tool, not a claim that SimuCity is field-validated.</p>
      <section className="validationCard">
        <h2>Start a comparison</h2>
        <p>Files remain in this browser tab and are not uploaded or stored by SimuCity. Use aggregate, authorized traffic measurements; no identifiers or private locations.</p>
        <div className="validationActions">
          <button onClick={example}>Load synthetic example</button>
          <button onClick={()=>download(HEADER+"\n","simucity-measurements-template.csv","text/csv")}>Download CSV template</button>
          <button onClick={clear}>Clear data</button>
        </div>
        <div className="validationInputs">
          {[["observed","Observed measurements",observed],["simulated","Simulated measurements",simulated]].map(([kind,label,dataset])=><div key={kind}>
            <label htmlFor={"validation-"+kind}>{label} CSV</label>
            <input id={"validation-"+kind} ref={el=>{inputs.current[kind]=el;}} type="file" accept=".csv,text/csv" aria-describedby={"status-"+kind} onChange={e=>load(kind,e.target.files[0])}/>
            <p id={"status-"+kind} role={errors[kind]?"alert":"status"}>{busy[kind]?"Reading file…":errors[kind]|| (dataset?dataset.source+" · "+dataset.rows.length+" rows":"No measurements loaded")}</p>
          </div>)}
        </div>
        <details><summary>Use built-in recorded SUMO queues instead</summary>
          <p>These are synthetic, directional queue snapshots from Dhanmondi, not observed measurements. They do not include per-segment field counts, density or travel times. Match scenario <code>dhanmondi:CASE</code>, the directional edge ID and each 10-second window; queue values represent the end of the window.</p>
          <label htmlFor="recorded-trial">Recorded trial</label>
          <select id="recorded-trial" value={runIndex} onChange={e=>setRunIndex(e.target.value)}>{data.runs.map((r,i)=><option key={i} value={i}>{r.case} / {r.controller} / seed {r.seed}</option>)}</select>
          <button onClick={useRecorded}>Use selected trial as simulation</button>
          <button onClick={()=>download(HEADER+"\n"+recordedQueues(data,data.runs[Number(runIndex)]).map(r=>[r.scenario,r.segment,r.start,r.end,r.metric,r.value].join(",")).join("\n"),"simucity-recorded-queues.csv","text/csv")}>Download selected trial CSV</button>
        </details>
        <details><summary>CSV format and metric definitions</summary>
          <p><code>{HEADER}</code></p><p>Maximum 5,000 rows and 2 MiB per file. Use unique scenario/segment/time/metric combinations, matching directional locations, time origins, aggregation windows and units in both files. Values must be nonnegative; start and end are integer seconds on a shared timeline.</p>
          <ul>{Object.entries(METRICS).map(([key,label])=><li key={key}><code>{key}</code>: {label}</li>)}</ul>
          <p>Congestion fraction must use the same speed/threshold definition in both files. Use site and scenario IDs that distinguish road types and traffic conditions. Keep an independently held-out dataset for validation; do not tune against it.</p>
        </details>
      </section>
      {result ? <Results key={version} result={result} sources={sources}/> : <section className="validationCard"><h2>No comparison yet</h2><p>Load both measurement files or try the synthetic example to calculate errors.</p></section>}
      <p><a href="https://github.com/ohi07/SimuCity/blob/main/docs/VALIDATION.md">Methodology and contribution guide</a></p>
      <LegalFooter/>
    </main>
  </>;
}
