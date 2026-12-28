import farmgate from "./farmgate.json";
import React, { useState, useEffect, useRef, useMemo } from "react";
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
import { countries, validCountry, searchUrl } from "./countries.mjs";
import { createSearch } from "./search.mjs";
import {LegalFooter, SkipLink} from "./Legal.jsx";
const countryOptions = countries();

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
async function json(url, params, signal) {
  const timed = (ms) => signal ? AbortSignal.any([signal, AbortSignal.timeout(ms)]) : AbortSignal.timeout(ms);
  if (location.hostname === "simucity.vercel.app") {
    try {
      const response = await fetch("/api/area", {
        method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(params),
        credentials: "omit", cache: "no-store", signal: timed(21000),
      });
      if (response.ok) return await response.json();
    } catch (error) { if (signal?.aborted) throw error; }
  }

  const res = await fetch(url, { credentials: "omit", cache: "no-store", referrerPolicy: "strict-origin-when-cross-origin", signal: timed(24000) });
  if (!res.ok) throw Error();
  return res.json();
}
export default function Lab() {
  const host = useRef(),
    map = useRef(),
    search = useRef();
  const [center, move] = useState(initial),
    [width, size] = useState(
      [500, 1000, 2000].includes(+params.get("width"))
        ? +params.get("width")
        : 1000,
    );
  const [graph, load] = useState(null),
    [pins, pick] = useState([]),
    [blocks, close] = useState([]);
  const [country, setCountry] = useState(() => {
    const code = params.get("country");
    return code !== null && validCountry(code) ? code : "BD";
  });
  const [place, setPlace] = useState("");
  const [liveSuggestions, setLiveSuggestions] = useState(false);
  const [liveTiles, setLiveTiles] = useState(false);
  const [selectedSegment, setSelectedSegment] = useState("");
  const [{status, results}, publish] = useState({status: "idle", results: []});
  if (!search.current) search.current = createSearch(async (q, country, signal) => {
    const data = await json(searchUrl(q, country), {q, ...(country ? {country} : {})}, signal);
    return (data.features || []).slice(0, 5)
      .filter(f => !country || f.properties?.countrycode?.toUpperCase() === country)
      .map(f => ({
        point: [...(f.geometry?.coordinates || [])].reverse(),
        label: [...new Set(["name", "city", "state", "country"].map(k => f.properties?.[k]).filter(Boolean))].join(", "),
      })).filter(r => r.label && r.point.length === 2 && valid(r.point));
  }, publish);
  function clearSearch() {
    search.current.cancel();
    publish({status: "idle", results: []});
  }
  function suggest(q, code, immediate = false) {
    const term = q.trim();
    if (!term || parse(term) || (!immediate && (!liveSuggestions || term.length < 3))) return clearSearch();
    search.current.start(term, code, immediate);
  }
  useEffect(() => () => search.current.cancel(), []);
  const [busy, wait] = useState(""),
    [notice, tell] = useState(""),
    [tiles, failed] = useState(false);
  const [link, share] = useState("");
  const ready = pins.length === 2;
  const base = useMemo(() => ready && shortest(graph, ...pins), [graph, pins, ready]);
  const after = useMemo(() => ready && blocks.length > 0 && shortest(graph, ...pins, blocks), [graph, pins, blocks, ready]);
  function reset() {
    clearSearch();
    load(null);
    setSelectedSegment("");
    pick([]);
    close([]);
    tell("");
    share("");
  }
  function go(point) {
    reset();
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
    m.attributionControl.addAttribution('© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>');
    host.current.setAttribute("role", "region");
    L.control.scale({ imperial: false }).addTo(m);
    const observer = new ResizeObserver(() => m.invalidateSize());
    observer.observe(host.current);
    return () => {
      observer.disconnect();
      m.remove();
    };
  }, []);
  useEffect(() => {
    failed(false);
    if (!liveTiles) return;
    const layer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, referrerPolicy: "strict-origin-when-cross-origin",
    }).on("tileerror", () => failed(true)).on("tileload", () => failed(false)).addTo(map.current);
    return () => layer.remove();
  }, [liveTiles]);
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
        if (!busy && valid(point)) { clearSearch(); move(point); }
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
  function find(e) {
    e.preventDefault();
    if (busy) return;
    const q = place.trim();
    if (parse(q)) return go(parse(q));
    suggest(q, country, true);
  }
  function locate() {
    if (!navigator.geolocation)
      return tell("Location unavailable. Tap the map instead.");
    wait("Locating…");
    clearSearch();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        wait("");
        go([Number(coords.latitude.toFixed(3)), Number(coords.longitude.toFixed(3))]);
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
    clearSearch();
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
      width + "&country=" + country;
    try {
      await navigator.clipboard.writeText(url);
      tell("Area link copied. Road choices stay on this device.");
    } catch {
      share(url);
    }
  }
  return (
    <div className="lab">
      <SkipLink/>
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
      <main id="main-content" tabIndex={-1} className="wrap">
        <section className="labTitle">
          <div>
            <h1>What if a street closes?</h1>
            <p>Choose a neighborhood and test a detour on its roads. <a href="?validation">Compare with observed traffic</a>.</p>
          </div>
          <button onClick={copy} aria-describedby="share-warning">
            <Link2 /> Copy area link
          </button>
        </section>
        <p id="share-warning" className="privacyHint">Shared links and scenario downloads contain area coordinates. Share only public study locations.</p>
        <div className="labGrid">
          <aside>
            <h2>Study area</h2>
            <label className="countryLabel">Search country
              <select aria-label="Search country" value={country} disabled={!!busy}
                onChange={e => { const code = e.target.value; setCountry(code); suggest(place, code); }}>
                <option value="">Worldwide</option>
                {countryOptions.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
              </select>
            </label>
            <label htmlFor="place-search">Place or coordinates</label>
            <p id="search-disclosure" className="privacyHint">Search sends your term and country to Photon, through SimuCity or directly if the proxy is unavailable. Use a public landmark, not a private address. Coordinates entered here stay local until a map or road request.</p>
            <form onSubmit={find}>
              <input
                required
                id="place-search" aria-describedby="search-disclosure"
                name="place"
                value={place}
                disabled={!!busy}
                onChange={e => { setPlace(e.target.value); suggest(e.target.value, country); }}
                placeholder="Place or lat, lon"
                maxLength={120}
              />
              <button type="submit" disabled={!!busy} aria-label="Search for place or coordinates">
                <Search />
              </button>
            </form>
            <label className="optionalChoice">
              <input type="checkbox" checked={liveSuggestions} disabled={!!busy} onChange={e => {
                setLiveSuggestions(e.target.checked); clearSearch();
              }}/> Enable live suggestions (sends partial search terms)
            </label>
            <div className="searchResults" aria-live="polite" aria-busy={status === "searching"}>
              {status === "searching" && <div className="searchSkeleton" role="status">Searching…<i/><i/></div>}
              {status === "empty" && <p>No matches. Try Worldwide, another landmark, or coordinates.</p>}
              {status === "error" && <p>Search unavailable. Retry or tap the map.</p>}
              {status === "idle" && <p>{liveSuggestions ? "Type at least 3 characters, or enter coordinates and press Search." : "Enter a place or coordinates, then press Search."}</p>}
              {results.map((r, i) => (
                <button className="match" key={i} disabled={!!busy} onClick={() => { setPlace(r.label); go(r.point); }}>
                  <MapPin />{r.label}
                </button>
              ))}
            </div>
            <button className="locate" disabled={!!busy} onClick={locate} aria-describedby="location-disclosure">
              <LocateFixed /> Use approximate location
            </button>
            <p id="location-disclosure" className="privacyHint">Browser permission required. Approximate center stays in this page until you request map data or share it.</p>
            <p>Tap the map or enter coordinates to center the circle.</p>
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
              <button className="load" disabled={!!busy} onClick={roads} aria-describedby="road-disclosure">
                {busy || "Load roads"} <ArrowRight />
              </button>
            ) : (
              <button className="load" disabled={!!busy} onClick={reset}>
                <Undo2 /> Change area
              </button>
            )}
            <p id="road-disclosure" className="privacyHint">Load roads sends the selected area and diameter to Overpass, except for the bundled Farmgate example.</p>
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
              {graph && <details className="keyboardRoads">
                <summary>Choose route and closures without the map</summary>
                <label htmlFor="route-start">Start A</label>
                <select id="route-start" value={pins[0] ?? ""} onChange={e => {
                  pick(e.target.value ? [Number(e.target.value)] : []); close([]); tell("");
                }}>
                  <option value="">Choose a road point</option>
                  {[...graph.points].map(([id,p]) => <option key={id} value={id}>{p.map(n=>n.toFixed(5)).join(", ")}</option>)}
                </select>
                <label htmlFor="route-end">Destination B</label>
                <select id="route-end" disabled={!pins.length} value={pins[1] ?? ""} onChange={e => {
                  pick(e.target.value ? [pins[0], Number(e.target.value)] : [pins[0]]); close([]); tell("");
                }}>
                  <option value="">Choose a different road point</option>
                  {[...graph.points].filter(([id])=>id!==pins[0]).map(([id,p]) => <option key={id} value={id}>{p.map(n=>n.toFixed(5)).join(", ")}</option>)}
                </select>
                <label htmlFor="road-segment">Road segment</label>
                <select id="road-segment" disabled={!ready} value={selectedSegment} onChange={e => setSelectedSegment(e.target.value)}>
                  <option value="">Choose a road segment</option>
                  {[...graph.segments.values()].map(seg => <option key={seg.key} value={seg.key}>{seg.name || "Road"} · {seg.p.map(n=>n.toFixed(5)).join(", ")}{blocks.includes(seg.key) ? " (closed)" : ""}</option>)}
                </select>
                <button disabled={!ready || !selectedSegment} onClick={() => close(current => current.includes(selectedSegment) ? current.filter(key=>key!==selectedSegment) : [...current,selectedSegment])}>
                  {blocks.includes(selectedSegment) ? "Reopen selected segment" : "Close selected segment"}
                </button>
              </details>}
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
            <div className="mapPrivacy">
              <label className="optionalChoice"><input type="checkbox" checked={liveTiles} onChange={e => setLiveTiles(e.target.checked)}/> Show live OpenStreetMap tiles</label>
              <p className="privacyHint">Tiles reveal the displayed area and your browser request information to OpenStreetMap. The study graph works without tiles.</p>
            </div>
            <div className="mapStage">
              <div ref={host} className="streetMap" aria-label="Interactive street map" />
              {busy === "Loading roads…" && <div className="roadLoading" role="status">
                <div className="searchSkeleton">Loading road network…<i/><i/></div>
              </div>}
            </div>
            <div className="legend">
              <span>Roads</span>
              <span>Original</span>
              <span>Detour</span>
              <span>Closed</span>
            </div>
            <p className="tileStatus" role="status">{tiles ? "Some map tiles could not load." : ""}</p>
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
            Live map tiles and suggestions are optional. Manual place and road lookups are sent to named map providers. The country filter applies to search only. See the Privacy Policy for details.{" "}
            <a href="https://github.com/ohi07/SimuCity">Source & feedback</a> ·{" "}
            <a href="https://github.com/ohi07/SimuCity/blob/main/CONTRIBUTING.md">
              Contribute
            </a>
          </p>
        </div>
        <p><a href="?validation">Traffic validation lab</a></p>
        <LegalFooter/>
      </main>
    </div>
  );
}
