# SimuCity compliance audit — 28 December 2026

Scope: current public browser map lab, recorded SUMO explorer, bounded map proxy
and local-only SUMO console. Baseline `4ec18c48`. This is a technical and content
review, not a legal opinion or certification. Public pages are **interim draft
disclosures**. Qualified counsel and the actual operator must approve them before
a wider or commercial launch.

## Prioritized findings

| Severity | File / surface | Finding and disposition |
| --- | --- | --- |
| High | `web/src/Lab.jsx` | Map tiles requested immediately and partial location terms transmitted while typing. **Fixed:** live tiles and suggestions separately opt-in, off on every reload; manual search and load roads remain available with just-in-time disclosures. |
| High | `web/api/area.js`, `web/lib/cache.mjs` | Lookup coordinates/terms in GET URLs, public CDN and optional Redis retention could identify private locations. **Fixed:** interactive POST with credentials omitted, strict parameter validation, private/no-store, no Redis write. GET remains accepted and defaults to no-store; only explicitly public GET road geometry (`public=1`) remains cacheable. Legacy caches and provider/platform logs need operator review. |
| High | `web/src/Legal.jsx`, footer and hosting | Previously no dedicated policy pages, verified legal identity, private rights contact or governing terms. **Partial:** four transparent draft pages and optional public configuration. Operator details and qualified legal review remain launch blockers. |
| High | `simucity/server.py` | Shared writable local SUMO server has no authentication or per-user isolation. **Existing constraint:** keep loopback-only; added framing and privacy headers. Do not expose control routes publicly. |
| Medium | `web/src/Lab.jsx` | Device location and exported coordinates sensitive. **Fixed:** permission on explicit request, round device location to 0.001 degrees, nearby disclosures and share warning. Browser/provider handling remains external. |
| Medium | `web/build-demo.mjs`, `web/vercel.json` | No explicit CSP, framing, referrer or feature policy. **Fixed:** hash-based standalone script CSP, allowlisted map origins; frame denial, nosniff, strict-origin-when-cross-origin, geolocation self and camera/mic blocked. Inline styles remain needed by Leaflet; direct provider requests still possible only after user action. |
| Medium | `web/src/Lab.jsx`, `web/src/roads.mjs` | Map-only pointer interactions obstruct keyboard users. **Fixed:** coordinate search, labeled start/end/segment selectors and toggle for closures. Native controls support keyboard; screen-reader usability still needs human validation. |
| Medium | `web/src/Explorer.jsx`, `main.jsx`, `Map.jsx`, styles | Landmark/skip navigation, chart semantics, icon/border contrast, label and focus gaps. **Fixed:** skip to main, visible labels, descriptive buttons, SVG role and decorative background handling, table headers and darker borders/icons. |
| Medium | `README.md`, `DATA_LICENSE.md`, map assets | Map provider attribution and licenses already present; no stock imagery found. **Retained:** OSM attribution even with tiles off, project MIT and ODbL notices, dependency notices. Verify upstream extract terms and current service policies before scaling. |
| Low | `web/src/Explorer.jsx`, `Lab.jsx`, README | No fake endorsements, ratings, paid-user counts, testimonials or guarantees found. Synthetic experiment caveats already present; policy pages reinforce limitations. |
| Low | Forms and browser storage | No sign-up, checkout, newsletter, marketing consent, application cookies, web storage, analytics scripts or embeds found. **No tracking consent banner or forced terms checkbox added:** no corresponding functionality. Optional switches are not a general legal consent record. |

## Implemented changes (16 requested items)

1–5. Dedicated `?legal=privacy`, `?legal=terms`, `?legal=cookies` and
`?legal=refunds` routes (also on the local `compare.html`, offline standalone
file). Footer on every app view; no account, payments or returns; no fictitious
company identity, registration, address, response SLA, jurisdiction or legal
guarantee. Real public source/support repository link; explicitly warn that
GitHub issues are public and must not contain private data. Final terms remain
draft. Configure build-time public values in `web/.env.local` or the build
environment after owner approval:

- `VITE_PUBLIC_OPERATOR_NAME`: confirmed legal operator name.
- `VITE_PUBLIC_OPERATOR_ADDRESS`: approved public address if required.
- `VITE_PUBLIC_PRIVACY_EMAIL`: monitored, private rights/contact inbox.

All are blank by default. Do not put a private home address or secrets in these
public values. Static direct deployments need a rebuild with the approved
settings. No forced assent to unapproved terms; no payment-adjacent links needed.

6–9. No new persistent storage. Manual search and road requests bounded to existing
limits; optional suggestions and tiles are disabled independently and reversible,
without saving a preference. POST keeps lookup params out of our URL (not a
promise that host or provider never logs request content). GET compatibility
preserved; search bypasses all application persistent caches. Cache opt-in for
public road geometry only: `GET /api/area?lat=…&lon=…&width=500&public=1`.
Old cache entries may outlive the upgrade until expiry; no configured production
Redis was observed in the preceding audit. Review old CDN/browser caches,
runtime logs, hosting retention and vendor contracts. Existing 4 MB body and
five-result cap retained. Search input accepts text only; no identity fields.

10–12. Asset/copy review and regional questions below. No fictional reviews or
logos inserted. No compliance badges or promises of guaranteed results.

13–16. Visible labels and descriptive submit/location/share/road controls, error
and status announcements, keyboard alternative for route endpoints/closures,
skip link, explicit SVG semantics and decorative map-image aria-hidden,
table column scopes, contrast adjustments, existing reduced-motion treatment.
README screenshots already have descriptive alt text and dimensions. The
snapshot map and charts are not equivalents for all nonvisual users; manual
screen-reader and chart-text review remain required.

## Actual data and storage inventory

| Function | Payload / recipient | Persistence / choices |
| --- | --- | --- |
| Public hosting | Request IP/browser metadata, URL, timing, diagnostics / Vercel | Hosting logs may exist; exact retention/access/transfers not established by code. |
| Search | Place term, country / Photon, via proxy or direct fallback | Manual submit; optional live suggestions. Interactive POST no-store; provider may log. |
| Road geometry | Center and diameter / Overpass via proxy or direct | Only on Load roads; bundled Farmgate roads need no request. POST no-store; optional explicitly public GET cache as described above. |
| Tile layer | Tile z/x/y, browser IP and origin referrer / OSMF | Only when enabled; turn off any time. Respect provider cache headers. No prefetch or bulk downloads. |
| Browser location | Device-provided coordinates via browser permission | Rounded to 3 decimals for center, page memory only until lookup/share. Browser's location technology/permission is external. |
| Share/export | Center/diameter/country, routes, simulation parameters | User-triggered URL fragment, clipboard, JSON/CSV download. Browser history/files and recipients may persist. |
| Optional Redis | Explicit public GET road response and hash of URL | 24h TTL if configured, no raw lookup keys; hashes are not anonymity. CDN seven days plus stale window; browser 10 min. |
| Local SUMO | Simulation controls and synthetic metrics, no account fields | Shared process memory, snapshot invalidated on mutation/tick. Local server logs requests; no public exposure. |
| GitHub | Public issue text, account data handled by GitHub when visiting | User-directed link, no embedded widget. Review repository support practices. |

No app cookie names, localStorage/sessionStorage/IndexedDB keys, service-worker
registration, tracking pixels, analytics event schemas, advertising identifiers,
third-party fonts, iframe/media embeds, payment or mail SDKs were identified in
the tracked source/dependencies used at runtime. Vercel project metadata returned
webAnalytics.enabledAt=null; this is not proof of absence of hosting logs or
future platform injections. Optional external services are not automatically
loaded on the initial page; hosting still sees the initial page request. Browser
HTTP cache/history and location permissions are not application-written cookie
keys. Browser build test checked no cookies or web-storage entries on all seven
views. No full third-party retention audit or network DPIA completed.

## Asset and copy register

- `simucity/dhanmondi.json`, `web/src/farmgate.json`, `web/src/dhanmondi.svg`,
  geographic content of `web/src/trials.json`: existing OSM-derived data
  provenance/ODbL and attribution in DATA_LICENSE.md, README and UI. Keep
  contributor attribution and review share-alike obligations for new derived data.
- `docs/dashboard.png`, `docs/explorer.png` and six WebP variants: project
  screenshots of its own UI; original source images preserved. Retain OSM credits.
  They show earlier UI versions, not customer endorsements.
- Lucide, React, scheduler, Leaflet: package licenses preserved in standalone
  build. No third-party stock photos, watermarked media, profile avatars, external
  marketing images or testimonials in tracked assets. README badges are
  repository-level external images, not application trackers.
- Real map tiles: official OSM tile service URL, attribution and visible provider
  terms. Before higher-volume use, provide a monitored contact and arrange a
  suitable provider. Referrer policy retains the cross-origin origin referrer
  required by the tile policy.
- No unverified user metrics, reviews, safety or routing guarantees identified.
  Recorded metrics refer to synthetic SUMO runs; do not market them as measured
  traffic, validated travel times or operational emergency-routing outcomes.
  Do not add Google Maps-derived data without reviewing reuse/licensing terms.

## Legal / regional review (not a conclusion on applicability)

- **High — identity and rights handling:** confirm controlling legal person/entity,
  operating jurisdictions, required public address/registration disclosure,
  dedicated private mailbox and rights request workflow including verification,
  retention, incident response, actual provider roles/contracts and transfers.
- **Bangladesh:** ask local counsel to review the [Personal Data Protection Act,
  2026](https://bdlaws.minlaw.gov.bd/act-details-1692.html?lang=en) and phased
  effective provisions, and [Consumer Rights Protection Act, 2009](https://bdlaws.minlaw.gov.bd/act-print-1014.html).
  Confirm any localization/transfer, consent, retention, notice,
  cyber/consumer and business registration requirements. No claim of compliance.
- **EU/EEA and UK:** confirm territorial scope, lawful basis (including optional
  map features), privacy disclosure duties, rights, processor agreements and
  cross-border safeguards. GDPR Art. 3/5/6/13 and device storage rules are relevant
  review subjects. [GDPR text](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/);
  [ICO storage/cookie guidance](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guide-to-pecr/cookies-and-similar-technologies/).
  No universal cookie-banner requirement assumed; review actual technology.
- **California/US:** CCPA/CPRA applicability depends on the operator's business
  and statutory criteria. Review state privacy laws, precise/approximate location,
  opt-outs and advertising if added. [California AG overview](https://oag.ca.gov/privacy/ccpa).
  No sale/share or threshold certification. No targeting children presently
  declared; review age protection and school use before targeting minors.
- **Commercial service:** review governing law, enforceability, consumer rights,
  cancellation/return/refund deadlines, taxes/pricing, payment and marketing
  opt-in before accepting charges. No checkout exists today. No invented
  limitation of liability or waiver of mandatory rights.
- **Accessibility:** target [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/), review
  applicable local disability law, EU Accessibility Act coverage if commercial
  services are introduced, and US/UK requirements with counsel. A clean automated
  scan is not a certification.
- Provider source material: [OSM tile usage](https://operations.osmfoundation.org/policies/tiles/),
  [OSMF privacy policy](https://osmfoundation.org/wiki/Privacy_Policy),
  [Vercel privacy notice](https://vercel.com/legal/privacy-notice). Verify
  contractual and runtime practices rather than assuming these are processors.

## Verification

- Local Node 13 tests including method and shape validation, legacy GET no-store,
  privacy route safety, road routing and pending control behavior.
- Local Python non-research suite: 16 passed; full research covered by CI.
- Vite local/public builds and byte-identical standalone explorer; no breaking
  changes to existing routes and simulator APIs. Python Ruff and git diff checks.
- Chromium 320/375/768/1024/1440/1920 px on all three main views (18 combinations);
  no horizontal overflow. Browser regression covers manual/opt-in search,
  coordinate selection, bundled road load and optimistic rollback.
- axe-core WCAG 2/2.1 A/AA and 2.2 AA rule-tag scan at 320 px on dashboard,
  map lab, comparison and four policy pages: zero reported violations for the
  tested states. Audit-only page bypasses CSP for tool injection; regular browser
  smoke test uses normal browser CSP. No external requests or app browser
  storage detected before feature activation in isolated browser context.
  Toggle on/off, skip link via keyboard, and map-free route/closure smoke passed.
- Commands: `node --test web/src/*.test.mjs web/lib/*.test.mjs`;
  `npm --prefix web run build`; `npm --prefix web run build:public`;
  `python -m pytest -q`; optional `python tools/check_ui.py` and
  `AXE_PATH=/path/to/axe.min.js python tools/check_compliance.py` with Chromium
  and local running server (see script docstrings).
- Remaining: real-device and desktop axe coverage, loaded/interactive states,
  screen-reader/touch/zoom/contrast-in-all-states manual QA, localization,
  confirmed legal operator/contact, vendor log retention and agreements,
  rights request rehearsal, real provider/network headers and storage audit,
  legal review before broader public operations. No legal certification.

Historical performance audit cache/search recommendations are superseded here
for interactive/private queries. Future tracking, forms, payments, accounts and
external embeds require a new review before activation.
