import assert from "node:assert/strict";
import { test } from "node:test";
import {
  address,
  approximate,
  find,
  fold,
  fromRows,
  nearby,
  search,
} from "../apps/web/places.ts";
import { plan, samePoint } from "../apps/web/journey.ts";

const list = (...rows) =>
  fromRows(
    rows.map(([label, detail, position, district = "Lince", weight]) => ({
      label,
      detail,
      position,
      district,
      weight,
    })),
  );
const places = list(
  ["Avenida José Larco", "", [-77, -12], "Miraflores"],
  ["Bodega", "Jirón Ñandú 123", [-77, -12.001]],
  ["José Bodega", "", [-77, -12.002]],
);
const labels = (query, from = places) =>
  find(from, query).map(({ label }) => label);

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

test("the district narrows a search and known places lead", () => {
  assert.deepEqual(labels("larco miraflores"), ["Avenida José Larco"]);
  assert.deepEqual(labels("larco lince"), []);
  const city = list(
    ["Aeropuerto Viejo", "", [-77, -12], "Surco", 1],
    ["Aeropuerto Internacional", "", [-77.1, -12], "Callao", 2],
    ["Café", "Avenida Aeropuerto", [-77.1, -12], "Callao", 2],
    ["Comas Plaza", "", [-77.05, -11.9], "Comas", 2],
    ["Comas", "", [-77.05, -11.9], "Comas"],
    ["Museo Universitaria", "", [-77.08, -12], "Lince"],
    ["Avenida Universitaria", "", [-77.08, -12], "Comas"],
  );
  assert.deepEqual(labels("aeropuerto", city), [
    "Aeropuerto Internacional",
    "Aeropuerto Viejo",
    "Café",
  ]);
  assert.equal(labels("comas", city)[0], "Comas");
  assert.equal(labels("av universitaria", city)[0], "Avenida Universitaria");
});

test("an address needs its street and its number together", () => {
  const city = list(
    ["Tienda", "Javier Prado Este 4200", [-77, -12], "Surco"],
    ["Playa", "Jirón Puno 455", [-77, -12], "Lima"],
    ["Calle Lima 455", "", [-77, -12]],
    ["Avenida Uno 1234", "", [-77, -12]],
  );
  assert.deepEqual(labels("av javier prado este 4200", city), ["Tienda"]);
  // Another type of street, or a longer number, is another address.
  assert.deepEqual(labels("jr lima 455", city), []);
  assert.deepEqual(labels("av uno 123", city), []);
  assert.deepEqual(labels("puno 455 surco", city), []);
  const { results, guesses, streets } = search(city, "av uno 9000 surco");
  assert.deepEqual([results, guesses], [[], []]);
  assert.deepEqual(
    streets.map(({ label }) => label),
    ["Avenida Uno 1234"],
  );
});

test("an address query separates the street, the number and the block", () => {
  assert.deepEqual(address("Av. Arequipa Nro. 2450, Lince"), {
    street: "av arequipa",
    number: 2450,
    block: undefined,
    near: "lince",
  });
  assert.deepEqual(address("arequipa cuadra 24"), {
    street: "arequipa",
    number: 2450,
    block: 24,
    near: "",
  });
  for (const text of ["Av. 28 de Julio", "Calle Schell", "2450", ""])
    assert.equal(address(text), undefined, text);
});

test("a missing number sits between its neighbours of the same district", () => {
  const known = list(
    ["Avenida Uno 100", "", [-77, -12]],
    ["Bodega", "Avenida Uno 200", [-77, -12.0009]],
    ["Avenida Uno 110", "", [-77.05, -12], "Comas"],
    ["Avenida Uno 190", "", [-77.0008, -12.0009], "Ate"],
    ["Colegio No. 150", "", [-77.09, -12]],
  );
  const guess = (query) =>
    approximate(known, query).map((s) => [s.label, s.district, s.estimated]);
  const between = ["Avenida Uno 150", "Lince", "entre los números 100 y 200"];
  assert.deepEqual(guess("av uno 150 lince"), [between]);
  assert.deepEqual(guess("av uno 150 comas"), [
    ["Avenida Uno 150", "Comas", "cerca del número 110"],
  ]);
  // Without a district, or with a word that names none, all of them count.
  assert.deepEqual(guess("av uno 150")[0], between);
  assert.equal(guess("av uno 150").length, 2);
  assert.deepEqual(guess("av uno 150 piso"), guess("av uno 150"));
  const [{ position }] = approximate(known, "av uno 150 lince");
  assert.ok(Math.abs(position[1] + 12.00045) < 1e-9);
  assert.deepEqual(guess("av uno 900"), []);
  assert.deepEqual(guess("colegio 150"), []);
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
