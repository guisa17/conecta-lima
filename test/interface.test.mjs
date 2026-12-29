import assert from "node:assert/strict";
import { test } from "node:test";
import { interchangeable } from "../apps/web/journey.ts";
import { corridor } from "../apps/web/network.ts";

const station = (id, y) => ({ id, name: id.toUpperCase(), position: [0, y] });
const route = (service, stops, north = false) => ({ service, stops, north });

test("the station list follows the line and separates its branches", () => {
  const rows = corridor({
    stations: ["d", "c2", "c1", "b", "a"].map((id, i) => station(id, i)),
    routes: [
      route("regular-a", ["a", "b", "c1", "d"]),
      route("regular-b", ["a", "b", "c2", "d"]),
      route("regular-a", ["d", "c1", "b", "a"], true),
      route("expreso-1", ["a", "d"]),
    ],
  });
  assert.deepEqual(
    rows.map((r) => [r.station.id, r.joined, r.branch]),
    [
      ["a", false, undefined],
      ["b", true, undefined],
      ["c2", true, undefined],
      ["c1", false, "B"],
      ["d", true, undefined],
    ],
  );
});

test("only equal second buses at the same station share an option", () => {
  const trip = (next, at = "x", low = 10) => ({
    route: { id: "first" },
    start: { station: { id: "a" } },
    end: { station: { id: "b" } },
    time: { low, high: 20 },
    transfer: { at, next },
  });
  const direct = { ...trip("none"), transfer: undefined };
  const trips = [
    direct,
    trip("p"),
    trip("q"),
    trip("r", "y"),
    trip("s", "x", 11),
    direct,
  ];
  assert.deepEqual(
    interchangeable(trips).map((g) => g.length),
    [1, 2, 1, 1, 1],
  );
});
