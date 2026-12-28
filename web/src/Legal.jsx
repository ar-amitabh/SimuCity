import React from "react";
import { policies, policyHref, site } from "./legalConfig.mjs";
import "./legal.css";

function Contact() {
  return <div className="legalContact">
    <p>Project: SimuCity, an open-source research preview hosted under the <a href={site.repository}>ohi07 GitHub repository</a>.</p>
    {site.operator ? <p>Operator: {site.operator}</p> : <p>Operator legal identity: not yet confirmed for this preview.</p>}
    {site.address && <p>Operator address: {site.address}</p>}
    {site.contact ? <p>Private policy contact: <a href={"mailto:" + site.contact}>{site.contact}</a></p> : <p>A dedicated private privacy/support contact has not yet been published.</p>}
    <p>General project questions: <a href={site.repository + "/issues"}>GitHub issues</a> (public). Do not post personal information, private locations, or rights requests there. For vulnerabilities follow the <a href={site.repository + "/blob/main/SECURITY.md"}>security reporting instructions</a>.</p>
  </div>;
}

export function SkipLink() {
  return <a className="skipLink" href="#main-content" onClick={event => {
    const main = document.getElementById("main-content");
    if (main) { event.preventDefault(); main.focus(); main.scrollIntoView({block:"start"}); }
  }}>Skip to main content</a>;
}
export function LegalFooter({ base = "" }) {
  return <footer className="legalFooter">
    <span>SimuCity · Open-source research preview</span>
    <nav aria-label="Policies and project support">
      {Object.entries(policies).map(([key, title]) => <a key={key} href={policyHref(key, base)}>{title}</a>)}
      <a href={site.repository + "/issues"}>Project support (public)</a>
    </nav>
    {site.operator && <span>Operator: {site.operator}</span>}
    {site.address && <span>{site.address}</span>}
    {site.contact && <a href={"mailto:" + site.contact}>Privacy contact</a>}
  </footer>;
}
function Privacy() {
  return <>
    <h2>What this application handles</h2>
    <p>SimuCity provides a browser-based street study tool, recorded synthetic SUMO comparisons and a separate local simulator. There are no application accounts, payment fields, newsletter subscriptions, advertising profiles or user database in this version.</p>
    <p>Hosting requests may expose your IP address, browser information, request path, timing and diagnostics to the hosting provider. The application does not add its own analytics or log submitted locations. A map request identifies an area or place, which may be personal if it corresponds to your home or another private location. Do not enter confidential addresses or personal identifiers.</p>
    <h2>Purpose and choices</h2>
    <ul>
      <li>Manual place search sends a place name and optional country to Photon to find coordinates. Optional live suggestions also send partial typed terms after a pause, only when enabled.</li>
      <li>Loading roads for an area sends its center and diameter to Overpass, except for the bundled Farmgate example. Optional live map tiles send tile coordinates and browser request information to OpenStreetMap.</li>
      <li>Device location is requested only when you press the location button and grant browser permission. The app rounds the resulting center to three decimal places. Loading roads, enabling tiles or sharing a link can disclose the approximate area. You can instead enter a public landmark or coordinates.</li>
      <li>Validation CSV files are read locally in browser memory, not uploaded or stored by the app. Downloaded reports may contain supplied measurements.</li>
      <li>Scenario selection and results remain in page memory; copying a link or downloading a report intentionally exports coordinates/settings to your clipboard or device. A recipient can read these. The app does not upload your export.</li>
    </ul>
    <h2>External services and recipients</h2>
    <ul>
      <li><a href="https://vercel.com/legal/privacy-notice">Vercel</a> hosts the public application and proxy. Hosting and security logs may exist outside application code.</li>
      <li><a href="https://osmfoundation.org/wiki/Privacy_Policy">OpenStreetMap Foundation</a> serves optional map tiles.</li>
      <li><a href="https://photon.komoot.io/">Photon</a> (place lookup) and <a href="https://overpass-api.de/">Overpass</a> (road data) receive lookup parameters. The hosted proxy sends the lookup without forwarding your browser cookies; direct fallback sends the request from your browser and may reveal your IP and referrer to the provider.</li>
      <li>Optional Redis infrastructure can cache explicit public road-geometry queries if configured; the interactive lookup path does not write to Redis. <a href="https://upstash.com/privacy">Upstash privacy information</a>.</li>
      <li><a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub</a> hosts source code and public support discussions; opening links or posting there is a separate interaction.</li>
    </ul>
    <h2>Retention and minimization</h2>
    <p>Interactive lookups use POST to the hosted proxy and no-store responses; the application does not keep them in its persistent cache. Explicit public road requests (legacy GET with public=1) may remain in a browser cache for ten minutes, CDN cache for seven days plus a one-hour stale window, and optional Redis for one day. All other GET requests, including place searches, are no longer cached by the application; previous caches expire separately. The third-party services and hosting platform may keep logs under their own policies. Their exact retention, locations and data-processing roles have not yet been confirmed by the operator.</p>
    <p>Page state and optional feature choices reset when the page reloads. Browser history, HTTP cache, permission settings and downloaded files are managed by your browser/device. The local SUMO server holds one in-memory simulation and must remain on loopback.</p>
    <h2>Your choices and rights</h2>
    <p>Disable live tiles or suggestions using the lab controls, withdraw location permission in browser settings, and avoid sharing private coordinates. Depending on applicable law, data subjects may have rights to access, correct or erase data, restrict or object to processing, receive a portable copy, withdraw consent or complain to a regulator. These depend on jurisdiction and the data actually held; no verification or response deadline is represented here.</p>
    <h2>Contact and review status</h2>
    <Contact/>
    <p>Before a broader launch, the operator must confirm its identity and private rights-request channel, legal bases where applicable, processor agreements, retention, transfers and any regulator information required in the relevant jurisdictions.</p>
  </>;
}
function Terms() {
  return <>
    <h2>Use and limitations</h2>
    <p>SimuCity is a free, open-source research preview for educational street-network experiments and synthetic traffic comparisons. Do not use outputs to navigate, operate traffic infrastructure, direct emergency vehicles or make safety-critical decisions. The models have not been validated against observed traffic for every location; data may be incomplete, outdated or inaccurate.</p>
    <h2>Acceptable use</h2>
    <p>Use the service lawfully. Do not submit confidential locations, personal identifiers or unlawful content; abuse, scrape or overload map providers; bypass restrictions; attempt to access other people's information; or interfere with the service. Respect third-party data licenses and reporting rules. The public site does not provide accounts. Keep the local writable simulator on loopback.</p>
    <h2>Software and data</h2>
    <p>Project software is released under the <a href={site.repository + "/blob/main/LICENSE"}>MIT license</a>. Geographic data and attribution are described in the <a href={site.repository + "/blob/main/DATA_LICENSE.md"}>data and asset license notice</a>. These licenses are not replaced by this page. External services have their own terms and availability limits.</p>
    <h2>Availability, warranties and liability</h2>
    <p>The preview may change, be unavailable or return incomplete data. The source license contains its own warranty and liability provisions. No additional warranty, specific liability cap, waiver of mandatory rights, governing law, exclusive court or dispute agreement is asserted here. These terms require qualified legal review before they can be relied on as binding service terms.</p>
    <h2>Accounts, payments and governing terms</h2>
    <p>No accounts, subscriptions, checkout or paid service are offered through this application. The legal operator, applicable governing law, dispute-resolution process and any regional consumer requirements remain to be confirmed before commercial launch.</p>
    <Contact/>
  </>;
}
function Cookies() {
  return <>
    <h2>Current application storage inventory</h2>
    <p>In the reviewed version, SimuCity does not write cookies, localStorage, sessionStorage or IndexedDB keys, and does not register a service worker. No analytics, ad pixels, behavioral tracking or marketing SDK is included in the application bundle.</p>
    <ul>
      <li>React page memory: selected place, area, simulation state and optional feature choices; reset on reload.</li>
      <li>URL fragments: area center/diameter/country or replay settings when opened or shared; may persist in browser history.</li>
      <li>Browser HTTP cache: static assets and provider tile cache headers; explicit public road responses and older legacy responses may be cached.</li>
      <li>Browser location permission: managed by the browser, not a SimuCity storage key. Clipboard and downloads occur only on request.</li>
    </ul>
    <h2>Optional external features</h2>
    <p>Live tiles and live search suggestions start disabled. Enable them separately in the lab and disable them there at any time. Manual search and road loading are user-initiated requests. Neither optional switch is a marketing consent or proof of a legal basis for every third-party processing activity.</p>
    <p>The application has no non-essential tracking consent banner because no such application tracking is included. Hosting and third-party behavior may vary; verify deployed Set-Cookie headers, storage, provider policies and local consent requirements before launch. If non-essential analytics, advertising or similar storage is added, obtain any required permission before loading it and provide a withdrawal mechanism.</p>
    <p>For data details see the <a href={policyHref("privacy")}>Privacy Policy</a>.</p>
  </>;
}
function Refunds() {
  return <>
    <h2>No purchases in this preview</h2>
    <p>The current SimuCity application does not charge for use, sell products, accept payments, offer paid subscriptions or provide a checkout. There are no in-app orders, subscription charges or physical returns to cancel or refund.</p>
    <p>If payments are introduced, the operator must publish reviewed pricing, cancellation, refund and any mandatory consumer-rights information before accepting purchases. Nothing here removes any rights that may apply under law or sets future commercial refund terms.</p>
    <Contact/>
  </>;
}
export default function LegalPage({ name }) {
  return <>
    <SkipLink/>
    <header><div className="wrap row"><div className="brand">SimuCity</div><a className="legalHome" href="?">Back to simulator</a></div></header>
    <main id="main-content" tabIndex={-1} className="wrap legalPage">
      <p className="legalNotice">Research preview · interim disclosure and draft terms · reviewed against code on 28 December 2026. Legal review pending; not a certification of compliance.</p>
      <h1>{policies[name]}</h1>
      {name === "privacy" ? <Privacy/> : name === "terms" ? <Terms/> : name === "cookies" ? <Cookies/> : <Refunds/>}
      <LegalFooter/>
    </main>
  </>;
}
