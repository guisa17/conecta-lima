import { readFileSync } from "node:fs";
import { far, partial, plan } from "../apps/web/journey.ts";
import { approximate } from "../apps/web/places.ts";
import { distance } from "../apps/web/walking.ts";

// Counts are enough to spot a regression.
const read = (name) =>
  JSON.parse(
    readFileSync(
      new URL("../apps/web/public/" + name, import.meta.url),
      "utf8",
    ),
  );
const network = read("network.json");
const { places } = read("places.json");
const quantile = (rows, q) =>
  rows.sort((a, b) => a - b)[Math.floor((rows.length - 1) * q)];
const summary = (rows) =>
  [0.5, 0.9, 1].map((q) => quantile(rows, q)).join(" / ");
const morning = { date: "2026-12-28", time: "08:00" };

const stations = network.stations.flatMap((a) =>
  network.stations.filter((b) => a !== b).map((b) => [a.id, b.id]),
);
// The same pairs on every run.
function pairs(rows, count) {
  let seed = 7;
  const pick = () => {
    seed = (seed * 16807) % 2147483647;
    const [label, , position] = rows[seed % rows.length];
    return { label, position };
  };
  return Array.from({ length: count }, () => [pick(), pick()]);
}
// Any spot in the city, most of them far from the corridor.
const spots = Array.from({ length: 2000 }, (_, i) => [
  "",
  "",
  [-77.15 + ((i * 0.6180339887) % 1) * 0.27, -12.22 + (i / 2000) * 0.36],
]);
const searches = [
  ["Stations · Weekday 08:00", stations, morning],
  ["Stations · Weekday 18:00", stations, { date: "2026-12-28", time: "18:00" }],
  ["Stations · Sunday 12:00", stations, { date: "2026-12-27", time: "12:00" }],
  ["Stations · Any time", stations],
  ["Places · Weekday 08:00", pairs(places, 500), morning],
  [
    "Addresses · Weekday 08:00",
    pairs(
      places.filter(([label]) => / \d+$/.test(label)),
      500,
    ),
    morning,
  ],
  ["Anywhere · Weekday 08:00", pairs(spots, 500), morning],
];
for (const [label, ends, departure] of searches) {
  const counts = { direct: 0, transferOnly: 0, unserved: 0 };
  const between = typeof ends[0][0] === "string";
  const walks = {
    closestLeads: 0,
    straightWalk: 0,
    noUse: 0,
    far: 0,
    outside: 0,
  };
  const all = [],
    shown = [];
  let slowest = 0;
  for (const [start, end] of ends) {
    const began = performance.now();
    const result = plan(network, start, end, departure);
    slowest = Math.max(slowest, performance.now() - began);
    const { starts, ends: exits, options, transfers, best, rest } = result;
    const running = (rows) =>
      rows.some((r) => !departure || r.service.state === "open");
    counts[
      running(options)
        ? "direct"
        : running(transfers)
          ? "transferOnly"
          : "unserved"
    ]++;
    if (!starts.length || !exits.length) walks.outside++;
    else if (!best.length && !rest.length) walks.noUse++;
    else if (far(starts[0]) || far(exits[0])) walks.far++;
    else if (partial(best[0] ?? rest[0])) walks.straightWalk++;
    if (best[0]?.start === starts[0] && best[0]?.end === exits[0])
      walks.closestLeads++;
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
    label,
    counts,
    ...(between ? [] : [walks]),
    "\n  options per search, median / p90 / max:",
    summary(all),
    "→ shown first:",
    summary(shown),
    "· slowest",
    Math.round(slowest) + " ms",
  );
  // Almost every pair near the corridor must get a trip or a walk.
  if (!between && counts.unserved - walks.noUse > ends.length / 10)
    throw Error("Too many trips without an answer");
}

// Hide known addresses and place them again from their neighbours.
const numbered = places.filter(([label]) => /^\p{L}.* \d+$/u.test(label));
const errors = [];
let missing = 0;
const hidden = pairs(numbered, 150).flat();
for (const { label, position } of hidden) {
  const rest = places.filter(
    ([name, detail]) => name !== label && !detail.split(" · ").includes(label),
  );
  const [guess] = approximate(rest, label);
  if (guess) errors.push(Math.round(distance(guess.position, position)));
  else missing++;
}
console.log(
  "Hidden addresses ·",
  hidden.length,
  "· without an estimate:",
  missing,
  "· error in metres, median / p90 / max:",
  summary(errors),
);
if (quantile(errors, 0.5) > 50) throw Error("Address estimates got worse");
