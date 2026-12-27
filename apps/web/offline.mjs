import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
// Paths are relative to the worker, so any folder can serve the build.
// Only the local app and the generated public datasets belong in the cache.
const urls = [
  "index.html",
  "network.json",
  "streets.json",
  "places.json",
  "conecta.svg",
  "manifest.webmanifest",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
  ...readdirSync("dist/assets")
    .sort()
    .map((name) => "assets/" + name),
];
const hash = createHash("sha256");
for (const url of urls) hash.update(url).update(readFileSync("dist/" + url));
const worker = readFileSync("worker.js", "utf8");
hash.update(worker);
writeFileSync(
  "dist/sw.js",
  'const version="conecta-lima-' +
    hash.digest("hex").slice(0, 16) +
    '";const urls=' +
    JSON.stringify(urls) +
    ";\n" +
    worker,
);
