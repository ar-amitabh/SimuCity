import { build } from "vite";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createHash } from "node:crypto";

// A single file also works offline and never needs the write-enabled local API.
const result = await build({
  configFile: false,
  publicDir: false,
  build: {
    write: false,
    lib: {
      entry: resolve("src/Explorer.jsx"),
      formats: ["iife"],
      name: "SimuCity",
    },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
});
const parts = [result].flat().flatMap((bundle) => bundle.output);
const js = parts.find((p) => p.type === "chunk").code;
const css = parts.find((p) => p.fileName.endsWith(".css")).source;
const licenses = await Promise.all(
  ["react", "react-dom", "scheduler", "lucide-react","leaflet"].map(async (name) => {
    const text = await readFile("node_modules/" + name + "/LICENSE", "utf8");
    return name + "\n" + text;
  }),
);
licenses.unshift(await readFile("../LICENSE", "utf8"), await readFile("../DATA_LICENSE.md","utf8"));
// Hash the exact standalone script (including escaped closing tags).
const script = js.replace(/<\/script/gi, "<\\/script");
const hash = createHash("sha256").update(script).digest("base64");
const csp = [
  "default-src 'none'", "script-src 'sha256-" + hash + "'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://tile.openstreetmap.org",
  "connect-src 'self' https://photon.komoot.io https://overpass-api.de",
  "base-uri 'none'", "object-src 'none'", "form-action 'self'"
].join("; ");
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="description" content="Explore a neighborhood, test detours and compare road closures, traffic demand and traffic signals across 60 traffic simulations in Dhanmondi, Dhaka.">
<title>SimuCity · Street closure lab</title><style>${css}</style></head>
<body><div id="root"></div><script>${script}</script>
<!-- ${licenses.join("\n").replaceAll("--", "- -")} --></body></html>`;
const local = process.argv.includes("--local");
const folder = local ? "dist" : "dist-public";
await mkdir(folder, { recursive: true });
await writeFile(folder + (local ? "/compare.html" : "/index.html"), html);
