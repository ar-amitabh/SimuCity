"""Generate matched SUMO trials for the read-only scenario explorer."""

import argparse
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from .control import CONTROLLERS, load_policy
from .engine import City
from .network import AXIS
from .roads import geometry

SEEDS = (41, 42, 43)
DURATION = 300
STRIDE = 10
CASES = {
    "normal": (1.0, None),
    "closure": (1.0, "A_B"),
    "peak": (1.6, None),
    "peakClosure": (1.6, "A_B"),
}


def trial(job):
    case, controller, seed = job
    demand, closure = CASES[case]
    policy = load_policy(controller, None)
    with City(seed, demand, "dhanmondi") as city:
        frames = []
        for second in range(DURATION):
            if closure and second == 75:
                city.closed.add(closure)
            if second == 150:
                city.enqueue("W1", "ambulance")
            if closure and second == 225:
                city.closed.discard(closure)
            city.tick(controller, policy)
            if city.t % STRIDE == 0:
                frames.append(
                    [
                        city.queued,
                        city.backlog,
                        city.arrived,
                        *[city.queues[e] for e in AXIS],
                    ]
                )
        return {
            "case": case,
            "controller": controller,
            "seed": seed,
            "metrics": city.metrics(),
            "frames": frames,
        }


def generate(workers):
    points, shapes = geometry("dhanmondi")
    height = max(y for _, y in points.values())

    def screen(p):
        return [p[0], round(height - p[1], 2)]

    jobs = [(case, c, s) for case in CASES for c in CONTROLLERS for s in SEEDS]
    # libsumo owns one process-global simulation. Keep parallel trials isolated.
    with ProcessPoolExecutor(max_workers=workers) as pool:
        runs = list(pool.map(trial, jobs))
    return {
        "duration": DURATION,
        "stride": STRIDE,
        "seeds": SEEDS,
        "nodes": {k: screen(v) for k, v in points.items()},
        "edges": list(AXIS),
        "paths": [[screen(p) for p in shapes[e]] for e in AXIS],
        "runs": runs,
    }


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--workers", type=int, choices=range(1, 9), default=3)
    cli.add_argument("--output", type=Path, default=Path("web/src/trials.json"))
    args = cli.parse_args()
    args.output.write_text(
        json.dumps(generate(args.workers), separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
