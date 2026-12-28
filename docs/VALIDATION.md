# Traffic validation protocol (research preview)

Community feedback in [GitHub discussion #216560](https://github.com/orgs/community/discussions/216560) motivates comparisons against independent traffic observations across road types, demand conditions and locations. Thank you to the contributors. This tool computes discrepancies, not proof of real-world accuracy. No field observations are bundled.

## Run a comparison

Open [the validation lab](https://simucity.vercel.app/?validation) (or local `compare.html?validation`). Provide two aggregate CSV files with identical keys or select a recorded SUMO trial for the simulation side. The synthetic example is invented to exercise all five metrics; it is not a measurement from Dhaka. Files are parsed in browser memory, never sent to a server by this feature. Reports are downloaded only on request; they contain supplied values and identifiers.

Schema: `scenario,segment,start_s,end_s,metric,value`. UTF-8, comma-separated, one measurement per row, max 5,000 rows and 2 MiB per file. Unique key is the first five fields. Scenario identifies a location and condition (including road type where relevant), segment identifies a directional measurement location or matched route, and start/end specify integer seconds on the same documented time origin. Do not use names, plates, device IDs or private addresses. Use a single simulated replicate or externally aggregate equivalent seeded runs before uploading; document which in the research manifest. Duplicate keys are rejected.

| Metric | Definition |
| --- | --- |
| volume_veh_per_hour | Count normalized to hourly flow over the specified interval, not raw counts |
| travel_time_s | Mean journey time on the same directional route, with consistent trip inclusion |
| density_veh_per_km | Mean vehicles per kilometer on the same segment and lane aggregation |
| queue_vehicles | Number of stopped vehicles at interval end; use matching stop threshold |
| congestion_fraction | Fraction of interval classified congested using an identical threshold and method |

Recorded Dhanmondi trials expose **queue snapshots only**, sampled every ten seconds (not interval-mean queues), by directional edge. In the validation lab select the trial and download its CSV; scenario IDs are `dhanmondi:normal`, `dhanmondi:closure`, `dhanmondi:peak`, `dhanmondi:peakClosure`. Do not interpret the other replay statistics as field measurements. Existing simulations use synthetic demand and assumed infrastructure.

The report matches exact keys, reports counts and coverage on both sides, and excludes unmatched rows from arithmetic. For each scenario and metric it reports MAE (mean absolute error), RMSE (root mean squared error), and bias (mean simulated minus observed). Hourly flow also reports mean GEH, with each pair's GEH = sqrt(2*(S-O)^2/(S+O)); both zero gives zero. Mean GEH is descriptive, not a regulatory or acceptance criterion. All paired and unpaired values are exported in JSON. No metrics are averaged across incompatible units. Coverage is by row, not by traffic volume.

## Before claiming external validity

1. Audit OSM import against authoritative road topology and permitted movements: direction, turn restrictions, junctions, lanes, signals and disconnected components. Record map version and any manual repairs.
2. Collect legally usable aggregate turning counts, vehicle mix, travel times, densities and queue observations. Document source, license, date, road type, direction, units, sampling method, missingness, thresholds and uncertainty. Never submit raw identifiable video or vehicle IDs.
3. Calibrate demand and parameters on one dataset; lock the model, then validate on held-out sites/time windows not used for calibration. Split by site or period where dependencies exist. Record count coverage and reasons for unmatched records.
4. Compare multiple random seeds, time periods (peak/off-peak), road types and geographically distinct networks. Report variability and confidence intervals using a method appropriate to the sampling structure; this browser tool currently reports deterministic paired descriptive errors, not confidence intervals or automatic calibration.
5. Define decision-specific acceptance criteria in advance with transport-domain experts. Plot spatial and temporal residuals, investigate outliers and unfinished trips, and report both failures and successes. The tool does not yet produce geographic residual maps or ingest observation feeds.

## Contributions welcome

We particularly need documented open aggregate Bangladesh traffic datasets, reusable SUMO import audit fixtures, and independent validation scripts. Open an issue with dataset source/license, coverage, measurement definitions and a proposed reproducible workflow. Do not upload private observations to public issues. No claim of Bangladesh-wide calibration is made.
