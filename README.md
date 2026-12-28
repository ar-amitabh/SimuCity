# SimuCity

[![MIT License](https://img.shields.io/badge/code-MIT-green)](LICENSE) [![Tests](https://github.com/ohi07/SimuCity/actions/workflows/test.yml/badge.svg)](https://github.com/ohi07/SimuCity/actions/workflows/test.yml)

**An open-source traffic experimentation platform. Contributions welcome!**

[Contributing](CONTRIBUTING.md) · [Open issues](https://github.com/ohi07/SimuCity/issues) · [Roadmap](ROADMAP.md) · [Performance and UI audit](docs/PERFORMANCE_UI_AUDIT.md) · [Compliance audit](docs/COMPLIANCE_AUDIT.md) · [Community guidelines](CODE_OF_CONDUCT.md) · [Security](SECURITY.md)

The original software uses the MIT license. Geographic data uses ODbL; see [data licensing](DATA_LICENSE.md).

[Open the street closure lab](https://simucity.vercel.app/) · [Compare SUMO trials](https://simucity.vercel.app/?demo)

[Privacy](https://simucity.vercel.app/?legal=privacy) · [Terms](https://simucity.vercel.app/?legal=terms) · [Cookies](https://simucity.vercel.app/?legal=cookies) · [Refunds](https://simucity.vercel.app/?legal=refunds) (preview disclosures; legal review pending).

## Try a neighborhood

1. Choose a search country (Bangladesh by default) or Worldwide, then search by place or enter latitude, longitude. You can also tap the map or allow location access.
2. Pick a 500 m, 1 km or 2 km diameter and select **Load roads**.
3. Tap highlighted roads to set A and B. Tap road segments to close or reopen them in both directions. Compare multiple closures at once. The orange line shows the shortest remaining path within the circle, if one exists. Download a scenario report with points, closure geometry, distances, and map attribution.
4. Use **Copy area link** to share the center, diameter and search country. The link contains coordinates.

The street lab uses Leaflet and OpenStreetMap. Live tiles and live suggestions are off until enabled. Manual search and road loading send user-requested lookups to Photon and Overpass; use public study areas and avoid sensitive addresses. The default Farmgate circle up to 1 km uses the bundled 27 December 2026 OSM snapshot in `web/src/farmgate.json` (ODbL). The production site uses a bounded Vercel function to request Photon searches and Overpass roads for other areas. Interactive requests use POST and no-store; legacy GET requests default to no-store. Only explicitly public GET road requests (public=1) use the optional road cache. Static builds and the fallback contact providers directly. These shared services can be slow or rate limited. For higher volume, switch to dedicated providers or self-host them. [Map data © OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright).

The browser computes distances on the loaded graph with basic access and direction rules. Points snap to nearby road nodes. Paths outside the boundary, turn restrictions and traffic conditions are excluded. This is an educational experiment. Use a navigation service for actual trips. The separate SUMO demo uses the Dhanmondi scenario only.

## Dhanmondi experiments

**What happens to the rest of Dhanmondi when a road closes?** SimuCity lets students, transport researchers and neighborhood groups compare a proposed change against a baseline. Inspect queues street by street, check how many trips finish and see whether an ambulance reaches its destination before the simulation ends.

## Scenario explorer

<picture>
  <source type="image/webp" srcset="docs/explorer-480.webp 480w, docs/explorer-960.webp 960w, docs/explorer-1360.webp 1360w" sizes="(max-width: 600px) 100vw, 960px">
  <img src="docs/explorer-960.webp" width="960" height="1201" loading="lazy" alt="Comparison of Road 11A open and temporarily closed under simulated rush-hour demand">
</picture>

The browser-only explorer replays 60 recorded SUMO trials. Each visitor has independent controls. It works offline, uses no location data and makes no simulator API requests. The local dashboard below runs new simulations.

- **Road closure** compares an open road with a 150-second restriction on new trips from A toward B.
- **Rush hour** raises the chance of a request at each entrance by 60%. The number of trips realized varies with the seed.
- **Signal timing** compares fixed signals with adaptive rules, DQN, PPO or multi-agent control.

Switch between three individual seeds and the aggregate. Drag the replay slider to locate the largest queue changes at each ten-second sample. Export the selected runs as CSV. On a web host, **Share** copies a link with the selected controls and replay time.

**Example.** In three five-minute rush-hour runs with fixed signals, closing A → B increased mean stopped time from 46.7 to 53.6 seconds per request. The ambulance finished by the cutoff in three open-road runs and zero closure runs. Both groups recorded a collision episode. These small synthetic experiments illustrate a planning question. They cannot establish travel times, operational safety or real emergency response performance.

### Build the standalone demo

With Node.js 22.12+ or 24, run the following from the project root.

```bash
npm --prefix web ci
npm --prefix web run build:public
```

Open `web/dist-public/index.html` directly for the offline SUMO explorer. Serve only `web/dist-public/` on a static HTTPS host for the full street lab. Run `node --test web/src/*.test.mjs web/lib/*.test.mjs` to check routing, search, caching and control projection. Production uses a direct upload of the built index plus `web/api/area.js`, `web/lib/cache.mjs`, `web/vercel.json` and a module-type package.json. Optional Redis settings and the updated privacy boundaries are described in the [compliance audit](docs/COMPLIANCE_AUDIT.md). To enable automatic deployments, connect this repository with root `web`, framework Other, build command `npm run build:public` and output `dist-public`. The local server has a shared writable control API and should remain on loopback. The regular build also makes this explorer available via **Compare** in the local dashboard.

### Reproduce the data

After the Python installation below, run `python -m simucity.scenarios --workers 3` from the root and rebuild the web app. The generator uses the bundled policies and separate SUMO processes. It writes `web/src/trials.json` with four demand/closure combinations, five controllers and three seeds. Every trial starts empty and dispatches an ambulance at 150 seconds, including open-road trials. Frames contain stopped count, pending count, completed trips and directional queues in the listed edge order. The comparison uses mean stopped vehicle-seconds per requested trip across seeds. The ambulance and collision counts are totals.

### Public launch criteria

### Traffic validation lab

Open [the validation lab](https://simucity.vercel.app/?validation) to compare aggregate observed and simulated CSV measurements by scenario, directional segment, time window and metric. It reports coverage, MAE, RMSE, bias and descriptive flow GEH. The included example is synthetic, and recorded SUMO trials can export directional queue snapshots. No files are uploaded. See [the validation protocol and contribution guide](docs/VALIDATION.md).

The first audience is a class or planning workshop exploring a proposed closure. Before recommending changes on real streets, validate turning counts, vehicle mix, intersection timing and journey times against observed data. Resolve prolonged vehicle overlaps, measure outcomes for unfinished trips over longer runs and validate on additional districts. Any future service accepting custom jobs needs isolated workers, resource limits and abuse controls.

## Run the local dashboard

<picture>
  <source type="image/webp" srcset="docs/dashboard-480.webp 480w, docs/dashboard-960.webp 960w, docs/dashboard-1360.webp 1360w" sizes="(max-width: 600px) 100vw, 960px">
  <img src="docs/dashboard-960.webp" width="960" height="861" loading="lazy" alt="Local SimuCity SUMO dashboard with traffic controls and statistics">
</picture>

Use Python 3.12 and Node.js 22.12+ or 24. The tested environment was Linux x86-64. On Windows, use Ubuntu in WSL2 for the same setup. Run these commands in a Bash shell.

```bash
git clone https://github.com/ohi07/SimuCity.git
cd SimuCity
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -e .
npm --prefix web ci
npm --prefix web run build
python -m simucity.server
```

Open [localhost:8000](http://127.0.0.1:8000). The Python dependencies include SUMO, libsumo and netconvert. Keep the virtual environment active so that netconvert is on PATH. The bundled NumPy policies run on CPU without PyTorch. For frontend development, run `npm --prefix web run dev` in another terminal while the server is running.

The dashboard opens after 65 simulated seconds of adaptive control. Pause, choose a controller, then reset to start at second zero. Reset preserves the selected controller, demand and playback settings. All tabs share one simulation. Keep the server on loopback and use a single worker.

### Try an incident

1. Select **Dhanmondi · Dhaka**. Switching networks resets the clock and clears incidents. Enable the heatmap to see stopped vehicles in each direction.
2. Under **Road or entrance**, close **A → B**. New trips from W1 toward E1 take A → C → D → B. The red stripes show the closed direction. B → A stays open.
3. Select W1 and dispatch an ambulance. Watch for a red junction badge on its approach. Priority requests can change the next green, but the ambulance must still clear queues.
4. Reopen A → B. Pause and step forward one second at a time. Export a CSV snapshot or inspect the last ten collision episodes below the map when present.

### Street data and assumptions

The [road coordinates](simucity/dhanmondi.json) and [background map](web/src/dhanmondi.svg) are derived from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The source extract covers [this bounding box](https://api.openstreetmap.org/api/0.6/map?bbox=90.367,23.745,90.378,23.753). Run `python tools/build_map.py path/to/map.osm` from the project root to regenerate both files from a compatible local XML extract. The selected node and way IDs are recorded in the JSON. Future map edits may change them.

The display rotates Road 11A onto the horizontal axis. Direction labels refer to the display. The simulated network follows five selected OSM ways, including sections of Road 11A, Dhanmondi 9A and Road 12A. E1 and E2 are separate cut points on the same curved road. Other side streets and buildings provide visual context only. The synthetic grid is selectable for comparison. Lane counts, permitted movements, signals and demand are experimental assumptions. There is no field calibration or pedestrian traffic.

### Traffic and signal model

- Two lanes per direction use left-hand traffic and 0.4 m sublanes. Cars, buses, motorcycles and bicycle-class rickshaws account for 39%, 10%, 31% and 20% of requests respectively. Each entrance's per-second probability is its rate in [engine.py](simucity/engine.py) multiplied by 0.5 and the demand setting.
- A quarter of regular requests sample a destination requiring a turn at the first junction. The rest request a straight trip. Routing minimizes the number of open links and preserves the requested exit. A closure affects trips awaiting admission. Vehicles already assigned to SUMO keep their routes. If no route remains, the head of that entrance's queue waits until one is available. The dashboard counts turning and detoured trips when submitted to SUMO.
- Fixed timing requests a change of axis after 24 seconds of green. Adaptive control sums stopped vehicles plus 0.35 times vehicle count for each axis and gives the current axis a two-point preference.
- One approach receives green at a time. Within the selected axis, emergency requests come first, followed by occupied approaches and then the least recently served approach. This common rule applies to all five controllers.
- Normal minimum green is eight seconds. Priority can shorten it to four seconds. A change requires three seconds yellow and at least one second all-red. The all-red interval extends while a vehicle or its tail still occupies the junction. After 40 seconds the controller must change axis unless priority intervenes.
- SUMO advances twice per simulated second and checks junction collisions. Teleportation is disabled and collisions issue warnings. One continuous contact between a pair of vehicles counts as one episode. The CSV retains the half-second contact records separately.

## Compare controllers

Install the research dependencies in the same environment. The first command selects the CPU build of PyTorch on Linux.

```bash
python -m pip install torch --index-url https://download.pytorch.org/whl/cpu
python -m pip install -e ".[research,test]"
python -m pytest -q
python -m simucity.research compare --controllers fixed adaptive dqn ppo multi --bundled --seeds 41 42 43 --seconds 300 --incidents
```

The command writes `runs/comparison.csv`. Each controller starts with an empty Dhanmondi network and the same seeded requests. A → B closes at 75 seconds, an ambulance is requested at W1 at 150 seconds and the road reopens at 225 seconds. Add `--scenario grid` to use the synthetic layout. Omit `--incidents` for uninterrupted traffic. Use `--directory` to separate experiments.

### Dhanmondi incident trial

The first three numeric columns are means across seeds 41, 42 and 43. The final two columns are totals. [All 15 runs](experiments/dhanmondi.csv)

| Controller | Delay per request (s) | Completed trips | Peak stopped | Ambulances arrived | Collision episodes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fixed time | 43.53 | 187.3 | 98.3 | 2/3 | 0 |
| Adaptive rules | 42.43 | 176.0 | 103.7 | 2/3 | 1 |
| DQN | 56.51 | 152.0 | 138.3 | 2/3 | 1 |
| PPO | 51.38 | 160.3 | 119.3 | 2/3 | 0 |
| Multi-agent actor-critic | 56.96 | 157.0 | 139.7 | 1/3 | 1 |

Adaptive rules had the lowest mean delay and fixed timing completed the most trips. The multi-agent run for seed 42 produced 164 consecutive contact records for one pair, indicating a prolonged overlap. The three learned models used one training seed without incidents. These small trials do not establish controller superiority or safety. The [v0.1 trial](experiments/incident.csv) used different geometry, demand, timing and incident rules, so the numbers cannot be compared directly.

Delay is cumulative stopped vehicle-seconds divided by all requests, including unfinished trips. Each second counts vehicles below 0.1 m/s plus pending entries. Peak stopped counts only vehicles on the road. Trip time includes entrance waiting and is averaged over completed trips only. Speed is an instantaneous mean. Empty emergency times mean no ambulance completed its trip.

## Train and export

```bash
for agent in dqn ppo multi
do
  python -m simucity.research train "$agent" --steps 6144 --seconds 180 --seed 7
done
python -m simucity.research compare --controllers fixed adaptive dqn ppo multi --seconds 300 --incidents
python -m simucity.export
```

Training produces local checkpoints in `runs/`. The dashboard prefers these files when you select a controller and labels them **local**. Only load trusted checkpoints. The export command writes inference weights to `runs/export/` and checks 1,000 observations per model against PyTorch. The bundled files in `simucity/policies/` were produced with PyTorch 2.16.0 CPU, Stable-Baselines3 2.9.2, Gymnasium 1.4.0, NumPy 2.3.5 and SUMO 1.29.0.

Each Gymnasium step spans five seconds. Each junction contributes nine normalized values covering queues, vehicle counts and emergency flags on both axes, plus current axis, green age and clearance. The team reward subtracts 0.01 per stopped or pending vehicle per second and five points per raw collision record. DQN and PPO choose a four-bit action with one bit per junction in A–D order. Zero requests east–west green and one requests north–south. The multi-agent model uses a shared actor with each junction's own observations and those of its two neighbors. A central critic sees all four junctions during training. The dashboard evaluates each policy deterministically.
