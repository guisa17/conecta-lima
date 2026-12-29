import { test } from "node:test";
import assert from "node:assert/strict";
import { runs, walksFrom } from "../apps/web/walking.ts";
import fixture from "../data/fixtures/walking.synthetic.json" with { type: "json" };

const south = (network, position, exit) =>
  walksFrom(network, position, exit).get("demo-south");

test("snap to a block interior, compare directions and follow the shortest path", () => {
  const trip = south(fixture, [-77.03065, -12.1192]);
  assert.equal(trip.index, 1);
  assert.equal(Math.round(trip.metres), 88);
  assert.equal(Math.round(trip.adjustment), 5);
  assert.deepEqual(trip.path.at(-1), [-77.03, -12.119]);
  // Southbound only: the walk in leaves by the other corner.
  const edges = fixture.edges.map(([a, b, flags]) => [
    a,
    b,
    a === 2 && b === 3 ? 2 : flags,
  ]);
  const oneWay = { ...fixture, edges };
  const entry = south(oneWay, [-77.0306, -12.1192]);
  assert.equal(entry.index, 0);
  assert.equal(Math.round(entry.metres), 210);
  // The walk out comes down from the first corner.
  const exit = south(oneWay, [-77.0306, -12.1192], true);
  assert.equal(exit.index, 1);
  assert.deepEqual(exit.path[0], [-77.03, -12.119]);
  assert.equal(Math.round(exit.metres), 88);
});

test("no walk across a gap, no hidden distance at the entrance", () => {
  assert.equal(walksFrom(fixture, [-77.04, -12.12]).size, 0);
  const exact = south(fixture, [-77.03, -12.1205]);
  assert.equal(exact.metres, 0);
  assert.deepEqual(exact.path, [[-77.03, -12.1205]]);
  assert.equal(walksFrom({ nodes: [], edges: [], access: {} }, [0, 0]).size, 0);
});

test("streets are marked and lose against a similar mapped path", () => {
  const network = {
    nodes: [
      [0, 0],
      [0.001, 0],
      [0.002, 0],
      [0.0015, 0.0003],
    ],
    // The street is straight. The path makes a small detour.
    edges: [
      [0, 1, 3],
      [1, 2, 7],
      [1, 3, 3],
      [2, 3, 3],
    ],
    access: { a: [2] },
  };
  const walk = walksFrom(network, [0, 0]).get("a");
  assert.equal(walk.streetMetres, 0);
  assert.equal(walk.path.length, 4);
  // A long detour is not worth it.
  const nodes = [...network.nodes.slice(0, 3), [0.001, 0.001]];
  const direct = walksFrom({ ...network, nodes }, [0, 0]).get("a");
  assert.equal(Math.round(direct.metres), 218);
  assert.equal(Math.round(direct.streetMetres), 109);
  assert.deepEqual(
    runs(direct).map((r) => [r.street, r.path.length]),
    [
      [false, 2],
      [true, 2],
    ],
  );
});
