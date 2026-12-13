import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { validateDataset } from "./service-patterns.mjs";

function validatePosition([x, y]) {
  assert(
    Number.isFinite(x) &&
      Math.abs(x) <= 180 &&
      Number.isFinite(y) &&
      Math.abs(y) <= 90,
    "Invalid lon/lat",
  );
}

function point({ geometry }) {
  validatePosition(geometry.coordinates);
  assert.equal(geometry.type, "Point");
  return geometry.coordinates;
}

// Local equirectangular coordinates. Measure along segments, including bends
// between stops that a particular service skips.
function projector(line, [lon, lat]) {
  const unit = (Math.PI * 6371000) / 180;
  function xy([x, y]) {
    validatePosition([x, y]);
    return [
      (x - lon) * unit * Math.cos((lat * Math.PI) / 180),
      (y - lat) * unit,
    ];
  }
  const vertices = line.map(xy);
  return (position) => {
    const [x, y] = xy(position);
    let length = 0,
      best;
    for (let i = 1; i < vertices.length; i++) {
      const [a, b] = vertices[i - 1];
      const dx = vertices[i][0] - a,
        dy = vertices[i][1] - b;
      const size = Math.hypot(dx, dy);
      if (!size) continue;
      const t = Math.min(
        1,
        Math.max(0, ((x - a) * dx + (y - b) * dy) / (size * size)),
      );
      const offset = Math.hypot(x - a - t * dx, y - b - t * dy);
      if (!best || offset < best.offset)
        best = { offset, along: length + t * size };
      length += size;
    }
    assert(best, "Degenerate trunk");
    return best;
  };
}

export function audit({
  network,
  trunk,
  pins,
  access,
  south,
  north,
  services,
}) {
  validateDataset(network);
  assert.equal(trunk.crs.properties.name, "urn:ogc:def:crs:OGC:1.3:CRS84");
  const matches = trunk.features.filter((f) => f.properties.fid === 45);
  assert.equal(matches.length, 1);
  const { geometry } = matches[0];
  assert.equal(geometry.type, "MultiLineString");
  assert.equal(geometry.coordinates.length, 1, "Expected one continuous line");
  const platforms = new Map(network.platforms.map((p) => [p.id, p.stationId]));
  const sequences = [];
  for (const service of services) {
    for (const direction of ["northbound", "southbound"]) {
      const up = direction === "northbound";
      const candidates = network.patterns
        .filter((p) => p.serviceId === service && p.direction === direction)
        .map((p) => p.platformIds.map((id) => platforms.get(id)))
        .filter((ids) => ids.includes(south) && ids.includes(north));
      assert.equal(
        candidates.length,
        1,
        `Expected one through pattern for ${service} ${direction}`,
      );
      const ids = candidates[0];
      const from = ids.indexOf(up ? south : north),
        to = ids.indexOf(up ? north : south);
      assert(from < to, "Reversed endpoints");
      sequences.push({ service, direction, stops: ids.slice(from, to + 1) });
    }
  }
  const stations = new Map();
  function pin(id) {
    const rows = pins.features.filter((f) => f.properties.stationId === id);
    assert.equal(rows.length, 1, "Expected one pin for " + id);
    assert.equal(rows[0].properties.kind, "station-map-pin");
    return point(rows[0]);
  }
  const project = projector(geometry.coordinates[0], pin(south));
  const start = project(pin(south)).along;
  const sign = Math.sign(project(pin(north)).along - start);
  for (const id of new Set(sequences.flatMap((p) => p.stops))) {
    const { along, offset } = project(pin(id));
    assert(offset <= 25, "Off corridor: " + id);
    const counts = { controls: 0, entranceCandidates: 0, unknown: 0 };
    for (const f of access.features.filter(
      (f) => f.properties.stationId === id,
    )) {
      const { kind } = f.properties;
      const bucket =
        kind === "internal-turnstile"
          ? "controls"
          : kind === "public-entrance"
            ? "entranceCandidates"
            : "unknown";
      point(f);
      counts[bucket]++;
    }
    stations.set(id, { id, metres: (along - start) * sign, offset, ...counts });
  }
  for (const { service, direction, stops } of sequences) {
    for (let i = 1; i < stops.length; i++) {
      const delta =
        stations.get(stops[i]).metres - stations.get(stops[i - 1]).metres;
      assert(
        direction === "northbound" ? delta > 0 : delta < 0,
        `Non-monotone ${service} ${direction} at ${stops[i]}`,
      );
    }
  }
  return {
    stations: [...stations.values()].sort((a, b) => a.metres - b.metres),
    sequences,
  };
}

if (import.meta.main) {
  const read = (name) =>
    JSON.parse(readFileSync(join("data/raw/mobile", name), "utf8"));
  const { stations, sequences } = audit({
    network: read("service-patterns.observed-draft.json"),
    trunk: read("sit_actual.geojson"),
    pins: read("stations.osm.geojson"),
    access: read("entrances.osm.geojson"),
    south: "matellini",
    north: "balta",
    services: ["regular-c", "expreso-1", "lechucero"],
  });
  console.table(
    stations.map((s) => ({
      ...s,
      metres: Math.round(s.metres),
      offset: Math.round(s.offset),
    })),
  );
  for (const p of sequences)
    console.log(p.service, p.direction, p.stops.join(" -> "));
}
