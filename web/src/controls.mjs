// Project reversible control values only. The server owns simulation metrics.
export function projectControls(confirmed, pending) {
  if (!confirmed) return null;
  return pending.reduce((s, c) => {
    switch (c.action) {
      case "pause": return {...s, paused: true};
      case "resume": return {...s, paused: false};
      case "speed": return {...s, speed: c.speed};
      case "demand": return {...s, demand: c.demand};
      case "close": return {...s, closed: [...new Set([...s.closed,c.entry])].sort()};
      case "open": return {...s, closed: s.closed.filter(x=>x!==c.entry)};
      default: return s;
    }
  }, confirmed);
}
export function pollInterval(state) {
  if (state?.paused) return 1000;
  return ({1:500,2:250,4:150,8:120})[state?.speed] || 500;
}
