import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { track } from "../apps/web/network.ts";

const root = new URL("../data/metropolitano/", import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, root), "utf8"));
const metres = (a, b) =>
  Math.hypot((a[0] - b[0]) * 108800, (a[1] - b[1]) * 111200);
const pins = new Map(
  read("osm/stations.osm.geojson").features.map((f) => [
    f.properties.stationId,
    f.geometry.coordinates,
  ]),
);
const { patterns, platforms } = read("atu/service-patterns.json");
const station = new Map(platforms.map((p) => [p.id, p.stationId]));
const busway = read("osm/busway.json");
const stopsOf = (p) => p.platformIds.map((id) => station.get(id));

test("a trip uses only its part of the line and falls back to a straight one", () => {
  const stations = new Map(
    ["a", "b", "c"].map((id, i) => [id, { position: [i, 0] }]),
  );
  const path = [
    [
      [0, 0],
      [0.5, 1],
      [1, 0],
    ],
    [
      [1, 0],
      [1.5, 1],
      [2, 0],
    ],
  ];
  const route = { stops: ["a", "b", "c"], path };
  assert.deepEqual(track(route, "a", "c", stations), path);
  assert.deepEqual(track(route, "b", "c", stations), [path[1]]);
  assert.deepEqual(track({ stops: route.stops }, "b", "c", stations), [
    [
      [1, 0],
      [2, 0],
    ],
  ]);
});

test("every pattern has a continuous line that serves its stops without detours", () => {
  assert.deepEqual(
    Object.keys(busway).sort(),
    patterns.map((p) => p.id).sort(),
  );
  for (const pattern of patterns) {
    const stops = stopsOf(pattern),
      lines = busway[pattern.id];
    assert.equal(lines.length, stops.length - 1, pattern.id);
    lines.forEach((line, i) => {
      const [from, to] = [pins.get(stops[i]), pins.get(stops[i + 1])];
      const label = pattern.id + " " + stops[i];
      if (i) assert.deepEqual(line[0], lines[i - 1].at(-1), label);
      assert.ok(metres(line[0], from) <= 110, label);
      assert.ok(metres(line.at(-1), to) <= 110, label);
      const length = line
        .slice(1)
        .reduce((sum, p, j) => sum + metres(p, line[j]), 0);
      assert.ok(length < metres(from, to) * 1.6, label);
    });
  }
});

test("express services take the branch that OpenStreetMap maps for them", () => {
  // Straight stretches have few points, so sample them every 1%.
  const passes = (id, name) =>
    busway[id].some((line) =>
      line
        .slice(1)
        .some((b, i) =>
          Array.from({ length: 101 }, (_, t) =>
            line[i].map((v, axis) => v + ((b[axis] - v) * t) / 100),
          ).some((p) => metres(p, pins.get(name)) < 60),
        ),
    );
  for (const [id, quilca] of [
    ["expreso-2-southbound-naranjal", true],
    ["expreso-8-northbound-plaza-de-flores", true],
    ["lechucero-southbound-naranjal", false],
    ["expreso-10-southbound-naranjal", false],
  ]) {
    assert.equal(passes(id, "quilca"), quilca, id);
    assert.equal(passes(id, "colmena"), !quilca, id);
  }
});
