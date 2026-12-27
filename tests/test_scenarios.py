import csv
import itertools
import json
from pathlib import Path

from simucity.scenarios import CASES, CONTROLLERS, DURATION, SEEDS, STRIDE, trial

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / "web/src/trials.json").read_text())
ROWS = {(r["case"], r["controller"], r["seed"]): r for r in DATA["runs"]}


def test_experiment_matrix():
    assert set(ROWS) == set(itertools.product(CASES, CONTROLLERS, SEEDS))
    assert len(ROWS) == len(DATA["runs"]) == 60
    assert len(DATA["edges"]) == len(DATA["paths"]) == 24
    for (case, controller, seed), row in ROWS.items():
        metrics = row["metrics"]
        assert metrics["seconds"] == DURATION == DATA["duration"]
        assert len(row["frames"]) == DURATION // STRIDE
        assert DATA["stride"] == STRIDE
        assert (
            metrics["requested"]
            == metrics["active"] + metrics["arrived"] + metrics["backlog"]
        )
        assert row["frames"][-1][:3] == [
            metrics["queued"],
            metrics["backlog"],
            metrics["arrived"],
        ]
        assert all(
            len(frame) == 3 + len(DATA["edges"]) and min(frame) >= 0
            for frame in row["frames"]
        )
        assert metrics["requested"] == ROWS[case, "fixed", seed]["metrics"]["requested"]
        if CASES[case][1]:
            base = "normal" if case == "closure" else "peak"
            before = ROWS[base, controller, seed]
            assert before["metrics"]["requested"] == metrics["requested"]
            assert before["frames"][:7] == row["frames"][:7]
            assert metrics["detours"] > 0
        else:
            assert metrics["detours"] == 0


def test_published_benchmark():
    with (ROOT / "experiments/dhanmondi.csv").open() as file:
        for run in csv.DictReader(file):
            metrics = ROWS["closure", run["controller"], int(run["seed"])]["metrics"]
            for field in (
                "requested",
                "arrived",
                "mean_delay_s",
                "emergency_arrivals",
                "collisions",
            ):
                assert float(run[field]) == metrics[field]


def test_simulation_reproduces_replay():
    key = ("peakClosure", "fixed", 41)
    assert trial(key) == ROWS[key]
