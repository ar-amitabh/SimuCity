// Strict, bounded, local-only matched-measurement validation.
export const HEADER = "scenario,segment,start_s,end_s,metric,value";
export const MAX_BYTES = 2 * 1024 * 1024;
export const MAX_ROWS = 5000;
export const METRICS = Object.freeze({
  volume_veh_per_hour: "Traffic flow (vehicles/hour)",
  travel_time_s: "Mean travel time (seconds)",
  density_veh_per_km: "Mean density (vehicles/km)",
  queue_vehicles: "Queue at interval end (vehicles)",
  congestion_fraction: "Congested time fraction (0–1)",
});
const key = r => JSON.stringify([r.scenario,r.segment,r.start,r.end,r.metric]);
function fail(line, message) { throw new Error("CSV line " + line + ": " + message); }

// Supports standard quoted cells and doubled quotes; embedded line breaks are
// deliberately rejected because scenario/segment IDs must be single-line.
function cells(line, number) {
  const fields = [];
  let field = "", quoted = false, closed = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i+1] === '"') { field += '"'; i++; }
      else if (c === '"') { quoted = false; closed = true; }
      else field += c;
    } else if (c === ",") { fields.push(field); field = ""; closed = false; }
    else if (closed) fail(number, "unexpected character after quoted field");
    else if (c === '"' && !field) quoted = true;
    else if (c === '"') fail(number, "unexpected quote");
    else field += c;
  }
  if (quoted) fail(number, "unterminated quote or multiline field");
  fields.push(field);
  return fields.map(v => v.trim());
}
function number(value, line, label) {
  if (!/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(value)) fail(line, label + " must be a non-negative number");
  const n = Number(value);
  if (!Number.isFinite(n) || n > 1e9) fail(line, label + " exceeds numeric bounds");
  return n;
}
export function parseMeasurements(text) {
  if (new TextEncoder().encode(text).length > MAX_BYTES) throw new Error("CSV exceeds 2 MiB");
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  if (cells(lines.shift() || "", 1).join(",") !== HEADER) fail(1, "expected " + HEADER);
  const rows = [], seen = new Set();
  for (const [i, line] of lines.entries()) {
    if (!line.trim()) continue;
    const n = i + 2;
    if (rows.length >= MAX_ROWS) fail(n, "maximum 5,000 measurements");
    const fields = cells(line,n);
    if (fields.length !== 6) fail(n, "expected six fields");
    const [scenario,segment,startText,endText,metric,valueText] = fields;
    if (![scenario,segment].every(s => s && s.length <= 120 && !/[\x00-\x1f\x7f]/.test(s))) fail(n, "invalid scenario or segment identifier");
    if (!Object.hasOwn(METRICS,metric)) fail(n, "unknown metric");
    const start = number(startText,n,"start_s"), end = number(endText,n,"end_s"), value = number(valueText,n,"value");
    if (!Number.isInteger(start) || !Number.isInteger(end) || end <= start) fail(n,"interval must use integer seconds and end after start");
    if (metric === "congestion_fraction" && value > 1) fail(n,"congestion fraction must be between 0 and 1");
    const row = {scenario,segment,start,end,metric,value};
    const id = key(row);
    if (seen.has(id)) fail(n,"duplicate measurement key");
    seen.add(id); rows.push(row);
  }
  if (!rows.length) throw new Error("CSV contains no measurements");
  return rows;
}
export function compareMeasurements(observed, simulated) {
  const byKey = new Map(simulated.map(r => [key(r),r]));
  const pairs = [], missingSimulation = [], groups = new Map();
  for (const row of observed) {
    const id = key(row), sim = byKey.get(id);
    if (!sim) { missingSimulation.push(row); continue; }
    byKey.delete(id);
    const error = sim.value - row.value;
    const geh = row.metric === "volume_veh_per_hour" ? (row.value + sim.value === 0 ? 0 : Math.sqrt(2 * error ** 2 / (row.value + sim.value))) : null;
    const pair = {...row, observed: row.value, simulated: sim.value, error, geh};
    delete pair.value;
    pairs.push(pair);
    const groupKey = JSON.stringify([row.scenario,row.metric]);
    const g = groups.get(groupKey) || {scenario:row.scenario,metric:row.metric,count:0,abs:0,squared:0,signed:0,geh:0};
    g.count++; g.abs += Math.abs(error); g.squared += error ** 2; g.signed += error; g.geh += geh ?? 0;
    groups.set(groupKey,g);
  }
  return {
    observedCount: observed.length, simulatedCount: simulated.length, pairs,
    missingSimulation, missingObservation: [...byKey.values()],
    groups: [...groups.values()].map(g => ({scenario:g.scenario,metric:g.metric,count:g.count,
      mae:g.abs/g.count, rmse:Math.sqrt(g.squared/g.count), bias:g.signed/g.count,
      meanGeh:g.metric === "volume_veh_per_hour" ? g.geh/g.count : null})),
  };
}
export function recordedQueues(data, run) {
  return run.frames.flatMap((frame,i) => data.edges.map((segment,j) => ({
    scenario:"dhanmondi:" + run.case,segment,start:i*data.stride,end:(i+1)*data.stride,
    metric:"queue_vehicles",value:frame[j+3],
  })));
}
export const EXAMPLE_OBSERVED = HEADER + "\n" + [
  "synthetic-peak,A-B,0,300,volume_veh_per_hour,600",
  "synthetic-peak,A-B,0,300,travel_time_s,85",
  "synthetic-peak,A-B,0,300,density_veh_per_km,40",
  "synthetic-peak,A-B,0,300,queue_vehicles,12",
  "synthetic-peak,A-B,0,300,congestion_fraction,0.4",
  "synthetic-offpeak,A-B,0,300,volume_veh_per_hour,300",
  "synthetic-offpeak,A-B,0,300,travel_time_s,45",
].join("\n");
export const EXAMPLE_SIMULATED = HEADER + "\n" + [
  "synthetic-peak,A-B,0,300,volume_veh_per_hour,660",
  "synthetic-peak,A-B,0,300,travel_time_s,95",
  "synthetic-peak,A-B,0,300,density_veh_per_km,44",
  "synthetic-peak,A-B,0,300,queue_vehicles,10",
  "synthetic-peak,A-B,0,300,congestion_fraction,0.5",
  "synthetic-offpeak,A-B,0,300,volume_veh_per_hour,280",
  "synthetic-offpeak,A-B,0,300,travel_time_s,42",
].join("\n");
