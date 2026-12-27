import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { validateDataset } from "../../scripts/service-patterns.mjs";
const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const dir = "../../data/raw/mobile/";
const pilot = process.argv.includes("--pilot");
const data = read(
  pilot
    ? dir + "service-patterns.observed-draft.json"
    : "../../data/fixtures/service-patterns.synthetic.json",
);
validateDataset(data);
const coords = pilot
  ? new Map(
      read(dir + "stations.osm.geojson").features.map((f) => [
        f.properties.stationId,
        f.geometry.coordinates,
      ]),
    )
  : new Map(
      data.stations.map((s, i) => [
        s.id,
        [-77.03 + i * 0.002, -12.12 + i * 0.012],
      ]),
    );
const index = (rows) => new Map(rows.map((x) => [x.id, x]));
const platforms = index(data.platforms),
  calendars = index(data.calendars),
  sources = index(data.sources),
  services = index(data.services);
const access = pilot
  ? existsSync(dir + "access.json")
    ? read(dir + "access.json")
    : {}
  : read("../../data/fixtures/access.synthetic.json");
const walking = pilot
  ? existsSync(dir + "walking.json")
    ? read(dir + "walking.json")
    : {}
  : read("../../data/fixtures/walking.synthetic.json");
const stations = data.stations.map(({ id, name }) => {
  const position = coords.get(id);
  if (
    !position ||
    position.length !== 2 ||
    !position.every(Number.isFinite) ||
    Math.abs(position[0]) > 180 ||
    Math.abs(position[1]) > 90
  )
    throw Error("Missing coordinates for " + id);
  const candidates = (access[id] ?? []).map(
    ({ position: point, evidence, metres }) => {
      if (
        !Array.isArray(point) ||
        point.length !== 2 ||
        !point.every(Number.isFinite) ||
        Math.abs(point[0]) > 180 ||
        Math.abs(point[1]) > 90 ||
        !["tagged", "junction"].includes(evidence) ||
        !Number.isInteger(metres) ||
        metres < 0 ||
        metres > 300 ||
        Math.abs(
          Math.hypot(
            (point[0] - position[0]) * 108800,
            (point[1] - position[1]) * 111200,
          ) - metres,
        ) > 1
      )
        throw Error("Invalid access for " + id);
      return { position: point, evidence, metres };
    },
  );
  const graph = walking[id];
  for (const links of [graph, graph?.egress]) {
    if (!links || !candidates.length) continue;
    for (const [i, [lon, lat, parent]] of links.tree.entries()) {
      if (
        !Number.isFinite(lon) ||
        !Number.isFinite(lat) ||
        !Number.isInteger(parent) ||
        parent >= i
      )
        throw Error("Invalid walking tree for " + id);
      if (parent < 0) {
        const end = candidates[-1 - parent]?.position;
        if (!end || end[0] !== lon || end[1] !== lat)
          throw Error("Stale walking access for " + id);
      }
    }
    if (
      links.edges.some(
        (edge) =>
          edge.length !== 2 ||
          edge.some((i) => !Number.isInteger(i) || !links.tree[i]),
      )
    )
      throw Error("Invalid walking edge for " + id);
  }
  return {
    id,
    name,
    position,
    access: candidates,
    walking:
      candidates.length && graph
        ? { tree: graph.tree, edges: graph.edges }
        : undefined,
    egress: candidates.length ? graph?.egress : undefined,
  };
});
const routes = data.patterns.map((p) => {
  const source = sources.get(p.sourceIds[0]);
  const calendar = calendars.get(p.calendarId);
  return {
    id: p.id,
    service: p.serviceId,
    name: services.get(p.serviceId).name,
    north: p.direction === "northbound",
    stops: p.platformIds.map((id) => platforms.get(id).stationId),
    week: calendar.week,
    exceptions: Object.fromEntries(
      Object.entries(calendar.exceptions).map(([date, { day }]) => [date, day]),
    ),
    link: pilot ? source.locator : null,
    date: source.recordedOn,
  };
});
mkdirSync("public", { recursive: true });
writeFileSync(
  "public/network.json",
  JSON.stringify({ pilot, validity: data.validity, stations, routes }),
);
const streets =
  pilot && existsSync(dir + "streets.json") ? read(dir + "streets.json") : [];
writeFileSync(
  "public/streets.json",
  JSON.stringify({
    type: "FeatureCollection",
    features: streets.map(([level, , coordinates]) => ({
      type: "Feature",
      properties: { level },
      geometry: { type: "LineString", coordinates },
    })),
  }),
);
console.log(
  routes.length,
  "patterns,",
  stations.length,
  "stations,",
  streets.length,
  "street segments",
);
