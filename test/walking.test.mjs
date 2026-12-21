import { test } from "node:test";
import assert from "node:assert/strict";
import { walkFrom } from "../apps/web/walking.ts";
import fixture from "../data/fixtures/walking.synthetic.json" with { type: "json" };
const graph = fixture["demo-south"];

test("snap to a block interior, compare directed exits and follow the shortest path", () => {
  const trip = walkFrom(graph, [-77.03065, -12.1192]);
  assert.equal(trip.index, 1);
  assert.equal(Math.round(trip.metres), 88);
  assert.equal(Math.round(trip.adjustment), 5);
  assert.deepEqual(trip.path.at(-1), [-77.03, -12.119]);
  const reversed = walkFrom(
    { ...graph, edges: [[3, 2]] },
    [-77.0306, -12.1192],
  );
  assert.equal(reversed.index, 0);
  assert.equal(Math.round(reversed.metres), 210);
});

test("no straight-line fallback across a gap, no hidden distance at destination", () => {
  assert.equal(walkFrom(graph, [-77.04, -12.12]), null);
  assert.equal(walkFrom(graph, [-77.03, -12.1205]).metres, 0);
  assert.equal(walkFrom({ tree: [], edges: [] }, [0, 0]), null);
});

test("reject cyclic paths", () => {
  assert.throws(
    () =>
      walkFrom(
        {
          tree: [
            [0, 0, -1],
            [0, 0.001, 1],
          ],
          edges: [[0, 1]],
        },
        [0, 0.0005],
      ),
    /Invalid walking tree/,
  );
});
