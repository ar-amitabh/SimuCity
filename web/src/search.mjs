// Only the latest search may publish results. A canceled request cannot update UI.
export function createSearch(run, publish, delay = 300, spacing = 1000) {
  let generation = 0, timer, controller, last = -Infinity, active;
  function cancel() {
    generation++;
    clearTimeout(timer);
    controller?.abort();
    active = undefined;
  }
  function start(q, country, immediate = false) {
    const key = JSON.stringify([q, country]);
    if (active === key) return;
    cancel();
    const id = generation;
    active = key;
    publish({ status: "searching", results: [] });
    timer = setTimeout(async () => {
      last = Date.now();
      controller = new AbortController();
      try {
        const results = await run(q, country, controller.signal);
        if (id === generation) publish({ status: results.length ? "ready" : "empty", results });
      } catch {
        if (id === generation) publish({ status: "error", results: [] });
      } finally {
        if (id === generation) active = undefined;
      }
    }, Math.max(immediate ? 0 : delay, spacing - (Date.now() - last)));
  }
  return { start, cancel };
}
