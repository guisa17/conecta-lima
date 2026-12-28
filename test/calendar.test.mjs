import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dayOn,
  limaDate,
  referenceDay,
  specialDates,
} from "../apps/web/calendar.ts";
import { resolveServiceDay } from "../scripts/service-patterns.mjs";
import dataset from "../data/fixtures/service-patterns.synthetic.json" with { type: "json" };

const { validity } = dataset;
const routes = dataset.patterns.map((pattern) => {
  const { week, exceptions } = dataset.calendars.find(
    (c) => c.id === pattern.calendarId,
  );
  return {
    id: pattern.id,
    week,
    exceptions: Object.fromEntries(
      Object.entries(exceptions).map(([date, { day }]) => [date, day]),
    ),
  };
});

test("the app agrees with the data contract on every date around validity", () => {
  for (const route of routes)
    for (let i = -2; i < 34; i++) {
      const date = new Date(Date.UTC(2026, 11, 1 + i))
        .toISOString()
        .slice(0, 10);
      const expected = resolveServiceDay(dataset, route.id, date);
      const { status, windows } = dayOn(route, validity, date);
      assert.equal(
        status,
        expected.status === "simulated" ? "scheduled" : expected.status,
        route.id + " " + date,
      );
      assert.deepEqual(windows, expected.windows);
    }
});

test("the published week is a reference outside validity, never a claim", () => {
  const [route] = routes;
  const tuesday = "2027-01-05",
    sunday = "2027-01-03";
  assert.equal(dayOn(route, validity, tuesday).status, "unknown");
  assert.deepEqual(referenceDay(route, tuesday), route.week.tue);
  assert.deepEqual(referenceDay(route, sunday), {
    status: "unknown",
    windows: [],
  });
});

test("today follows the Lima date, not the UTC date", () => {
  assert.equal(limaDate(new Date("2026-12-17T04:59:00Z")), "2026-12-16");
  assert.equal(limaDate(new Date("2026-12-17T05:00:00Z")), "2026-12-17");
});

test("list only upcoming exceptions in date order", () => {
  const closed = { status: "unavailable", windows: [] };
  const route = {
    week: {},
    exceptions: {
      "2026-12-25": closed,
      "2026-12-08": closed,
      "2026-12-16": closed,
    },
  };
  assert.deepEqual(
    specialDates(route, "2026-12-08").map(([date]) => date),
    ["2026-12-16", "2026-12-25"],
  );
});
