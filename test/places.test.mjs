import assert from "node:assert/strict";
import { test } from "node:test";
import {
  address,
  approximate,
  find,
  fold,
  nearby,
} from "../apps/web/places.ts";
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

const stations = [
  { id: "a", position: [-77, -12] },
  { id: "b", position: [-77, -12.1] },
  { id: "c", position: [-77, -12.05] },
];

test("nearby stations use the straight distance and come in order", () => {
  assert.deepEqual(
    nearby(stations, [-77, -12.04], 2).map((s) => [s.station.id, s.metres]),
    [
      ["c", 1112],
      ["a", 4448],
    ],
  );
});

test("an address query separates the street, the number and the block", () => {
  assert.deepEqual(address("Av. Arequipa Nro. 2450, Lince"), {
    street: "av arequipa",
    number: 2450,
    block: undefined,
  });
  assert.deepEqual(address("arequipa cuadra 24"), {
    street: "arequipa",
    number: 2450,
    block: 24,
  });
  for (const text of ["Av. 28 de Julio", "Calle Schell", "2450", ""])
    assert.equal(address(text), undefined, text);
});

test("a missing number sits between its known neighbours", () => {
  const known = [
    ["Avenida Uno 100", "", [-77, -12]],
    ["Bodega", "Avenida Uno 200 · Lince", [-77, -12.0009]],
    // The same name in another district.
    ["Avenida Uno 110", "", [-77.05, -12]],
    ["Colegio No. 150", "", [-77.09, -12]],
  ];
  const [first, second, ...none] = approximate(known, "av uno 150 lince");
  assert.equal(first.label, "Avenida Uno 150");
  assert.equal(first.estimated, "entre los números 100 y 200");
  assert.ok(Math.abs(first.position[1] + 12.00045) < 1e-9);
  assert.equal(second.estimated, "cerca del número 110");
  assert.deepEqual(none, []);
  assert.deepEqual(approximate(known, "av uno 900"), []);
  assert.deepEqual(approximate(known, "colegio 150"), []);
});

test("a named spot reports how far it is from the walking network", () => {
  const data = {
    stations: [stations[0]],
    routes: [],
    walking: {
      nodes: [
        [-77, -12],
        [-77, -12.001],
      ],
      edges: [[0, 1, 3]],
      access: { a: [0] },
    },
  };
  const off = [-77 + 30 / 108800, -12.0005];
  const spot = { position: off, label: "Bodega" };
  const [start] = plan(data, spot, "b").starts;
  assert.equal(Math.round(start.walk.adjustment), 30);
  assert.equal(samePoint(spot, off), true);
  assert.equal(samePoint(spot, "a"), false);
});
