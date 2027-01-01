import { test } from "node:test";
import assert from "node:assert/strict";
import {
  connections,
  far,
  onFoot,
  partial,
  plan,
} from "../apps/web/journey.ts";

// A street along the equator. Each station has one entrance on it.
const street = (stations, links = []) => {
  const nodes = stations.flatMap(({ position: [x, y] }) => [
    [x, y],
    [x + 0.001, y],
  ]);
  return {
    nodes,
    edges: [...stations.map((_, i) => [2 * i, 2 * i + 1, 3]), ...links],
    access: Object.fromEntries(stations.map((s, i) => [s.id, [2 * i]])),
  };
};
const network = (stations, routes, links) => ({
  stations,
  routes,
  walking: street(stations, links),
});
const a = { id: "a", position: [0, 0] },
  b = { id: "b", position: [1, 0] },
  c = { id: "c", position: [0.5, 0] };
const data = network(
  [a, b, c],
  [{ stops: ["a", "c", "b"] }, { stops: ["b", "a"] }, { stops: ["a", "b"] }],
);
const start = [0.0002, 0],
  end = [1.0005, 0];
test("a single itinerary joins two walks and ordered stops", () => {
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
  assert.equal(plan(data, end, start).options.length, 1);
  assert.equal(plan(data, "a", end).options[0].metres, first.end.walk.metres);
  assert.equal(plan(data, "a", "b").options[0].metres, 0);
  assert.deepEqual(plan(data, start, [...start]).options, []);
});

test("a point without a mapped path keeps the closest station and says so", () => {
  const off = [1.0005, 0.001];
  assert.deepEqual(
    connections(data, off, true).map((leg) => [
      leg.station.id,
      leg.walk,
      leg.straight,
    ]),
    [["b", undefined, 124]],
  );
  const [trip] = plan(data, start, off).options;
  assert.ok(partial(trip));
  // The unknown walk adds no invented minutes.
  assert.equal(trip.time.walk, 1);
});

test("a point far from every station keeps the closest one as a separate stretch", () => {
  const away = [1.0005, 0.02];
  const [leg] = connections(data, away, true);
  assert.equal(leg.station.id, "b");
  assert.deepEqual(leg.point, away);
  assert.ok(leg.straight > 2000 && far(leg));
  const [trip] = plan(data, start, away).options;
  // Neither the walk nor the total includes it.
  assert.equal(partial(trip), false);
  assert.equal(onFoot(trip), trip.start.walk.metres);
  assert.equal(trip.time.walk, 1);
  // Outside Lima there is nothing to offer.
  assert.deepEqual(connections(data, [1, 2], true), []);
});

test("a trip that starts farther from its station than from its end is a detour", () => {
  const west = [0, 0.05],
    east = [0.02, 0.05];
  const near = { id: "near", position: [0.02, 0] };
  const search = (from, to) =>
    plan(network([a, near], [{ stops: ["a", "near"] }]), from, to);
  const { best, rest, detour } = search(west, east);
  assert.deepEqual([...best, ...rest], []);
  assert.equal(detour, true);
  // Both ends share their closest station.
  assert.equal(search(west, [0.001, 0.09]).detour, true);
  assert.equal(search(west, "a").detour, true);
  // No service in that direction is another matter.
  assert.equal(search("near", "a").detour, false);
  assert.equal(search("a", "near").detour, false);
});

test("the closest station leads and another one must save time", () => {
  // The origin sits 100 m from "a" and 400 m from "near".
  const near = { id: "near", position: [0.0045, 0] };
  const far = { id: "far", position: [0.3, 0] };
  const point = [0.0009, 0];
  const search = (routes) =>
    plan(network([a, near, far], routes, [[1, 2, 3]]), point, "far").best.map(
      (j) => [j.start.station.id, !!j.transfer],
    );
  const direct = { service: "x", stops: ["near", "far"] };
  assert.deepEqual(search([{ service: "y", stops: ["a", "far"] }, direct]), [
    ["a", false],
  ]);
  assert.deepEqual(search([direct]), [["near", false]]);
  // A change from the closest station costs more than the longer walk.
  const week = { mon: { windows: [{ start: "05:00", end: "22:00" }] } };
  const found = search([
    { ...direct, week },
    { service: "y", stops: ["a", "mid"], week },
  ]);
  assert.deepEqual(found, [["near", false]]);
});

// The origin sits 100 m from "a" and 19 minutes on foot from "near".
const walkOrWait = (week, other) => {
  const near = { id: "near", position: [0.0135, 0] };
  const last = { id: "last", position: [0.3, 0] };
  const routes = [
    { service: "x", stops: ["a", "near", "last"], week, exceptions: {} },
  ];
  if (other)
    routes.push({
      service: "y",
      stops: ["near", "last"],
      week: other,
      exceptions: {},
    });
  const data = {
    ...network([a, near, last], routes, [[1, 2, 3]]),
    validity: { from: "2026-12-28", through: "2027-01-03" },
  };
  return (date, time) => {
    const { best, rest } = plan(data, [0.0009, 0], "last", { date, time });
    const row = (j) => [j.start.station.id, j.service.state];
    return { best: best.map(row), rest: rest.map(row) };
  };
};
const hours = (start, end) => ({ status: "known", windows: [{ start, end }] });

test("a walk past midnight does not turn the next opening into an option", () => {
  const day = hours("05:00", "21:00");
  const search = walkOrWait({ mon: day, tue: day });
  const closed = { best: [], rest: [["a", "closed"]] };
  assert.deepEqual(search("2026-12-28", "23:30"), closed);
  assert.deepEqual(search("2026-12-28", "23:47"), closed);
  // The calendar of the next day may be missing.
  assert.deepEqual(walkOrWait({ mon: day })("2026-12-28", "23:47"), closed);
  // A service that runs after midnight still counts.
  const night = walkOrWait({ mon: day }, { tue: hours("00:00", "04:00") });
  assert.deepEqual(night("2026-12-28", "23:47").best, [["near", "open"]]);
});

test("waiting for the first bus does not pay for a longer walk", () => {
  const week = { mon: hours("05:00", "21:00") };
  const search = walkOrWait(week);
  for (const time of ["04:30", "04:45", "04:55"])
    assert.deepEqual(search("2026-12-28", time), {
      best: [["a", "later"]],
      rest: [],
    });
  // Another service that starts an hour earlier is worth the walk.
  const early = walkOrWait(week, { mon: hours("04:00", "21:00") });
  assert.deepEqual(early("2026-12-28", "03:50").best[0], ["near", "open"]);
});

test("a trip that walks as far as the whole way is not offered", () => {
  const near = { id: "near", position: [0.002, 0] };
  const { best, rest } = plan(
    network([a, near], [{ stops: ["a", "near"] }], [[1, 2, 3]]),
    [0.0009, 0],
    [0.0011, 0],
  );
  assert.deepEqual([...best, ...rest], []);
});

test("a same-station change joins both walks, counts two waits and rejects incompatible calendars", () => {
  const window = (start, end) => ({ mon: { windows: [{ start, end }] } });
  const week = window("05:00", "21:00");
  const first = { service: "one", stops: ["a", "c"], week };
  const second = { service: "two", stops: ["c", "b"], week };
  const nearby = network(
    [a, { id: "c", position: [0.01, 0] }, { id: "b", position: [0.02, 0] }],
    [first, second],
  );
  const search = () => plan(nearby, start, [0.0205, 0]);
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
