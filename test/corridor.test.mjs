import { test } from "node:test";
import assert from "node:assert/strict";
import { audit } from "../scripts/audit-corridor.mjs";
import network from "../data/fixtures/service-patterns.synthetic.json" with { type: "json" };

function fixture() {
  const south = "demo-south",
    north = "demo-north";
  const point = (stationId, coordinates, kind = "station-map-pin") => ({
    properties: { stationId, kind },
    geometry: { type: "Point", coordinates },
  });
  return {
    south,
    north,
    network: structuredClone(network),
    services: ["demo-express"],
    trunk: {
      crs: { properties: { name: "urn:ogc:def:crs:OGC:1.3:CRS84" } },
      features: [
        {
          properties: { fid: 45 },
          geometry: {
            type: "MultiLineString",
            coordinates: [
              [
                [0, 0, 0],
                [0, 0.01],
                [0, 0.01],
                [0.01, 0.01],
              ],
            ],
          },
        },
      ],
    },
    pins: {
      features: [
        point(south, [0, 0.002]),
        point("demo-mid", [0.0001, 0.008]),
        point("demo-one-way", [0.003, 0.01]),
        point(north, [0.008, 0.01]),
      ],
    },
    access: {
      features: [
        point(south, [0, 0.002], "internal-turnstile"),
        point(north, [0.008, 0.01], "public-entrance"),
        point(north, [0.008, 0.01], "gate"),
      ],
    },
  };
}

test("projects onto segments, clips at pins and respects asymmetric stops in either line orientation", () => {
  const input = fixture();
  for (let i = 0; i < 2; i++) {
    const { stations, sequences } = audit(input);
    assert.deepEqual(
      sequences.map((p) => p.stops.length),
      [3, 4],
    );
    assert.equal(Math.round(stations[1].offset), 11);
    assert.equal(Math.round(stations[1].metres), 667);
    assert.equal(Math.round(stations.at(-1).metres), 1779);
    input.trunk.features[0].geometry.coordinates[0].reverse();
  }
});

test("coincident controls and pins never count as public entrances", () => {
  const { stations } = audit(fixture());
  assert.deepEqual(
    stations.map((s) => [s.controls, s.entranceCandidates, s.unknown]),
    [
      [1, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 1, 1],
    ],
  );
});

test("requires a separate return and checks its own order", () => {
  const input = fixture();
  const ids = input.network.patterns[1].platformIds;
  [ids[1], ids[2]] = [ids[2], ids[1]];
  assert.throws(() => audit(input), /Non-monotone demo-express southbound/);
  input.network.patterns.splice(1, 1);
  assert.throws(() => audit(input), /through pattern.*southbound/);
});

test("rejects distant or missing pins and unsuitable geometry", () => {
  const input = fixture();
  input.pins.features[3].geometry.coordinates = [0.008, 0.02];
  assert.throws(() => audit(input), /Off corridor/);
  input.pins.features.pop();
  assert.throws(() => audit(input), /one pin/);
  const other = fixture();
  other.trunk.features[0].geometry.coordinates.push([]);
  assert.throws(() => audit(other), /continuous line/);
  other.trunk.crs.properties.name = "EPSG:32718";
  assert.throws(() => audit(other), /CRS84/);
});
test("rejects malformed access candidates and duplicate anchors", () => {
  const input = fixture();
  input.access.features[1].geometry.coordinates = [0, 91];
  assert.throws(() => audit(input), /Invalid lon/);
  const duplicate = fixture();
  duplicate.pins.features.push(duplicate.pins.features[0]);
  assert.throws(() => audit(duplicate), /one pin/);
});
