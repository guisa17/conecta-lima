import { readFileSync } from "node:fs";
import { plan } from "../apps/web/journey.ts";

// Counts are enough to spot a regression.
const network = JSON.parse(
  readFileSync(
    new URL("../apps/web/public/network.json", import.meta.url),
    "utf8",
  ),
);
function sample(graph) {
  if (!graph?.edges.length) return null;
  const [a, b] = graph.edges[0];
  return graph.tree[a].slice(0, 2).map((v, i) => (v + graph.tree[b][i]) / 2);
}
const quantile = (rows, q) =>
  rows.sort((a, b) => a - b)[Math.floor((rows.length - 1) * q)];
const summary = (rows) =>
  [0.5, 0.9, 1].map((q) => quantile(rows, q)).join(" / ");
const searches = [
  ["Weekday 08:00", { date: "2026-12-28", time: "08:00" }],
  ["Weekday 18:00", { date: "2026-12-28", time: "18:00" }],
  ["Sunday 12:00", { date: "2026-12-27", time: "12:00" }],
  ["Any time"],
];
for (const walking of [false, true]) {
  for (const [label, departure] of walking ? searches.slice(0, 1) : searches) {
    const counts = { direct: 0, transferOnly: 0, unserved: 0, missingGraph: 0 };
    const all = [],
      shown = [];
    let slowest = 0;
    for (const a of network.stations)
      for (const b of network.stations) {
        if (a === b) continue;
        const start = walking ? sample(a.walking) : a.id;
        const end = walking ? sample(b.egress) : b.id;
        if (!start || !end) {
          counts.missingGraph++;
          continue;
        }
        const began = performance.now();
        const result = plan(network, start, end, departure);
        slowest = Math.max(slowest, performance.now() - began);
        const { options, transfers, best, rest } = result;
        const running = (rows) =>
          rows.some((r) => !departure || r.service.state === "open");
        counts[
          running(options)
            ? "direct"
            : running(transfers)
              ? "transferOnly"
              : "unserved"
        ]++;
        all.push(best.length + rest.length);
        shown.push(best.length);
        if (best.length + rest.length !== options.length + transfers.length)
          throw Error("Lost journey");
        for (const item of [...options, ...transfers]) {
          if (
            !Number.isFinite(item.time.high) ||
            item.time.high < item.time.low ||
            item.stops[0] !== item.start.station.id ||
            item.stops.at(-1) !== item.end.station.id ||
            (!departure && item.transfer && !item.transfer.days.length)
          )
            throw Error("Invalid journey");
        }
      }
    console.log(
      walking ? "Sampled paths" : "Stations",
      "·",
      label,
      counts,
      "\n  options per search, median / p90 / max:",
      summary(all),
      "→ shown first:",
      summary(shown),
      "· slowest",
      Math.round(slowest) + " ms",
    );
  }
}
