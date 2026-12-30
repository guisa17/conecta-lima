import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateDataset } from "../scripts/service-patterns.mjs";
import { compareCards } from "../scripts/check-atu-cards.mjs";

const root = new URL("../data/metropolitano/", import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, root), "utf8"));
const data = read("atu/service-patterns.json");
const cards = read("atu/cards.json");

test("published schedules stay observed, unverified and limited to the day they were read", () => {
  validateDataset(data);
  assert.equal(data.kind, "observed");
  for (const source of data.sources) {
    assert.equal(source.evidence, "unverified");
    assert.equal(new URL(source.locator).host, "portal.atu.gob.pe");
    assert.ok(source.recordedOn <= data.validity.through);
    assert.ok(source.recordedOn >= data.validity.from);
  }
  assert.ok(data.platforms.every((p) => p.identity === "unresolved"));
});

test("a card that states only the opposite direction does not supply hours", () => {
  const calendar = data.calendars.find(
    (c) => c.id === "expreso-9-southbound-uni",
  );
  assert.ok(Object.values(calendar.week).every((d) => d.status === "unknown"));
});

test("every source has a recorded fingerprint", () => {
  assert.deepEqual(
    cards.map((c) => c.id),
    data.sources.map((s) => s.id),
  );
  for (const card of cards) {
    assert.match(card.text, /^[0-9a-f]{64}$/);
    assert.match(card.image, /^[0-9a-f]{64}$/);
  }
});

test("a changed or missing card blocks a new consultation date", () => {
  const same = compareCards(cards, structuredClone(cards));
  assert.deepEqual(same, []);
  const changed = structuredClone(cards);
  changed[0].text = "0".repeat(64);
  changed.pop();
  assert.deepEqual(compareCards(cards, changed), [
    cards[0].id,
    cards.at(-1).id,
  ]);
});

test("OpenStreetMap data covers every station inside Lima and carries its license", () => {
  const pins = read("osm/stations.osm.geojson");
  assert.match(pins.attribution, /OpenStreetMap/);
  assert.match(readFileSync(new URL("osm/LICENSE.md", root), "utf8"), /ODbL/);
  const access = read("osm/access.json"),
    walking = read("osm/walking.json");
  const { districts, places } = read("osm/places.json");
  assert.equal(districts.length, 50);
  assert.ok(places.length > 80000);
  const used = new Set();
  for (const [label, detail, district, lon, lat] of places) {
    assert.ok(label && typeof detail === "string");
    assert.ok(!/\n|\d{7}/.test(label + detail), label);
    used.add(district);
    assert.ok(
      lon > -77.21 && lon < -76.61 && lat > -12.53 && lat < -11.69,
      label,
    );
  }
  assert.equal(used.size, districts.length);
  const located = new Map(
    pins.features.map((f) => [f.properties.stationId, f.geometry.coordinates]),
  );
  for (const { id } of data.stations) {
    const [lon, lat] = located.get(id);
    assert.ok(lon > -77.2 && lon < -76.8 && lat > -12.3 && lat < -11.8, id);
    assert.ok(access[id].length, id);
    assert.equal(walking.access[id].length, access[id].length, id);
  }
});
