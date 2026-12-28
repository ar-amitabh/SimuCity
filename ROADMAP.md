# Roadmap

SimuCity aims to give students and transport researchers a reproducible environment to test infrastructure and traffic-control decisions.

## Available now

- Public street closure experiments on selected OSM areas
- Recorded Dhanmondi SUMO comparisons and a local interactive simulator
- Fixed, adaptive, DQN, PPO and multi-agent controller experiments
- Multi-segment closure comparison and downloadable reports
- Browser-only matched observed/simulated CSV evaluation with a synthetic example and recorded SUMO queue export

## Next priorities

| Area | Goal |
| --- | --- |
| Map import | Convert an arbitrary bounded OSM road area to a validated SUMO network |
| Experiment editor | Add turning demand, vehicle mix, closure schedules and signal settings |
| Simulation hosting | Isolate jobs with explicit resource limits and per-user results |
| Evaluation | Acquire licensed independent field observations; calibrate on separate data, evaluate across sites and seeds, and document uncertainty |
| Accessibility | Keyboard-accessible map workflows, mobile usability and Bengali translation |
| Research | Evaluate controllers with more seeds and geographically distinct networks |

## Starter contributions

- Add a deterministic route test covering disconnected components.
- Improve keyboard accessibility of the street lab's point and closure selection.
- Contribute a Bengali interface glossary and translation proposal.
- Document a reproducible SUMO network-import fixture with openly licensed data.

Open an issue with a proposed approach if you would like to tackle one. Priorities may change with community feedback. Public navigation recommendations and operational signal control require much more validation.
