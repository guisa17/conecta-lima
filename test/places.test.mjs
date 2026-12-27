import assert from "node:assert/strict";
import { test } from "node:test";
import { find, fold, nearby } from "../apps/web/places.ts";
import { plan, samePoint } from "../apps/web/journey.ts";

const places = [
  ["Avenida José Larco", "", [-77, -12]],
  ["Bodega", "Jirón Ñandú 123 · Lima", [-77, -12.001]],
  ["José Bodega", "", [-77, -12.002]],
];
const labels = (query) => find(places, query).map(([label]) => label);

test("search ignores accents, case, order and common abbreviations", () => {
  assert.equal(fold("  Jr. ÑANDÚ, 123 "), "jiron nandu 123");
  assert.deepEqual(labels("larco jose"), ["Avenida José Larco"]);
  assert.deepEqual(labels("av larco"), ["Avenida José Larco"]);
  assert.deepEqual(labels("JR NANDU 123"), ["Bodega"]);
  assert.deepEqual(labels("bodega"), ["Bodega", "José Bodega"]);
  assert.deepEqual(labels("arco"), []);
  assert.deepEqual(labels(" . "), []);
});

const tree = [
  [-77, -12, -1],
  [-77, -12.001, 0],
];
const station = (id, y) => ({
  id,
  name: id,
  position: [-77, y],
  access: [],
  walking: { tree, edges: [[0, 1]] },
  egress: { tree, edges: [[0, 1]] },
});
const stations = [station("a", -12), station("b", -12.1), station("c", -12.05)];

test("nearby stations use the straight distance and come in order", () => {
  assert.deepEqual(
    nearby(stations, [-77, -12.04], 2).map((s) => [s.station.id, s.metres]),
    [
      ["c", 1112],
      ["a", 4448],
    ],
  );
});

test("a named spot snaps farther than a tap and reports the adjustment", () => {
  const data = { stations: [stations[0]], routes: [] };
  const off = [-77 + 30 / 108800, -12.0005];
  const spot = { position: off, label: "Bodega", tolerance: 40 };
  assert.equal(plan(data, off, "b").starts.length, 0);
  const [start] = plan(data, spot, "b").starts;
  assert.equal(Math.round(start.walk.adjustment), 30);
  assert.equal(plan(data, { ...spot, tolerance: 20 }, "b").starts.length, 0);
  assert.equal(samePoint(spot, off), true);
  assert.equal(samePoint(spot, "a"), false);
});
