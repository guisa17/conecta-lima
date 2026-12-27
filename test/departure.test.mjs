import { test } from "node:test";
import assert from "node:assert/strict";
import { limaNow, serviceAt, shift } from "../apps/web/departure.ts";
import { plan, undominated } from "../apps/web/journey.ts";

const validity = { from: "2026-12-01", through: "2026-12-31" };
const day = (...windows) => ({
  status: windows.length ? "scheduled" : "unavailable",
  windows: windows.map(([start, end]) => ({ start, end })),
});
const daily = (value) =>
  Object.fromEntries(
    ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((d) => [d, value]),
  );
const route = (id, stops, week, exceptions = {}) => ({
  id,
  service: id,
  name: id,
  stops,
  week,
  exceptions,
});
// 2026-12-18 is a Friday.
const at = (date, time) => ({ date, time });

test("now follows Lima, including the day change", () => {
  assert.deepEqual(limaNow(new Date("2026-12-19T04:59:00Z")), {
    date: "2026-12-18",
    time: "23:59",
  });
  assert.deepEqual(limaNow(new Date("2026-12-19T05:00:00Z")), {
    date: "2026-12-19",
    time: "00:00",
  });
  assert.deepEqual(shift(at("2026-12-31", "23:50"), 25), {
    date: "2027-01-01",
    time: "00:15",
  });
});

test("tell open, later, closed and unknown apart, with an exclusive end", () => {
  const r = route("a", [], daily(day(["05:00", "10:00"], ["17:00", "21:00"])), {
    "2026-12-25": day(),
  });
  const state = (date, time) => serviceAt(r, validity, at(date, time));
  assert.equal(state("2026-12-18", "05:00").state, "open");
  assert.equal(state("2026-12-18", "09:59").state, "open");
  assert.deepEqual(state("2026-12-18", "10:00"), {
    state: "later",
    from: "17:00",
    covered: true,
  });
  assert.equal(state("2026-12-18", "21:00").state, "closed");
  assert.equal(state("2026-12-25", "08:00").state, "closed");
  const partial = route("b", [], { fri: day(["05:00", "10:00"]) });
  assert.equal(
    serviceAt(partial, validity, at("2026-12-19", "06:00")).state,
    "unknown",
  );
});

test("outside validity the weekly hours are only a reference", () => {
  const r = route("a", [], daily(day(["05:00", "10:00"])));
  assert.deepEqual(serviceAt(r, validity, at("2027-01-04", "06:00")), {
    state: "open",
    covered: false,
  });
  assert.equal(
    serviceAt(route("b", [], {}), validity, at("2027-01-04", "06:00")).state,
    "unknown",
  );
});

const stations = ["a", "b", "c"].map((id, i) => ({
  id,
  name: id,
  position: [0, i * 0.03],
}));
const night = {
  fri: day(["23:30", "24:00"]),
  sat: day(["00:00", "04:00"], ["23:30", "24:00"]),
  sun: day(["00:00", "04:00"]),
};
const run = (routes, departure) =>
  plan({ validity, stations, routes }, "a", "c", departure);

test("a night service carries across midnight", () => {
  const routes = [route("night", ["a", "c"], night)];
  const states = [
    ["2026-12-18", "23:10", "later"],
    ["2026-12-18", "23:45", "open"],
    ["2026-12-19", "02:00", "open"],
    ["2026-12-20", "04:00", "closed"],
    ["2026-12-22", "02:00", "unknown"],
  ];
  for (const [date, time, expected] of states)
    assert.equal(
      run(routes, at(date, time)).options[0].service.state,
      expected,
      date + " " + time,
    );
});

test("a change after midnight uses the next day's calendar", () => {
  const routes = [
    route("first", ["a", "b"], { fri: day(["20:00", "24:00"]) }),
    route("second", ["b", "c"], { sat: day(["00:00", "04:00"]) }),
  ];
  const { transfers } = run(routes, at("2026-12-18", "23:50"));
  assert.equal(transfers[0].service.state, "open");
});

test("the second bus must still run after the longest estimated wait", () => {
  const second = route("second", ["b", "c"], daily(day(["05:00", "09:00"])));
  const routes = [
    route("first", ["a", "b"], daily(day(["05:00", "22:00"]))),
    second,
  ];
  const state = (time) =>
    run(routes, at("2026-12-18", time)).transfers[0]?.service;
  assert.equal(state("08:00").state, "open");
  assert.equal(state("08:50").state, "closed");
  second.week = daily(day(["17:00", "21:00"]));
  assert.deepEqual(state("08:00"), {
    state: "later",
    from: "17:00",
    name: "second",
    covered: true,
  });
});

test("hide options that another equals or beats on time, walking and changes", () => {
  const item = (id, low, metres, transfer, state = "open") => ({
    id,
    metres,
    segments: 1,
    transfer: transfer || undefined,
    time: { low, high: low + (transfer ? 20 : 10) },
    service: { state, covered: true },
  });
  const rows = [
    item("fast", 20, 500),
    item("same", 20, 500),
    item("less walking", 25, 100),
    item("slower", 26, 100),
    item("change", 19, 500, {}),
    item("bad change", 30, 500, {}),
    item("later", 10, 0, null, "later"),
    item("closed", 5, 0, null, "closed"),
  ];
  const { best, rest } = undominated(rows);
  assert.deepEqual(
    best.map((r) => r.id),
    ["fast", "less walking"],
  );
  assert.deepEqual(
    rest.map((r) => r.id),
    ["same", "change", "slower", "bad change", "later", "closed"],
  );
});

test("without a running option, later ones lead", () => {
  const routes = [route("a", ["a", "c"], daily(day(["17:00", "21:00"])))];
  const { best } = run(routes, at("2026-12-18", "08:00"));
  assert.equal(best[0].service.from, "17:00");
  assert.deepEqual(run(routes, at("2026-12-18", "22:00")).best, []);
});
