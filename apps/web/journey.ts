import type { Station, Route, Network } from "./network";
import { walkFrom, type Walk, type Position } from "./walking.ts";

import { direct } from "./network.ts";
export type Endpoint = string | Position;
export type Leg = { station: Station; walk?: Walk };
export type Journey = {
  start: Leg;
  end: Leg;
  route: Route;
  metres: number;
  segments: number;
};

export function connections(
  stations: Station[],
  point: Endpoint,
  exit: boolean,
): Leg[] {
  if (typeof point === "string")
    return stations
      .filter((s) => s.id === point)
      .map((station) => ({ station }));
  const matches: Leg[] = [];
  for (const station of stations) {
    const graph = exit ? station.egress : station.walking;
    if (!graph) continue;
    const walk = walkFrom(graph, point);
    if (!walk) continue;
    if (exit) walk.path.reverse();
    matches.push({ station, walk });
  }
  // A tap must refer to the same piece of pavement across station graphs.
  const nearest = Math.min(...matches.map((m) => m.walk!.adjustment));
  return matches
    .filter((m) => m.walk!.adjustment <= nearest + 0.01)
    .sort((a, b) => a.walk!.metres - b.walk!.metres);
}

export function plan(data: Network, origin: Endpoint, destination: Endpoint) {
  const starts = connections(data.stations, origin, false);
  const ends = connections(data.stations, destination, true);
  const options: Journey[] = [];
  if (
    typeof origin !== "string" &&
    typeof destination !== "string" &&
    origin[0] === destination[0] &&
    origin[1] === destination[1]
  )
    return { starts, ends, options };
  for (const start of starts)
    for (const end of ends) {
      if (start.station.id === end.station.id) continue;
      for (const route of direct(
        data.routes,
        start.station.id,
        end.station.id,
      )) {
        const i = route.stops.indexOf(start.station.id),
          j = route.stops.indexOf(end.station.id);

        options.push({
          start,
          end,
          route,
          segments: j - i,
          metres: (start.walk?.metres ?? 0) + (end.walk?.metres ?? 0),
        });
      }
    }
  options.sort((a, b) => a.metres - b.metres || a.segments - b.segments);
  return { starts, ends, options };
}
export function walkingTime(metres: number) {
  return metres < 75
    ? "menos de 1 min"
    : "aprox. " + Math.round(metres / 75) + " min";
}
