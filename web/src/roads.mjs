// Local distance approximation for a neighborhood-sized network.
export function meters(a, b) {
  return (
    111195 *
    Math.hypot(
      a[0] - b[0],
      (a[1] - b[1]) * Math.cos(((a[0] + b[0]) * Math.PI) / 360),
    )
  );
}
export function network(elements, center, width) {
  const points = new Map(),
    arcs = new Map(),
    segments = new Map();
  for (const { nodes, geometry, tags = {} } of elements) {
    if (
      !nodes ||
      !geometry ||
      [tags.motorcar ?? tags.motor_vehicle ?? tags.vehicle ?? tags.access].some(
        (v) => ["no", "private"].includes(v),
      )
    )
      continue;
    const dir =
      tags.oneway ??
      (tags.junction === "roundabout" || tags.highway === "motorway"
        ? "yes"
        : "no");
    for (let i = 1; i < nodes.length; i++) {
      const [a, b] = nodes.slice(i - 1, i + 1),
        [p, q] = geometry.slice(i - 1, i + 1).map((g) => g && [g.lat, g.lon]);
      if (!p || !q || [p, q].some((x) => meters(x, center) > width / 2))
        continue;
      points.set(a, p);
      points.set(b, q);
      const key = [a, b].sort().join("-"),
        d = meters(p, q);
      segments.set(key, {
        p,
        q,
        key,
        name: tags["name:en"] || tags.name || tags.highway,
      });
      function add(from, to) {
        if (!arcs.has(from)) arcs.set(from, []);
        arcs.get(from).push({ to, key, d });
      }
      if (dir !== "-1") add(a, b);
      if (!["yes", "1", "true"].includes(dir)) add(b, a);
    }
  }
  return { points, arcs, segments };
}
export function shortest(graph, start, end, blocked) {
  const excluded = new Set(
    Array.isArray(blocked) ? blocked : blocked ? [blocked] : [],
  );
  const cost = new Map([[start, 0]]),
    prev = new Map(),
    queue = [start],
    pending = new Set(queue);
  for (let i = 0; i < queue.length; i++) {
    const a = queue[i];
    pending.delete(a);
    for (const { to, key, d } of graph.arcs.get(a) || []) {
      const next = cost.get(a) + d;
      if (excluded.has(key) || next >= (cost.get(to) ?? Infinity)) continue;
      cost.set(to, next);
      prev.set(to, a);
      if (!pending.has(to)) {
        pending.add(to);
        queue.push(to);
      }
    }
  }
  if (!cost.has(end)) return null;
  const path = [];
  for (let v = end; v !== undefined; v = prev.get(v))
    path.push(graph.points.get(v));
  return { path: path.reverse(), distance: Math.round(cost.get(end)) };
}

// Scenario reports include the selected road geometry and are explicit about
// modeled distance, missing paths and source-data limitations.
export function scenarioReport(graph, center, width, pins, blocks) {
  const baseline = shortest(graph, ...pins);
  const alternative = shortest(graph, ...pins, blocks);
  return {
    schema: "simucity.street-study.v1",
    attribution: "© OpenStreetMap contributors",
    dataLicense: "https://opendatacommons.org/licenses/odbl/1-0/",
    coordinateOrder: "latitude, longitude",
    area: { center, diameterMeters: width },
    origin: graph.points.get(pins[0]),
    destination: graph.points.get(pins[1]),
    closures: blocks.map((key) => graph.segments.get(key)),
    baseline,
    alternative,
    additionalMeters:
      baseline && alternative ? alternative.distance - baseline.distance : null,
    limitations:
      "Shortest distance inside the study area; basic direction and access tags only. No traffic, travel times or turn restrictions. Educational use.",
  };
}
