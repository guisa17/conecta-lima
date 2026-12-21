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
  { id: "a", position: [0, 0], walking: graph(0) },
  { id: "b", position: [1, 0], egress: graph(1) },
];
const data = {
  stations: [...stations, { id: "c", position: [0.0001, 0] }],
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
  const parallel = {
    id: "c",
    position: [0.0001, 0],
    walking: graph(0.0001, 0.00005),
  };
  assert.deepEqual(
    connections([...stations, parallel], start, false).map((s) => s.station.id),
    ["a"],
  );
  const shared = {
    id: "c",
    position: [0.0001, 0],
    walking: graph(0.0001),
    egress: graph(0),
  };
  const network = { ...data, stations: [...stations, shared] };
  assert.equal(plan(network, start, end).options[0].start.station.id, "c");
  assert.deepEqual(plan(network, start, [...start]).options, []);
});

test("a same-station change joins both walks, counts two waits and rejects incompatible calendars", () => {
  const window = (start, end) => ({ mon: { windows: [{ start, end }] } });
  const week = window("05:00", "21:00");
  const first = { service: "one", stops: ["a", "c"], week };
  const second = { service: "two", stops: ["c", "b"], week };
  const network = {
    ...data,
    stations: [
      stations[0],
      { id: "c", position: [0.01, 0] },
      { id: "b", position: [0.02, 0], egress: graph(0.02) },
    ],
    routes: [first, second],
  };
  const search = () => plan(network, start, [0.0205, 0]);
  const { options, transfers } = search();
  assert.equal(options.length, 0);
  assert.equal(transfers.length, 1);
  assert.deepEqual(transfers[0].stops, ["a", "c", "b"]);
  assert.equal(transfers[0].transfer.at, "c");
  assert.deepEqual(transfers[0].transfer.days, ["Lun"]);
  assert.deepEqual(transfers[0].time, {
    ride: 5,
    walk: 2,
    change: 3,
    low: 20,
    high: 40,
  });
  second.week = window("22:00", "23:00");
  assert.equal(search().transfers.length, 0);
  second.week = week;
  second.stops.reverse();
  assert.equal(search().transfers.length, 0);
});
