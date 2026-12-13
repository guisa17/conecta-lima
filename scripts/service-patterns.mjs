const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const statuses = ["scheduled", "unavailable", "unknown"];
const idFormat = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function requireValue(condition, path, message) {
  if (!condition) throw new Error(`${path}: ${message}`);
}

function record(value, path, fields) {
  requireValue(
    value && typeof value === "object" && !Array.isArray(value),
    path,
    "expected an object",
  );
  for (const field of Object.keys(value)) {
    requireValue(
      fields.includes(field),
      `${path}.${field}`,
      "unexpected field",
    );
  }
  for (const field of fields) {
    requireValue(
      Object.hasOwn(value, field),
      `${path}.${field}`,
      "required field",
    );
  }
}

function list(value, path, minimum = 0) {
  requireValue(
    Array.isArray(value) && value.length >= minimum,
    path,
    `expected an array with at least ${minimum} entries`,
  );
  return value;
}

function choice(value, path, options) {
  requireValue(
    options.includes(value),
    path,
    `expected one of ${options.join(", ")}`,
  );
}

function nonempty(value, path) {
  requireValue(
    typeof value === "string" && value.trim().length > 0,
    path,
    "expected nonempty text",
  );
}

function day(value, path) {
  requireValue(
    typeof value === "string" && /^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value),
    path,
    "expected an ISO local date",
  );
  const utc = new Date(`${value}T00:00:00Z`);
  requireValue(
    Number.isFinite(utc.getTime()) && utc.toISOString().slice(0, 10) === value,
    path,
    "invalid date",
  );
  return utc;
}

function table(value, path, fields, validate) {
  const byId = new Map();
  for (const [index, row] of list(value, path, 1).entries()) {
    const entry = `${path}[${index}]`;
    record(row, entry, ["id", ...fields]);
    requireValue(
      typeof row.id === "string" && idFormat.test(row.id),
      `${entry}.id`,
      "invalid ID",
    );
    requireValue(!byId.has(row.id), `${entry}.id`, `duplicate ID ${row.id}`);
    validate(row, entry);
    byId.set(row.id, row);
  }
  return byId;
}

function reference(id, target, path) {
  requireValue(target.has(id), path, `unknown reference ${JSON.stringify(id)}`);
}

function references(ids, target, path, minimum) {
  list(ids, path, minimum);
  requireValue(new Set(ids).size === ids.length, path, "duplicate reference");
  for (const [index, id] of ids.entries())
    reference(id, target, `${path}[${index}]`);
}

function serviceDay(value, path) {
  record(value, path, ["status", "windows"]);
  choice(value.status, `${path}.status`, statuses);
  list(value.windows, `${path}.windows`, value.status === "scheduled" ? 1 : 0);
  if (value.status !== "scheduled") {
    requireValue(
      value.windows.length === 0,
      `${path}.windows`,
      "expected no windows",
    );
  }

  let previousEnd = "00:00";
  for (const [index, window] of value.windows.entries()) {
    const entry = `${path}.windows[${index}]`;
    record(window, entry, ["start", "end"]);
    const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
    requireValue(
      typeof window.start === "string" && clock.test(window.start),
      `${entry}.start`,
      "invalid start time",
    );
    requireValue(
      typeof window.end === "string" &&
        (clock.test(window.end) || window.end === "24:00"),
      `${entry}.end`,
      "invalid end time",
    );
    requireValue(window.start < window.end, entry, "expected start before end");
    requireValue(
      previousEnd <= window.start,
      entry,
      "windows must be ordered and disjoint",
    );
    previousEnd = window.end;
  }
}

export function validateDataset(dataset) {
  requireValue(
    dataset?.schemaVersion === 1,
    "schemaVersion",
    "unsupported schema version (expected 1)",
  );
  record(dataset, "dataset", [
    "schemaVersion",
    "revision",
    "kind",
    "timeZone",
    "validity",
    "sources",
    "stations",
    "platforms",
    "services",
    "calendars",
    "patterns",
  ]);
  requireValue(
    typeof dataset.revision === "string" && idFormat.test(dataset.revision),
    "revision",
    "invalid revision ID",
  );
  choice(dataset.kind, "kind", ["synthetic", "observed"]);
  choice(dataset.timeZone, "timeZone", ["America/Lima"]);

  const { validity } = dataset;
  record(validity, "validity", ["from", "through"]);
  day(validity.from, "validity.from");
  day(validity.through, "validity.through");
  requireValue(
    validity.from <= validity.through,
    "validity",
    "expected from on or before through",
  );

  const sources = table(
    dataset.sources,
    "sources",
    ["title", "locator", "recordedOn", "evidence"],
    (row, path) => {
      nonempty(row.title, `${path}.title`);
      nonempty(row.locator, `${path}.locator`);
      day(row.recordedOn, `${path}.recordedOn`);
      const evidence =
        dataset.kind === "synthetic"
          ? ["synthetic"]
          : ["verified", "unverified"];
      choice(row.evidence, `${path}.evidence`, evidence);
    },
  );
  function provenance(row, path) {
    references(row.sourceIds, sources, `${path}.sourceIds`, 1);
  }
  function named(row, path) {
    nonempty(row.name, `${path}.name`);
    provenance(row, path);
  }

  const stations = table(
    dataset.stations,
    "stations",
    ["name", "sourceIds"],
    named,
  );
  const platforms = table(
    dataset.platforms,
    "platforms",
    ["name", "stationId", "identity", "sourceIds"],
    (row, path) => {
      named(row, path);
      reference(row.stationId, stations, `${path}.stationId`);
      choice(row.identity, `${path}.identity`, ["resolved", "unresolved"]);
    },
  );
  const services = table(
    dataset.services,
    "services",
    ["name", "sourceIds"],
    named,
  );
  const calendars = table(
    dataset.calendars,
    "calendars",
    ["week", "exceptions", "sourceIds"],
    (row, path) => {
      provenance(row, path);
      requireValue(
        row.week && typeof row.week === "object" && !Array.isArray(row.week),
        `${path}.week`,
        "expected a weekday map",
      );
      for (const [weekday, value] of Object.entries(row.week)) {
        choice(weekday, `${path}.week key`, weekdays);
        serviceDay(value, `${path}.week.${weekday}`);
      }

      requireValue(
        row.exceptions &&
          typeof row.exceptions === "object" &&
          !Array.isArray(row.exceptions),
        `${path}.exceptions`,
        "expected a date map",
      );
      for (const [date, exception] of Object.entries(row.exceptions)) {
        const entry = `${path}.exceptions.${date}`;
        day(date, entry);
        requireValue(
          validity.from <= date && date <= validity.through,
          entry,
          "date outside dataset validity",
        );
        record(exception, entry, ["day", "sourceIds"]);
        serviceDay(exception.day, `${entry}.day`);
        provenance(exception, entry);
      }
    },
  );

  table(
    dataset.patterns,
    "patterns",
    ["serviceId", "direction", "platformIds", "calendarId", "sourceIds"],
    (row, path) => {
      provenance(row, path);
      reference(row.serviceId, services, `${path}.serviceId`);
      reference(row.calendarId, calendars, `${path}.calendarId`);
      choice(row.direction, `${path}.direction`, ["northbound", "southbound"]);
      references(row.platformIds, platforms, `${path}.platformIds`, 2);
      const stationIds = row.platformIds.map(
        (id) => platforms.get(id).stationId,
      );
      requireValue(
        new Set(stationIds).size === stationIds.length,
        `${path}.platformIds`,
        "a station may appear only once in a pattern",
      );
    },
  );
}

// The date is already a Lima service date. UTC arithmetic only identifies its weekday.
export function resolveServiceDay(dataset, patternId, date) {
  validateDataset(dataset);
  const weekday = weekdays[day(date, "date").getUTCDay()];
  const { validity } = dataset;
  const unknown = { status: "unknown", windows: [] };
  const pattern = dataset.patterns.find((row) => row.id === patternId);
  if (!pattern || date < validity.from || date > validity.through)
    return unknown;

  const service = dataset.services.find((row) => row.id === pattern.serviceId);
  const calendar = dataset.calendars.find(
    (row) => row.id === pattern.calendarId,
  );
  const platforms = pattern.platformIds.map((id) =>
    dataset.platforms.find((row) => row.id === id),
  );
  if (platforms.some((platform) => platform.identity === "unresolved"))
    return unknown;
  const stations = platforms.map((platform) =>
    dataset.stations.find((row) => row.id === platform.stationId),
  );
  const exception = calendar.exceptions[date];
  const records = [pattern, service, calendar, ...platforms, ...stations];
  if (exception) records.push(exception);

  if (dataset.kind === "observed") {
    const verified = new Set(
      dataset.sources
        .filter((source) => source.evidence === "verified")
        .map((source) => source.id),
    );
    if (records.some((row) => !row.sourceIds.every((id) => verified.has(id))))
      return unknown;
  }

  const schedule = exception ? exception.day : calendar.week[weekday];
  if (!schedule || schedule.status === "unknown") return unknown;
  return {
    status:
      schedule.status === "unavailable"
        ? "unavailable"
        : dataset.kind === "synthetic"
          ? "simulated"
          : "confirmed",
    windows: structuredClone(schedule.windows),
  };
}
