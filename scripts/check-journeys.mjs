import { readFileSync } from "node:fs";
import { plan } from "../apps/web/journey.ts";

// Aggregate only. Never log the pilot coordinates or the trip list.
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
for (const walking of [false, true]) {
  const counts = { direct: 0, transferOnly: 0, unserved: 0, missingGraph: 0 };
  for (const a of network.stations)
    for (const b of network.stations) {
      if (a === b) continue;
      const start = walking ? sample(a.walking) : a.id;
      const end = walking ? sample(b.egress) : b.id;
      if (!start || !end) {
        counts.missingGraph++;
        continue;
      }
      const { options, transfers } = plan(network, start, end);
      counts[
        options.length
          ? "direct"
          : transfers.length
            ? "transferOnly"
            : "unserved"
      ]++;
      for (const item of [...options, ...transfers]) {
        if (
          !Number.isFinite(item.time.high) ||
          item.time.high < item.time.low ||
          item.stops[0] !== item.start.station.id ||
          item.stops.at(-1) !== item.end.station.id ||
          (item.transfer && !item.transfer.days.length)
        )
          throw Error("Invalid journey");
      }
    }
  console.log(walking ? "Sampled paths" : "Stations", counts);
}
