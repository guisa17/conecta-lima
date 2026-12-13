import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  resolveServiceDay,
  validateDataset,
} from "../scripts/service-patterns.mjs";

const fixture = fileURLToPath(
  new URL("../data/fixtures/service-patterns.synthetic.json", import.meta.url),
);
const cli = fileURLToPath(
  new URL("../scripts/validate-service-patterns.mjs", import.meta.url),
);
const dataset = JSON.parse(readFileSync(fixture, "utf8"));
const north = "express-northbound";
const south = "express-southbound";
const regularDay = "2026-12-15";
const exceptionDate = "2026-12-16";

test("synthetic stopping orders show direction, an asymmetric stop and a local stop skipped by express", () => {
  validateDataset(dataset);
  const stationIds = (pattern) =>
    dataset.patterns
      .find(({ id }) => id === pattern)
      .platformIds.map(
        (id) =>
          dataset.platforms.find((platform) => platform.id === id).stationId,
      );
  assert.deepEqual(stationIds(north), ["demo-south", "demo-mid", "demo-north"]);
  assert.deepEqual(stationIds(south), [
    "demo-north",
    "demo-one-way",
    "demo-mid",
    "demo-south",
  ]);
  assert.deepEqual(stationIds("local-northbound"), [
    "demo-south",
    "demo-local",
    "demo-mid",
    "demo-north",
  ]);
  assert.deepEqual(
    dataset.platforms
      .filter(({ identity }) => identity === "unresolved")
      .map(({ id }) => id),
    ["connection-west-bay", "connection-passage-bay"],
  );
});

test("Lima weekdays, inclusive validity, directional windows and calendar precedence", () => {
  const northWindow = {
    status: "simulated",
    windows: [{ start: "07:00", end: "11:00" }],
  };
  const southWindow = {
    status: "simulated",
    windows: [{ start: "07:30", end: "11:30" }],
  };
  const unknown = { status: "unknown", windows: [] };
  assert.deepEqual(resolveServiceDay(dataset, north, regularDay), northWindow);
  assert.deepEqual(resolveServiceDay(dataset, south, regularDay), southWindow);
  assert.deepEqual(
    resolveServiceDay(dataset, north, dataset.validity.from),
    northWindow,
  );
  assert.deepEqual(
    resolveServiceDay(dataset, north, dataset.validity.through),
    northWindow,
  );
  assert.deepEqual(resolveServiceDay(dataset, north, exceptionDate), {
    status: "unavailable",
    windows: [],
  });
  assert.deepEqual(
    resolveServiceDay(dataset, south, exceptionDate),
    southWindow,
  );
  for (const date of ["2026-11-30", "2026-12-19", "2027-01-01"]) {
    assert.deepEqual(resolveServiceDay(dataset, north, date), unknown);
  }
  assert.deepEqual(
    resolveServiceDay(dataset, "missing-pattern", regularDay),
    unknown,
  );

  const clone = structuredClone(dataset);
  const exception = clone.calendars[0].exceptions[exceptionDate];
  exception.day = {
    status: "scheduled",
    windows: [{ start: "14:00", end: "24:00" }],
  };
  assert.deepEqual(resolveServiceDay(clone, north, exceptionDate), {
    status: "simulated",
    windows: [{ start: "14:00", end: "24:00" }],
  });
  exception.day = unknown;
  assert.deepEqual(resolveServiceDay(clone, north, exceptionDate), unknown);
});

test("confirmation requires verified evidence and resolved identities", () => {
  const clone = structuredClone(dataset);
  clone.kind = "observed";
  clone.sources[0].evidence = "verified";
  assert.equal(resolveServiceDay(clone, north, regularDay).status, "confirmed");

  clone.sources.push({
    ...clone.sources[0],
    id: "unverified-demo",
    evidence: "unverified",
  });
  clone.calendars[0].exceptions[exceptionDate].sourceIds = ["unverified-demo"];
  assert.equal(
    resolveServiceDay(clone, north, exceptionDate).status,
    "unknown",
  );
  assert.equal(resolveServiceDay(clone, north, regularDay).status, "confirmed");

  clone.sources[0].evidence = "unverified";
  assert.deepEqual(resolveServiceDay(clone, north, regularDay), {
    status: "unknown",
    windows: [],
  });

  clone.sources[0].evidence = "verified";
  clone.patterns[0].platformIds[1] = "connection-west-bay";
  assert.deepEqual(resolveServiceDay(clone, north, regularDay), {
    status: "unknown",
    windows: [],
  });
});

const invalidCases = [
  [
    "unsupported schema",
    (d) => {
      d.schemaVersion = 2;
    },
    /unsupported schema version/,
  ],
  [
    "duplicate IDs",
    (d) => {
      d.stations.push(d.stations[0]);
    },
    /duplicate ID/,
  ],
  [
    "missing provenance",
    (d) => {
      d.services[0].sourceIds = [];
    },
    /sourceIds.*at least 1/,
  ],
  [
    "dangling source",
    (d) => {
      d.patterns[0].sourceIds = ["missing"];
    },
    /sourceIds.*unknown reference/,
  ],
  [
    "dangling station",
    (d) => {
      d.platforms[0].stationId = "missing";
    },
    /stationId.*unknown reference/,
  ],
  [
    "dangling service",
    (d) => {
      d.patterns[0].serviceId = "missing";
    },
    /serviceId.*unknown reference/,
  ],
  [
    "dangling calendar",
    (d) => {
      d.patterns[0].calendarId = "missing";
    },
    /calendarId.*unknown reference/,
  ],
  [
    "dangling stop",
    (d) => {
      d.patterns[0].platformIds[0] = "missing";
    },
    /platformIds.*unknown reference/,
  ],
  [
    "short sequence",
    (d) => {
      d.patterns[0].platformIds.length = 1;
    },
    /platformIds.*at least 2/,
  ],
  [
    "repeated platform",
    (d) => {
      d.patterns[0].platformIds.push(d.patterns[0].platformIds[0]);
    },
    /duplicate reference/,
  ],
  [
    "repeated station via another platform",
    (d) => {
      d.patterns[0].platformIds.push("south-southbound");
    },
    /station may appear only once/,
  ],
  [
    "geometry in a pattern",
    (d) => {
      d.patterns[0].geometry = [];
    },
    /geometry.*unexpected field/,
  ],
  [
    "invalid direction",
    (d) => {
      d.patterns[0].direction = "both";
    },
    /direction.*expected one of/,
  ],
  [
    "incorrect service zone",
    (d) => {
      d.timeZone = "UTC";
    },
    /timeZone.*America\/Lima/,
  ],
  [
    "calendar date that does not exist",
    (d) => {
      d.validity.from = "2026-02-29";
    },
    /invalid date/,
  ],
  [
    "reversed validity bounds",
    (d) => {
      d.validity.through = "2026-11-30";
    },
    /expected from on or before through/,
  ],
  [
    "out of range exception",
    (d) => {
      d.calendars[0].exceptions["2027-01-01"] =
        d.calendars[0].exceptions[exceptionDate];
    },
    /outside dataset validity/,
  ],
  [
    "invalid weekday",
    (d) => {
      d.calendars[0].week.monday = d.calendars[0].week.mon;
    },
    /week key/,
  ],
  [
    "invalid clock",
    (d) => {
      d.calendars[0].week.mon.windows[0].start = "07:60";
    },
    /invalid start time/,
  ],
  [
    "invalid end of day",
    (d) => {
      d.calendars[0].week.mon.windows[0].end = "24:01";
    },
    /invalid end time/,
  ],
  [
    "reversed window",
    (d) => {
      d.calendars[0].week.mon.windows[0].end = "05:00";
    },
    /expected start before end/,
  ],
  [
    "overlapping windows",
    (d) => {
      d.calendars[0].week.mon.windows.push({ start: "10:59", end: "12:00" });
    },
    /ordered and disjoint/,
  ],
  [
    "windows on unknown day",
    (d) => {
      d.calendars[0].week.mon.status = "unknown";
    },
    /expected no windows/,
  ],
  [
    "scheduled day without a window",
    (d) => {
      d.calendars[0].week.mon.windows = [];
    },
    /at least 1/,
  ],
  [
    "verified source in synthetic fixture",
    (d) => {
      d.sources[0].evidence = "verified";
    },
    /evidence.*synthetic/,
  ],
];

for (const [name, mutate, expected] of invalidCases) {
  test(`rejects ${name}`, () => {
    const clone = structuredClone(dataset);
    mutate(clone);
    assert.throws(() => validateDataset(clone), expected);
  });
}

test("CLI validates a fixture and fails closed on malformed JSON", () => {
  const valid = spawnSync(process.execPath, [cli, fixture], {
    encoding: "utf8",
  });
  assert.equal(valid.status, 0, valid.stderr);
  assert.match(valid.stdout, /synthetic-2026-12-01-r1 \(synthetic\)/);

  const malformed = spawnSync(process.execPath, [cli, cli], {
    encoding: "utf8",
  });
  assert.equal(malformed.status, 1);
  assert.match(malformed.stderr, /JSON/);
});
