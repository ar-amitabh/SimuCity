import React, { useState, useEffect, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
  Route,
  Play,
  Pause,
  Download,
  Link2,
  Construction,
  TrafficCone,
  CarFront,
  RotateCcw,
  Info,
  MapPin,
  ArrowRight,
  ChevronDown,
} from "lucide-react";
import city from "./dhanmondi.svg";
import data from "./trials.json";
import "./explorer.css";
import Lab from "./Lab.jsx";
import Validation from "./Validation.jsx";
import LegalPage, {LegalFooter, SkipLink} from "./Legal.jsx";
import {policyRoute, policies} from "./legalConfig.mjs";

const names = {
  fixed: "Fixed time",
  adaptive: "Adaptive rules",
  dqn: "DQN",
  ppo: "PPO",
  multi: "Multi-agent A2C",
};
const modes = {
  road: [
    "Road closure",
    Construction,
    "What if we close part of Road 11A?",
    "Close A → B from 01:15 to 03:45. New trips can detour via C and D. Traffic already admitted keeps its route.",
  ],
  demand: [
    "Rush hour",
    CarFront,
    "What if demand rises by 60%?",
    "Increase the probability of a trip request at each entrance. Both runs use the same road layout and signals.",
  ],
  signals: [
    "Signal timing",
    TrafficCone,
    "Which signal strategy works better?",
    "Compare fixed timing with another controller using matching demand, incidents and vehicle requests.",
  ],
};
const time = (t) =>
  String(Math.floor(t / 60)).padStart(2, "0") +
  ":" +
  String(t % 60).padStart(2, "0");
const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
const scenario = (peak, closed) =>
  peak ? (closed ? "peakClosure" : "peak") : closed ? "closure" : "normal";
const selectRuns = (c, peak, closed, seed) =>
  data.runs.filter(
    (r) =>
      r.controller === c &&
      r.case === scenario(peak, closed) &&
      (seed === "all" || String(r.seed) === seed),
  );
function summary(rows) {
  const avg = (key) => mean(rows.map((r) => r.metrics[key]));
  const sum = (key) => rows.reduce((n, r) => n + r.metrics[key], 0);
  return {
    delay: mean(
      rows.map((r) => r.metrics.stopped_vehicle_s / r.metrics.requested),
    ),
    trips: avg("arrived"),
    detours: avg("detours"),
    ambulance: sum("emergency_arrivals"),
    collisions: sum("collisions"),
    peak: avg("peak_queue"),
    requests: avg("requested"),
  };
}
function frame(rows, t) {
  if (!t) return Array(3 + data.edges.length).fill(0);
  return rows[0].frames[t / data.stride - 1].map((_, i) =>
    mean(rows.map((r) => r.frames[t / data.stride - 1][i])),
  );
}
function shifted(points) {
  return points
    .map(([x, y], i) => {
      const [a, b] = points[Math.max(0, i - 1)],
        [u, v] = points[Math.min(points.length - 1, i + 1)];
      const k = 5.5 / Math.hypot(u - a, v - b);
      return [x + (v - b) * k, y - (u - a) * k].join(",");
    })
    .join(" ");
}
const paths = data.paths.map(shifted);
const roadColor = (n) =>
  Math.round(n) === 0 ? "#54d5b7" : Math.round(n) < 4 ? "#f9c25d" : "#ff7667";
function MapPanel({ title, rows, closed, t, index }) {
  const f = frame(rows, t);
  const blocked = closed && t >= 75 && t < 225;
  return (
    <article className="panel">
      <div className="mapTitle">
        <strong>
          <em>{index}</em>
          {title}
        </strong>
        <span>{+f[0].toFixed(1)} stopped</span>
      </div>
      <svg
        className="map"
        viewBox="-20 -9 640 480"
        role="img"
        aria-label={title + " queue map at " + time(t)}
      >
        <image aria-hidden="true" href={city} x="-20" y="-9" width="640" height="480" />
        {paths.map((path, i) => (
          <polyline
            key={i}
            points={path}
            fill="none"
            stroke="#101d29"
            strokeWidth="13"
          />
        ))}
        {paths.map((path, i) => {
          const edge = data.edges[i],
            blockedHere = blocked && edge === "A_B";
          return (
            <polyline
              key={edge}
              points={path}
              fill="none"
              strokeWidth="8"
              stroke={blockedHere ? "#ff5d54" : roadColor(f[i + 3])}
              strokeDasharray={blockedHere ? "11 7" : undefined}
              strokeLinejoin="round"
            >
              <title>
                {edge.replace("_", " → ")} · {f[i + 3].toFixed(1)} stopped
              </title>
            </polyline>
          );
        })}
        {blocked && (
          <g>
            <path
              d="M245 140 V340 Q245 348 255 348 H479 Q490 348 490 338 V140"
              stroke="white"
              strokeDasharray="4 9"
              strokeWidth="4"
              fill="none"
            />
            <path
              d="m237 242 8 11 8-11 M362 340l11 8-11 8 M482 242l8-11 8 11"
              stroke="white"
              strokeWidth="4"
              fill="none"
            />
          </g>
        )}
        {["A", "B", "C", "D"].map((id) => (
          <g key={id} transform={"translate(" + data.nodes[id] + ")"}>
            <circle r="18" fill="#f1f7fa" stroke="#112535" strokeWidth="4" />
            <text y="6" fontSize="18" fontWeight="800" fill="#102534">
              {id}
            </text>
          </g>
        ))}
        <g
          fill="#e2f0f6"
          fontWeight="700"
          fontSize="14"
          stroke="#17252e"
          strokeWidth="5"
          paintOrder="stroke"
        >
          <text x="367" y="85">
            ROAD 11A
          </text>
          <text x="366" y="316">
            DHANMONDI 9A
          </text>
        </g>
        {blocked && (
          <g>
            <rect
              x="304"
              y="142"
              width="127"
              height="31"
              rx="6"
              fill="#ffdbd5"
            />
            <text x="367" y="163" fill="#862b23" fontWeight="800" fontSize="15">
              A → B CLOSED
            </text>
          </g>
        )}
      </svg>
    </article>
  );
}
function Select({ label, value, options, onChange }) {
  return (
    <label>
      {label}
      <span className="select">
        <select value={value} onChange={(e) => onChange(e.target.value)}>
          {Object.entries(options).map(([v, name]) => (
            <option key={v} value={v}>
              {name}
            </option>
          ))}
        </select>
        <ChevronDown size={15} />
      </span>
    </label>
  );
}
function download(left, right) {
  const cols = Object.keys(left[0].metrics);
  const lines = [
    ["plan", "scenario", "controller", "seed", ...cols],
    ...[left, right].flatMap((rows, i) =>
      rows.map((r) => [
        i + 1,
        r.case,
        r.controller,
        r.seed,
        ...cols.map((c) => r.metrics[c]),
      ]),
    ),
  ];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([lines.map((l) => l.join(",")).join("\n")], { type: "text/csv" }),
  );
  a.download = "simucity-dhanmondi.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function initial() {
  const q = new URLSearchParams(location.hash.slice(1));
  const pick = (key, values, fallback) =>
    values.includes(q.get(key)) ? q.get(key) : fallback;
  return {
    mode: pick("mode", Object.keys(modes), "road"),
    peak: pick("peak", ["yes", "no"], "yes"),
    closed: pick("closed", ["yes", "no"], "no"),
    policy: pick("policy", Object.keys(names), "fixed"),
    alternative: pick("alternative", Object.keys(names).slice(1), "adaptive"),
    seed: pick("seed", ["all", ...data.seeds.map(String)], "all"),
    t: Number(
      pick(
        "t",
        Array.from({ length: 31 }, (_, i) => String(i * 10)),
        "200",
      ),
    ),
  };
}
const segments = {
  W1_A: "Road 11A · West to A",
  A_B: "Road 11A · A to B",
  E1_B: "Road 11A · East to B",
  B_A: "Road 11A · B to A",
  W2_C: "Road 9A · West to C",
  C_D: "Road 9A · C to D",
  E2_D: "Road 9A · East to D",
  D_C: "Road 9A · D to C",
  N1_A: "North entrance to A",
  N2_B: "North entrance to B",
  S1_C: "South entrance to C",
  S2_D: "South entrance to D",
};
function Pressure({ left, right, t }) {
  const before = frame(left, t),
    after = frame(right, t);
  const changes = data.edges
    .map((id, i) => ({
      name: segments[id] || id.replace("_", " → "),
      v1: before[i + 3],
      v2: after[i + 3],
      delta: after[i + 3] - before[i + 3],
    }))
    .filter((r) => Math.abs(r.delta) > 0.05)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 3);
  return (
    <div className="pressure">
      <strong>Biggest queue changes at {time(t)}</strong>
      <div>
        {changes.length ? (
          changes.map((r) => (
            <section key={r.name}>
              <span>{r.name}</span>
              <b className={r.delta > 0 ? "worse" : "better"}>
                {r.delta > 0 ? "+" : ""}
                {+r.delta.toFixed(1)}
              </b>
              <small>
                {+r.v1.toFixed(1)} → {+r.v2.toFixed(1)} stopped
              </small>
            </section>
          ))
        ) : (
          <p>Queues match across both plans at this point. Move the replay slider to compare another time.</p>
        )}
      </div>
    </div>
  );
}
function App() {
  const [state, set] = useState(initial),
    [playing, play] = useState(false),
    [copy, msg] = useState("");
  const { mode, peak, closed, policy, alternative, seed, t } = state;
  const patch = (changes) => {
    set((s) => ({ ...s, ...changes }));
    msg("");
  };
  const signals = mode === "signals",
    road = mode === "road",
    demand = mode === "demand";
  const first = signals ? "fixed" : policy,
    second = signals ? alternative : policy;
  const left = useMemo(() => selectRuns(
    first, !demand && peak === "yes", !road && closed === "yes", seed,
  ), [first, demand, peak, road, closed, seed]);
  const right = useMemo(() => selectRuns(
    second, demand || peak === "yes", road || closed === "yes", seed,
  ), [second, demand, peak, road, closed, seed]);
  const a = useMemo(() => summary(left), [left]),
    b = useMemo(() => summary(right), [right]);
  const titles = road
    ? ["Road open", "Temporary closure"]
    : demand
      ? ["Normal demand", "Rush hour"]
      : [names.fixed, names[alternative]];
  const n = left.length;
  const fmt = (v, places = 1) => String(+v.toFixed(places));
  const signed = (v) => (v > 0 ? "+" : "") + fmt(v);
  const metrics = [
    ["delay", "Stopped time per trip", "s"],
    ["trips", "Completed trips", ""],
    ["ambulance", "Ambulances arrived", "/" + n],
    ["detours", "Trips detoured", ""],
  ];
  const delta = ((b.delay - a.delay) / a.delay) * 100;
  const overall = n > 1 ? "3 matched runs" : "Run " + seed;
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      set((s) => ({ ...s, t: Math.min(300, s.t + 10) }));
    }, 480);
    return () => clearInterval(id);
  }, [playing]);
  useEffect(() => {
    if (t === 300) play(false);
  }, [t]);
  async function share() {
    play(false);
    const hash = new URLSearchParams(state).toString();
    try {
      history.replaceState(null, "", "#" + hash);
      await navigator.clipboard.writeText(location.href);
      msg("Copied");
    } catch {
      msg("Copy URL from address bar");
    }
  }
  return (
    <>
      <SkipLink/>
      <header>
        <div className="wrap row">
          <div className="brand">
            <i>
              <Route size={22} />
            </i>
            SimuCity
          </div>
          <span className="tag">
            <MapPin size={15} />
            Dhanmondi, Dhaka
          </span>
          <div className="right">
            {location.protocol.startsWith("http") && <a href={location.pathname} style={{color:"white"}}>Map lab</a>}
            {location.protocol.startsWith("http") && (
              <button onClick={share} title={copy || "Share"} aria-label={copy || "Share"}>
                <Link2 />
                {copy === "Copied" ? "Copied" : copy ? "Copy URL" : "Share"}
              </button>
            )}
            <button onClick={() => download(left, right)}>
              <Download />
              CSV
            </button>
          </div>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="wrap">
        <nav aria-label="Experiment">
          {Object.entries(modes).map(([id, [name, Icon]]) => (
            <button
              key={id}
              aria-pressed={mode === id}
              onClick={() => {
                play(false);
                patch({ mode: id });
              }}
            >
              <Icon />
              {name}
            </button>
          ))}
        </nav>
        <h1>{modes[mode][2]}</h1>
        <p className="subtitle">{modes[mode][3]}</p>
        <div className="filters">
          {!demand && (
            <Select
              label="Demand"
              options={{ no: "Normal", yes: "Rush hour · 1.6×" }}
              value={peak}
              onChange={(peak) => patch({ peak })}
            />
          )}
          {!road && (
            <Select
              label="Road 11A"
              options={{ no: "Open", yes: "Temporary closure" }}
              value={closed}
              onChange={(closed) => patch({ closed })}
            />
          )}
          <Select
            label={signals ? "Compare with" : "Signal control"}
            options={
              signals
                ? Object.fromEntries(Object.entries(names).slice(1))
                : names
            }
            value={signals ? alternative : policy}
            onChange={(v) =>
              patch(signals ? { alternative: v } : { policy: v })
            }
          />
          <Select
            label="Sample"
            options={{
              all: "All 3 runs",
              41: "Run 41",
              42: "Run 42",
              43: "Run 43",
            }}
            value={seed}
            onChange={(seed) => patch({ seed })}
          />
        </div>
        <section className="results">
          <div className="summary">
            <div>
              <span>
                5-minute outcome · {titles[0]} → {titles[1]}
              </span>
              <h2>
                {titles[1]}{" "}
                {Math.abs(delta) < 0.05
                  ? "leaves mean delay unchanged"
                  : (delta > 0 ? "increases" : "reduces") +
                    " mean delay by " +
                    Math.abs(delta).toFixed(1) +
                    "%"}
                .
              </h2>
            </div>
            <small>{overall} · Simulation</small>
          </div>
          <div className="stats">
            {metrics.map(([key, name, unit]) => {
              const diff = b[key] - a[key],
                neutral = key === "detours" || diff === 0,
                good = key === "delay" ? diff < 0 : diff > 0;
              return (
                <div key={key}>
                  <span>{name}</span>
                  <strong>
                    {fmt(a[key])}
                    {unit}
                    <ArrowRight />
                    {fmt(b[key])}
                    {unit}
                  </strong>
                  <small className={neutral ? "" : good ? "better" : "worse"}>
                    {!diff
                      ? "No change"
                      : signed(diff) +
                        (key === "delay"
                          ? " seconds"
                          : key === "ambulance"
                            ? " arrived"
                            : " trips")}
                  </small>
                </div>
              );
            })}
          </div>
        </section>
        <section className="replay">
          <div className="row heading">
            <h2>Queue replay</h2>
            <div className="key">
              <span>0</span>
              <span>1–3</span>
              <span>4+ stopped</span>
            </div>
          </div>
          <div className="maps">
            <MapPanel
              rows={left}
              t={t}
              title={titles[0]}
              index="1"
              closed={!road && closed === "yes"}
            />
            <MapPanel
              rows={right}
              t={t}
              title={titles[1]}
              index="2"
              closed={road || closed === "yes"}
            />
          </div>
          <div className="row transport">
            <button
              aria-label={playing ? "Pause" : "Play"}
              onClick={() => {
                if (t === 300) patch({ t: 0 });
                play(!playing);
              }}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <button
              aria-label="Restart"
              onClick={() => {
                play(false);
                patch({ t: 0 });
              }}
            >
              <RotateCcw />
            </button>
            <strong>{time(t)}</strong>
            <input
              aria-label="Replay time"
              type="range"
              min="0"
              max="300"
              step="10"
              value={t}
              onChange={(e) => {
                play(false);
                patch({ t: +e.target.value });
              }}
            />
            <span>05:00</span>
          </div>
          <div className="row foot">
            <span>
              {(road || closed === "yes") &&
                "Striped road = closure · Dotted route = detour · "}
              Ambulance dispatched at 02:30
            </span>
            <a href="https://www.openstreetmap.org/copyright">
              © OpenStreetMap contributors
            </a>
          </div>
          <Pressure left={left} right={right} t={t} />
        </section>
        <section className="notes">
          <h2>
            <Info />
            How to read this comparison
          </h2>
          <p>
            These are recorded SUMO experiments on four junctions with synthetic
            traffic. They do not predict travel times. Each run dispatches one
            ambulance from W1. A missing arrival means it was still in transit
            or waiting when the simulation ended.
          </p>
          <p>
            The top figures cover five minutes. The maps show queues every ten
            seconds. For all runs, counts are averages except ambulance arrivals
            and collision episodes, which are totals. Delay includes stopped
            time and waiting to enter, divided by all requested trips.
          </p>
          <p>
            Collision episodes in plans 1 and 2 were{" "}
            <b>
              {a.collisions} and {b.collisions}
            </b>
            .{" "}
            {a.collisions + b.collisions > 0
              ? "Overlaps in the simulation can affect the results. "
              : ""}
            The CSV includes individual run data.
          </p>
          <details>
            <summary>Inspect all {n * 2} trial results</summary>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      "Plan",
                      "Seed",
                      "Requests",
                      "Completed",
                      "Delay",
                      "Peak queue",
                      "Ambulance",
                      "Collisions",
                    ].map((x) => (
                      <th scope="col" key={x}>{x}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[left, right].map((rows, i) =>
                    rows.map(({ metrics: m, seed }) => (
                      <tr key={i + "-" + seed}>
                        <td>{titles[i]}</td>
                        <td>{seed}</td>
                        <td>{m.requested}</td>
                        <td>{m.arrived}</td>
                        <td>{m.mean_delay_s}s</td>
                        <td>{m.peak_queue}</td>
                        <td>
                          {m.emergency_mean_s
                            ? m.emergency_mean_s + "s"
                            : "Unfinished"}
                        </td>
                        <td>{m.collisions}</td>
                      </tr>
                    )),
                  )}
                </tbody>
              </table>
            </div>
          </details>
        </section>
        <footer>
          SimuCity · Scenario explorer{" "}
          <a href="https://github.com/ohi07/SimuCity">Source & methodology ↗</a>
        </footer>
        <p><a href="?validation">Traffic validation lab</a></p>
        <LegalFooter/>
      </main>
    </>
  );
}
const legal = policyRoute(location.search);
const validation = new URLSearchParams(location.search).has("validation");
if (validation && !legal) document.title = "SimuCity · Traffic validation lab";
if (legal) document.title = "SimuCity · " + policies[legal];
createRoot(document.getElementById("root")).render(
  legal ? <LegalPage name={legal}/> : validation ? <Validation/> :
    location.protocol.startsWith("http") && !location.search.includes("demo") && !location.hash.includes("mode=") ? <Lab/> : <App/>
);
