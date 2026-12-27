import farmgate from "./farmgate.json";
import React, { useState, useEffect, useRef } from "react";
import {
  Route,
  Search,
  LocateFixed,
  Link2,
  ArrowRight,
  MapPin,
  Undo2,
  Download,
} from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./lab.css";
import { meters, network, shortest, scenarioReport } from "./roads.mjs";

const valid = ([a, b]) =>
  Number.isFinite(a) &&
  Number.isFinite(b) &&
  Math.abs(a) <= 85 &&
  Math.abs(b) <= 180;
function parse(s) {
  const parts = s.trim().split(/\s*,\s*/);
  if (parts.length === 2 && parts.every(Boolean) && valid(parts.map(Number)))
    return parts.map(Number);
}
const params = new URLSearchParams(location.hash.slice(1));
const initial = parse(params.get("center") || "") || [23.758, 90.389];
const fmt = (r) => (r ? r.distance + " m" : "No path");
async function json(url, params) {
  if (location.hostname === "simucity.vercel.app") {
    try {
      const response = await fetch("/api/area?" + new URLSearchParams(params), {
        signal: AbortSignal.timeout(21000),
      });
      if (response.ok) return await response.json();
    } catch {}
  }

  const res = await fetch(url, { signal: AbortSignal.timeout(24000) });
  if (!res.ok) throw Error();
  return res.json();
}
export default function Lab() {
  const host = useRef(),
    map = useRef(),
    last = useRef(0);
  const [center, move] = useState(initial),
    [width, size] = useState(
      [500, 1000, 2000].includes(+params.get("width"))
        ? +params.get("width")
        : 1000,
    );
  const [graph, load] = useState(null),
    [pins, pick] = useState([]),
    [blocks, close] = useState([]);
  const [results, list] = useState([]),
    [busy, wait] = useState(""),
    [notice, tell] = useState(""),
    [tiles, failed] = useState(false);
  const [link, share] = useState("");
  const ready = pins.length === 2;
  const base = ready && shortest(graph, ...pins),
    after = ready && blocks.length > 0 && shortest(graph, ...pins, blocks);
  function reset() {
    load(null);
    pick([]);
    close([]);
    tell("");
    share("");
  }
  function go(point) {
    reset();
    list([]);
    map.current.setView(point, 16, { animate: false });
    move(point);
  }
  useEffect(() => {
    const m = (map.current = L.map(host.current, {
      preferCanvas: true,
      minZoom: 3,
      maxZoom: 19,
      worldCopyJump: true,
    }).setView(initial, 16));
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      maxZoom: 19,
    })
      .on("tileerror", () => failed(true))
      .on("tileload", () => failed(false))
      .addTo(m);
    L.control.scale({ imperial: false }).addTo(m);
    const observer = new ResizeObserver(() => m.invalidateSize());
    observer.observe(host.current);
    return () => {
      observer.disconnect();
      m.remove();
    };
  }, []);
  useEffect(() => {
    const m = map.current;
    const circle = L.circle(center, {
      radius: width / 2,
      weight: 2,
      dashArray: "6 6",
      color: "#007869",
      fillOpacity: 0.045,
      interactive: false,
    }).addTo(m);
    if (!graph)
      m.fitBounds(circle.getBounds(), { padding: [12, 12], animate: false });
    function click(e) {
      const point = [e.latlng.lat, e.latlng.wrap().lng];
      tell("");
      share("");
      if (!graph) {
        if (!busy && valid(point)) move(point);
        return;
      }
      if (!ready) {
        let nearest,
          d = 120;
        graph.points.forEach((p, id) => {
          let dist = meters(point, p);
          if (dist < d) {
            nearest = id;
            d = dist;
          }
        });
        if (nearest === undefined || nearest === pins[0])
          tell("Choose a different point on a highlighted road.");
        else pick([...pins, nearest]);
      } else {
        const p = e.layerPoint;
        let closest,
          d = 19;
        graph.segments.forEach((s) => {
          const dist = L.LineUtil.pointToSegmentDistance(
            p,
            m.latLngToLayerPoint(s.p),
            m.latLngToLayerPoint(s.q),
          );
          if (dist < d) {
            closest = s.key;
            d = dist;
          }
        });
        if (closest)
          close((current) =>
            current.includes(closest)
              ? current.filter((key) => key !== closest)
              : [...current, closest],
          );
        else tell("Tap closer to a highlighted road.");
      }
    }
    m.on("click", click);
    return () => {
      circle.remove();
      m.off("click", click);
    };
  }, [graph, center, width, pins, busy]);
  useEffect(() => {
    if (!graph) return;
    const layer = L.polyline(
      [...graph.segments.values()].map((s) => [s.p, s.q]),
      { color: "#09766f", opacity: 0.6, weight: 4, interactive: false },
    ).addTo(map.current);
    return () => layer.remove();
  }, [graph]);
  useEffect(() => {
    const layer = L.layerGroup().addTo(map.current);
    function line(path, color, weight, dashArray) {
      L.polyline(path, { color, weight, dashArray, interactive: false }).addTo(
        layer,
      );
    }
    if (base) line(base.path, "#194ec6", 7);
    if (after) line(after.path, "#e78a00", 5, "9 6");
    for (const block of blocks) {
      const s = graph.segments.get(block);
      line([s.p, s.q], "#dc2249", 9);
    }
    pins.forEach((id, i) =>
      L.marker(graph.points.get(id), {
        interactive: false,
        icon: L.divIcon({
          className: "labPin",
          html: i ? "B" : "A",
          iconSize: [28, 28],
        }),
      }).addTo(layer),
    );
    return () => layer.remove();
  }, [pins, blocks, graph]);
  async function find(e) {
    e.preventDefault();
    const q = e.target.place.value.trim();
    if (!q || busy) return;
    list([]);
    tell("");
    if (parse(q)) return go(parse(q));
    if (Date.now() - last.current < 1500)
      return tell("Please wait a moment before searching again.");
    last.current = Date.now();
    wait("Searching…");
    try {
      const data = await json(
        "https://photon.komoot.io/api/?limit=5&q=" + encodeURIComponent(q),
        { q },
      );
      const places = data.features
        .map((f) => ({
          point: [...f.geometry.coordinates].reverse(),
          label: [
            ...new Set(
              ["name", "city", "state", "country"]
                .map((k) => f.properties[k])
                .filter(Boolean),
            ),
          ].join(", "),
        }))
        .filter((r) => r.label && valid(r.point));
      list(places);
      if (!places.length)
        tell("No matches. Try a nearby landmark or coordinates.");
    } catch {
      tell("Search unavailable. Tap the map or enter latitude, longitude.");
    } finally {
      wait("");
    }
  }
  function locate() {
    if (!navigator.geolocation)
      return tell("Location unavailable. Tap the map instead.");
    wait("Locating…");
    list([]);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        wait("");
        go([coords.latitude, coords.longitude]);
      },
      () => {
        wait("");
        tell("Location unavailable. Search or tap the map instead.");
      },
      { timeout: 10000 },
    );
  }
  async function roads() {
    wait("Loading roads…");
    tell("");
    list([]);
    try {
      const query =
        "[out:json][timeout:18];way(around:" +
        width / 2 +
        "," +
        center.join(",") +
        ')[highway~"^(motorway|trunk|primary|secondary|tertiary|residential|living_street|unclassified|service|road)(_link)?$"];out body geom;';
      const sample =
        center[0] === 23.758 && center[1] === 90.389 && width <= 1000;
      const data = sample
        ? farmgate
        : await json(
            "https://overpass-api.de/api/interpreter?data=" +
              encodeURIComponent(query),
            { lat: center[0].toFixed(5), lon: center[1].toFixed(5), width },
          );
      if (data.remark) throw Error();
      const g = network(data.elements, center, width);
      if (!g.segments.size)
        return tell(
          "No connected road segments here. Move the circle or increase its size.",
        );
      load(g);
      if (sample) tell("Farmgate · saved OSM roads, 27 Dec 2026");
    } catch {
      tell(
        "Road service unavailable. Try a smaller area, retry later or open the SUMO demo.",
      );
    } finally {
      wait("");
    }
  }
  async function copy() {
    const url =
      location.origin +
      location.pathname +
      "#center=" +
      center.map((x) => x.toFixed(5)).join(",") +
      "&width=" +
      width;
    try {
      await navigator.clipboard.writeText(url);
      tell("Area link copied. Road choices stay on this device.");
    } catch {
      share(url);
    }
  }
  return (
    <div className="lab">
      <header>
        <div className="wrap row">
          <div className="brand">
            <i>
              <Route />
            </i>
            SimuCity
          </div>
          <span className="tag">Street closure lab</span>
          <a href="?demo" className="right">
            SUMO demo <ArrowRight size={16} />
          </a>
        </div>
      </header>
      <main className="wrap">
        <section className="labTitle">
          <div>
            <h1>What if a street closes?</h1>
            <p>Choose a neighborhood and test a detour on its roads.</p>
          </div>
          <button onClick={copy}>
            <Link2 /> Copy area link
          </button>
        </section>
        <div className="labGrid">
          <aside>
            <h2>Study area</h2>
            <form onSubmit={find}>
              <input
                required
                aria-label="Place or coordinates"
                name="place"
                placeholder="Place or lat, lon"
                maxLength={120}
              />
              <button disabled={!!busy} aria-label="Search">
                <Search />
              </button>
            </form>
            {results.map((r, i) => (
              <button className="match" key={i} onClick={() => go(r.point)}>
                <MapPin />
                {r.label}
              </button>
            ))}
            <button className="locate" disabled={!!busy} onClick={locate}>
              <LocateFixed /> Use my location
            </button>
            <p>Tap the map to center the circle.</p>
            <div className="sizes">
              {[500, 1000, 2000].map((d) => (
                <button
                  key={d}
                  disabled={!!busy}
                  aria-pressed={width === d}
                  onClick={() => {
                    reset();
                    size(d);
                  }}
                >
                  {d === 500 ? "500 m" : d / 1000 + " km"}
                </button>
              ))}
            </div>
            <small>
              {center.map((x) => x.toFixed(5)).join(", ")} · Diameter
            </small>
            {!graph ? (
              <button className="load" disabled={!!busy} onClick={roads}>
                {busy || "Load roads"} <ArrowRight />
              </button>
            ) : (
              <button className="load" disabled={!!busy} onClick={reset}>
                <Undo2 /> Change area
              </button>
            )}
            <div role="status">
              {notice || busy}
              {link && (
                <input
                  aria-label="Area URL"
                  readOnly
                  value={link}
                  onFocus={(e) => e.target.select()}
                />
              )}
            </div>
            <div className="labStats">
              <h2>Detour distance</h2>
              <p>
                {!graph
                  ? "Load roads to start."
                  : !ready
                    ? "Tap a highlighted road to set " +
                      (pins.length ? "destination B." : "start A.")
                    : !base
                      ? "No path in this area. Try different points."
                      : "Tap a road segment to close it. Tap again to reopen. Select multiple segments."}
              </p>
              {ready && (
                <>
                  <div>
                    <span>Original</span>
                    <b>{fmt(base)}</b>
                  </div>
                  <div>
                    <span>With closure</span>
                    <b>{blocks.length ? fmt(after) : "—"}</b>
                  </div>
                  {blocks.length > 0 && (
                    <p>
                      {blocks.length} closed{" "}
                      {blocks.length === 1 ? "segment" : "segments"} ·{" "}
                      {after && base
                        ? "+" + (after.distance - base.distance) + " m"
                        : "No detour inside circle"}
                    </p>
                  )}
                </>
              )}
              {ready && (
                <button
                  onClick={() => {
                    const report = scenarioReport(
                      graph,
                      center,
                      width,
                      pins,
                      blocks,
                    );
                    const blob = new Blob([JSON.stringify(report, null, 2)], {
                      type: "application/json",
                    });
                    const url = URL.createObjectURL(blob);
                    const anchor = document.createElement("a");
                    anchor.href = url;
                    anchor.download = "simucity-scenario.json";
                    anchor.click();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                  }}
                >
                  <Download /> Download scenario
                </button>
              )}
              {!!pins.length && (
                <button
                  onClick={() => {
                    if (blocks.length) close([]);
                    else pick([]);
                    tell("");
                  }}
                >
                  <Undo2 />
                  {blocks.length ? "Reopen all roads" : "Reset points"}
                </button>
              )}
            </div>
          </aside>
          <div className="mapBox">
            <div
              ref={host}
              className="streetMap"
              aria-label="Interactive street map"
            />
            <div className="legend">
              <span>Roads</span>
              <span>Original</span>
              <span>Detour</span>
              <span>Closed</span>
            </div>
            {tiles && <p>Some map tiles could not load.</p>}
          </div>
        </div>
        <div className="context">
          <p>
            Shortest distance inside the circle, using mapped road directions
            and basic access tags. Points snap to nearby road nodes. Turn
            restrictions, traffic and travel times are excluded. For experiments
            only.
          </p>
          <p>
            Map tiles come from OpenStreetMap. Searches go to Photon and road
            requests go to Overpass via SimuCity or directly. Requests may be
            cached. Location requires permission. Shared links include
            coordinates.{" "}
            <a href="https://github.com/ohi07/SimuCity">Source & feedback</a> ·{" "}
            <a href="https://github.com/ohi07/SimuCity/blob/main/CONTRIBUTING.md">
              Contribute
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
