# Performance and UI audit — 28 December 2026

**Follow-up:** The [compliance audit](COMPLIANCE_AUDIT.md) supersedes the map-cache defaults and autocomplete behavior below. Interactive requests now bypass persistent caching; only explicitly public GET road geometry can be cached.

Scope: local FastAPI/SUMO dashboard, browser-only street closure lab, recorded SUMO
comparison explorer and Vercel map proxy. Baseline main: `bf00e957`.
The site remains a public, read-only planning experiment; the local write-enabled
simulator must remain loopback-only. There is no user account, database, ORM, likes,
file upload, advertising, external embed or payment subsystem to alter.

## Findings and decisions before changes

| File / subsystem | Verified finding | Decision / remaining runtime verification |
| --- | --- | --- |
| `web/api/area.js` | Repeated remote Photon and Overpass reads are the likely expensive operations, with upstream timeouts up to 18.5 s. Existing CDN caching, no persistent Redis cache. | Optional bounded Redis plus in-process request coalescing. Real provider latency and Redis hit ratio need production measurement. |
| `web/src/Lab.jsx` | Submit-only search, no latest-request cancellation; results inserted above study-area controls; map height stretched by sidebar and tile error text. | Debounce, abort plus generation guard, fixed suggestion and map regions, loading/empty/error feedback; country selection. Test real providers and devices. |
| `simucity/server.py`, `simucity/engine.py: snapshot()` | Every 120 ms poll recalculated all vehicle positions/angles even if state did not change. Atomic snapshot must stay coherent. | Cache in-process until tick or mutation; adjust poll frequency. SUMO native calls are not database queries. |
| `web/src/main.jsx`, `style.css` | Startup replaced entire layout with text; error and collision list added/removed DOM blocks; controls waited for responses. | Skeleton layout, reserved error region, always-present collision list and reversible UI projections. |
| `web/src/Explorer.jsx`, `explorer.css` | Trial filters and aggregates recomputed every replay frame; mobile header overflowed (343 px document on a 320 px screen). | Memoize stable derived data; compact header. Keep existing recorded trial data and CSV export. |
| `docs/dashboard.png`, `docs/explorer.png` | 304,517 and 298,656-byte raster screenshots; README lacked intrinsic dimensions. | WebP variants and explicit dimensions. Preserve originals and vector map. |
| `web/src/Map.jsx`, `Explorer.jsx` | Above-fold SVG maps use explicit 640×480 geometry and viewBoxes; Leaflet loads 256 px visible/nearby map tiles itself. | Preserve vector map accuracy and provider tile URLs; no raster upload flow. No remote webfonts; system font stack. |
| `simucity/server.py` | No local response compression. | Negotiated Brotli, gzip fallback, no-store simulation responses. |

### Endpoint and N+1 audit

| Endpoint / data | Existing bounds / contract | Change |
| --- | --- | --- |
| GET `/api/area?q=…` | Photon limit=5, existing GeoJSON shape | Hard response cap of five. Optional country code; no pagination for autocomplete. |
| GET `/api/area?lat=…&lon=…&width=…` | 500/1000/2000 m diameter, 4 MB serialized body cap | Same bounded complete graph; never paginate because that breaks adjacency/path evaluation. |
| GET `/api/state` | Single atomic simulation snapshot; 121 history samples, 10 recent collision events | Cache snapshot until tick/control. Active vehicles remain together for correct rendering and metrics. |
| POST `/api/control` | Mutation returns same state shape | Invalidate before mutation; no-store; preserve validation/status codes. |
| Static 60 recorded trials | Local bundle, selected subsets, not list API | Memoized filtering and aggregate. |

No SQL, ORM, database relationship fetching or N+1 queries were found. Native
SUMO per-vehicle position/angle getters in `simucity/engine.py` are the similar
hot loop, but changing them to a different simulation mechanism would risk
semantics. Cursor pagination is not applicable to any current endpoint. Introduce
cursor pagination and server-side size caps when a real persistent collection API
is introduced; do not fragment atomic simulator snapshots or road graphs.

## Changes by requested item

| # | Status and changes |
| --- | --- |
| 1 | Optional Redis: `web/lib/cache.mjs`; cached public searches and road geometry; same-process coalescing, 64 in-flight entries maximum; validation and fail-open. Snapshot cache in local server invalidated on every tick / control. |
| 2 | `web/src/search.mjs`: 300 ms debounce, minimum 1 s between dispatches, cancel on new search, country change, selection or unmount; stale responses cannot publish. Enter submits immediately subject to spacing. Coordinates bypass autocomplete. |
| 3 | README screenshot loading=lazy and intrinsic dimensions. Leaflet already fetches by viewport. Above-fold SVG native geometry has reserved size; no hidden image gallery. |
| 4 | `tools/build_images.py`: generated 480/960/1360 px WebP copies of both original screenshots. README uses responsive picture and medium fallback; GitHub may sanitize picture attributes. No upload endpoint to convert; OSM tiles and SVG remain unchanged. |
| 5 | Search cap=5 enforced by API; road extent and body-size caps retained. No independently paginatable list routes or large tables (see above). |
| 6 | N+1 audit found no ORM queries; reduced duplicate native snapshot reads and memoized route/trial calculations. |
| 7 | Pinned `starlette-compress==3.0.0` for FastAPI: Brotli and gzip negotiation for compressible content above 500 bytes, zstd disabled. Keep Vercel edge compression for public assets/JSON; confirm hosting negotiation after deployment. |
| 8 | Dashboard skeleton preserves header, KPI cards, map and control panels; search suggestions and road-loading overlay use placeholders. Recorded trial explorer is synchronous/offline, no network loading screen. |
| 9 | Reversible pause/resume, speed, demand and close/open project pending values while serializing controls. Failed changes are discarded; error visible and next poll reconciles authoritative state. Reset, step, dispatch, and model loads remain confirmed-only. No likes feature. |
| 10 | Reserve suggestion, map, tile-status and dashboard connection regions; keep collision list mounted; explicit screenshot sizes. User-initiated layout changes and wrapped messages remain possible; field CLS needs RUM. |
| 11 | Compact small-screen explorer header, map constrained independently of sidebar, wrapping legends; 18 Chromium viewport checks (matrix below). |
| 12 | Search idle/no-match/error guidance, no-network instructions, collision list empty text, existing detour instructions, queue comparison empty guidance; no other remotely loaded list views. |
| 13 | 140 ms button/control transitions, visible keyboard focus, reduced-motion CSS overrides animations and inline CSS transitions. Replay controls retain deliberate user-driven time changes. |

## Infrastructure and operation

### Redis (optional; no new paid service required)

Set the following **server-side** environment variables in the Vercel project
or compatible Node server. Do not put secrets in Vite variables, Git, HTML or
browser storage.

- `UPSTASH_REDIS_REST_URL`: HTTPS Redis REST endpoint.
- `UPSTASH_REDIS_REST_TOKEN`: corresponding restricted token.
- `SIMUCITY_CACHE_VERSION`: default `1`. Bump when cached data shape changes.

Keys: `simucity:area:<version>:<sha256(canonical-provider-URL)>`.
Country, search term, rounded center and width are represented in the appropriate
canonical URL. Hashing is a key-format measure, not a privacy guarantee. Do not
use the cache for authenticated, personal or simulator mutations. Search TTL
3600 seconds; road TTL 86400 seconds. Redis writes capped at 512 KB; large
valid responses up to 4 MB still work without Redis. Every Redis operation
has a 350 ms deadline. Missing/invalid credentials, timeout, failure or invalid
cached body fall back to the original upstream read. No caching of failed
provider responses. No write endpoints change Photon/OSM data; TTL and key
version handle freshness. Bumping the version does not purge the CDN; use its
purge/expiry separately. Existing edge TTLs (one day search, seven days roads)
and browser TTL (600 seconds) remain unchanged. A shorter Redis TTL does not
override CDN freshness.

The live simulator is deliberately excluded from Redis and CDN caching;
`Cache-Control: no-store` protects successful local state/control responses.
Do not make the local write-enabled server public without adding authentication,
session isolation and authorization.

For production activation: provision a budget-approved Redis database, configure
the two secret variables, redeploy and use distinct uncached query URLs to test
`X-SimuCity-Cache` (HIT/MISS refers to origin Redis, not CDN). Verify TTL with
the provider dashboard and monitor Redis operations, provider rate limits and
latency. The production project had no Redis environment variables configured at audit time. Until provisioned the existing CDN and in-flight coalescing still work.

### Compression and images

For a local reverse proxy, negotiate `br` and `gzip` once (avoid double
compression), include Vary: Accept-Encoding and preserve no-store. The local
application already negotiates compression. For Vercel use its edge negotiation
and confirm headers with `curl -H 'Accept-Encoding: br'` and gzip. See
[compression deployment documentation](https://vercel.com/docs/edge-network/compression).
The Redis REST implementation follows [Upstash REST commands](https://upstash.com/docs/redis/features/restapi).
The search provider documents the [countrycode filter](https://github.com/komoot/photon/blob/master/docs/api-v1.md).

Regenerate screenshots with `pip install Pillow` then
`python tools/build_images.py`. Use the original PNGs for archival fidelity.
No application upload or image CDN pipeline is needed at present.

| Screenshot | Original PNG bytes | Small WebP | Medium WebP | Large WebP |
| --- | ---: | ---: | ---: | ---: |
| Dashboard | 304517 | 21050 | 54872 | 81824 |
| Explorer | 298656 | 31930 | 87412 | 134560 |

Large variants are 73% and 55% smaller respectively.

## Responsive verification

Chromium, 900 px viewport height, reduced-motion preference, local builds;
external tile errors deliberately simulated. All document scroll widths equal
the viewport after changes (no horizontal overflow in these checks).

| Page | 320 | 375 | 768 | 1024 | 1440 | 1920 | Fix / observed result |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Dashboard / | pass | pass | pass | pass | pass | pass | Reserved status and loading layout |
| Street lab /compare.html | pass | pass | pass | pass | pass | pass | Stable map/suggestions, responsive country field |
| SUMO explorer /compare.html?demo | pass | pass | pass | pass | pass | pass | 320 px header corrected |

This tests document overflow and rendering, not full accessibility, visual
regression, real mobile device, Safari/Firefox, slow-network or CLS field scores.

## Verification

- Python tests: 16 passed (research-only tests excluded because PyTorch is not
  installed in this local environment; the existing GitHub workflow covers
  research training/benchmarking).
- JavaScript Node tests: 10 passed including road closures, map bounds, cache
  hit/miss/failure, country selection, stale request suppression and optimistic
  rollback projection.
- Both Vite builds succeeded; local/public standalone HTML identical.
- Local HTML, CSS, JavaScript and JSON returned HTTP 200 with both Brotli and gzip, and Vary: Accept-Encoding.
- Browser smoke checks (`tools/check_ui.py`): dashboard skeleton and optimistic rollback, all 18 viewport combinations, one debounced request per
  typed word, BD-to-FR search filter, coordinates and saved Farmgate road load
  (network results mocked), no page errors. Live Photon HTTP response separately
  verified for BD countrycode.
- Paused snapshot microbenchmark, 100 local TestClient reads per encoding:
  baseline identity 5973 bytes, median 3.82 ms; updated identity 5973 bytes,
  3.66 ms; Brotli 2154 bytes, 4.50 ms; gzip 2242 bytes, 3.56 ms. Timing is
  approximate, single environment; compression trades CPU for wire bytes.
- Polling at 1× decreases from ~8.3 to ~2 requests/second; paused ~1/sec;
  8× remains ~8.3/sec. These are configured maximum frequencies, not observed
  production throughput. Native snapshot rebuilt only on invalidation.

Remaining QA: real Redis hit/TTL/failover tests and production provider timing,
mobile Safari/Firefox and assistive technology, WPT/Lighthouse CLS and RUM,
long replay/rapid controls and full RL training checks in CI. Verify actual
Vercel CDN compression on production, provider quotas, and deployment health.
