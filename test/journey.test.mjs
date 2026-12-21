import { test } from "node:test";
import assert from "node:assert/strict";
import { plan, connections } from "../apps/web/journey.ts";

const graph = (x, y = 0) => ({
  tree: [
    [x, y, -1],
    [x + 0.001, y, 0],
  ],
  edges: [[1, 0]],
});
const stations = [
  { id: "a", walking: graph(0) },
  { id: "b", egress: graph(1) },
];
const data = {
  stations,
  routes: [
    { stops: ["a", "c", "b"] },
    { stops: ["b", "a"] },
    { stops: ["a", "b"] },
  ],
};
const start = [0.0002, 0],
  end = [1.0005, 0];
test("a single itinerary joins two directed walks and ordered stops", () => {
  const { options } = plan(data, start, end);
  assert.deepEqual(
    options.map((o) => o.segments),
    [1, 2],
  );
  const first = options[0];
  assert.ok(Math.abs(first.start.walk.path[0][0] - start[0]) < 1e-10);
  assert.deepEqual(first.start.walk.path.at(-1), [0, 0]);
  assert.deepEqual(first.end.walk.path, [[1, 0], end]);
  assert.equal(Math.round(first.metres), 76);
  assert.deepEqual(plan(data, end, start).options, []);
  assert.deepEqual(plan(data, start, [1.0005, 0.001]).options, []);
  assert.equal(plan(data, "a", end).options[0].metres, first.end.walk.metres);
  assert.equal(plan(data, "a", "b").options[0].metres, 0);
});
test("do not jump to a nearby parallel path or recommend a trip to the same point", () => {
  const parallel = { id: "c", walking: graph(0.0001, 0.00005) };
  assert.deepEqual(
    connections([...stations, parallel], start, false).map((s) => s.station.id),
    ["a"],
  );
  const shared = { id: "c", walking: graph(0.0001), egress: graph(0) };
  const network = { ...data, stations: [...stations, shared] };
  assert.equal(plan(network, start, end).options[0].start.station.id, "c");
  assert.deepEqual(plan(network, start, [...start]).options, []);
});
