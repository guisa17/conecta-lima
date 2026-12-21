import { direct, type Station, type Route, type Network } from "./network.ts";
import { walkFrom, type Walk, type Position } from "./walking.ts";
import { compatibleDays, estimate, type Estimate } from "./timing.ts";
export type Endpoint = string | Position;
export type Leg = { station: Station; walk?: Walk };
export type Journey = {
  start: Leg;
  end: Leg;
  route: Route;
  metres: number;
  segments: number;
  stops: string[];
  time: Estimate;
  transfer?: { at: string; next: Route; days: string[] };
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
  const transfers: Journey[] = [];
  const stations = new Map(data.stations.map((s) => [s.id, s]));
  if (
    typeof origin !== "string" &&
    typeof destination !== "string" &&
    origin[0] === destination[0] &&
    origin[1] === destination[1]
  )
    return { starts, ends, options, transfers };
  for (const start of starts)
    for (const end of ends) {
      const a = start.station.id,
        b = end.station.id;
      if (a === b) continue;
      const metres = (start.walk?.metres ?? 0) + (end.walk?.metres ?? 0);
      for (const route of direct(data.routes, a, b)) {
        const stops = route.stops.slice(
          route.stops.indexOf(a),
          route.stops.indexOf(b) + 1,
        );
        options.push({
          start,
          end,
          route,
          stops,
          segments: stops.length - 1,
          metres,
          time: estimate(stops, stations, metres, false),
        });
      }
      const arrivals = data.routes.filter((r) => r.stops.indexOf(b) > 0);
      for (const route of data.routes) {
        const i = route.stops.indexOf(a);
        if (i < 0 || route.stops.indexOf(b) > i) continue;
        for (const next of arrivals) {
          const j = next.stops.indexOf(b);
          if (
            next.service === route.service ||
            next.stops.slice(0, j).includes(a)
          )
            continue;
          let best: Journey | undefined;
          for (let k = i + 1; k < route.stops.length; k++) {
            const at = route.stops[k],
              l = next.stops.indexOf(at);
            if (l < 0 || l >= j) continue;
            const first = route.stops.slice(i, k + 1),
              second = next.stops.slice(l, j + 1);
            const stops = first.concat(second.slice(1));
            if (new Set(stops).size !== stops.length) continue;
            const days = compatibleDays(
              route,
              next,
              estimate(first, stations, 0, false).ride,
              estimate(second, stations, 0, false).ride,
            );
            if (!days.length) continue;
            const time = estimate(stops, stations, metres, true);
            if (
              !best ||
              time.low < best.time.low ||
              (time.low === best.time.low && stops.length < best.stops.length)
            )
              best = {
                start,
                end,
                route,
                stops,
                segments: stops.length - 1,
                metres,
                time,
                transfer: { at, next, days },
              };
          }
          if (best) transfers.push(best);
        }
      }
    }
  const rank = (a: Journey, b: Journey) =>
    a.time.low - b.time.low || a.metres - b.metres || a.segments - b.segments;
  options.sort(rank);
  transfers.sort(rank);
  return { starts, ends, options, transfers };
}
export function range({ low, high }: Estimate) {
  return low + "–" + high + " min";
}
export function walkingTime(metres: number) {
  return metres < 75
    ? "menos de 1 min"
    : "aprox. " + Math.round(metres / 75) + " min";
}
