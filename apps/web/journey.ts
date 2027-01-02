import { direct, type Station, type Route, type Network } from "./network.ts";
import { nearby, type Spot } from "./places.ts";
import { distance, walksFrom, type Walk, type Position } from "./walking.ts";
import { compatibleDays, estimate, type Estimate } from "./timing.ts";
import {
  minutes,
  serviceAt,
  shift,
  type Departure,
  type Service,
} from "./departure.ts";
export type Endpoint = string | Position | Spot;
export function samePoint(a: Endpoint, b: Endpoint) {
  if (typeof a === "string" || typeof b === "string") return a === b;
  const [p, q] = [positionOf(a), positionOf(b)];
  return p[0] === q[0] && p[1] === q[1];
}
// Without a mapped walk, a nearby station keeps only the straight distance.
export type Leg = {
  station: Station;
  walk?: Walk;
  straight?: number;
  point?: Position;
};
const STRAIGHT_LIMIT = 1500;
// From the farthest stations this still covers all of Lima.
const LIMA = 45000;
// Too long to walk. The passenger covers it by other means.
export const far = (leg: Leg) => (leg.straight ?? 0) > STRAIGHT_LIMIT;
// Stations compared at each end, closest on foot first.
const COMPARED = 4;
// Leaving the closest station must save at least this many minutes.
const WORTH = 3;
export type Journey = {
  start: Leg;
  end: Leg;
  route: Route;
  metres: number;
  segments: number;
  stops: string[];
  time: Estimate;
  service?: Service;
  // Minutes until the first published window, when the trip starts later.
  delay?: number;
  transfer?: { at: string; next: Route; days: string[] };
};
const positionOf = (point: Position | Spot) =>
  Array.isArray(point) ? point : point.position;
export function connections(
  { stations, walking }: Pick<Network, "stations" | "walking">,
  point: Endpoint,
  exit: boolean,
): Leg[] {
  if (!point) return [];
  if (typeof point === "string")
    return stations
      .filter((s) => s.id === point)
      .map((station) => ({ station }));
  const position = positionOf(point);
  const walks = walksFrom(walking, position, exit);
  const legs = stations
    .flatMap((station) => {
      const walk = walks.get(station.id);
      return walk ? [{ station, walk }] : [];
    })
    .sort((a, b) => a.walk.metres - b.walk.metres)
    .slice(0, COMPARED);
  if (legs.length) return legs;
  const [closest] = nearby(stations, position, 1);
  return closest && closest.metres <= LIMA
    ? [
        {
          station: closest.station,
          straight: closest.metres,
          point: position,
        },
      ]
    : [];
}
// Straight distance between both ends, to notice trips that are a walk.
export function apart(stations: Station[], a: Endpoint, b: Endpoint) {
  const [p, q] = [a, b].map((end) =>
    typeof end === "string"
      ? stations.find((s) => s.id === end)?.position
      : positionOf(end),
  );
  return p && q ? distance(p, q) : Infinity;
}
const order = { open: 0, later: 1, unknown: 2, closed: 3 };
const unmapped = (leg: Leg) => leg.straight !== undefined && !far(leg);
const reach = (leg: Leg) => leg.walk?.metres ?? leg.straight ?? 0;
// Mapped walks plus the straight distances that replace the missing ones.
// Stretches too long to walk stay apart.
export const onFoot = (j: Journey) =>
  [j.start, j.end].reduce((sum, leg) => sum + (far(leg) ? 0 : reach(leg)), 0);
export const partial = (j: Journey) => unmapped(j.start) || unmapped(j.end);
const moving = (j: Journey) => (j.time.low + j.time.high) / 2;
const midpoint = (j: Journey) => moving(j) + (j.delay ?? 0);
// Minutes until the passenger is at the station and the service runs.
const ready = (j: Journey) => walkingMinutes(j.start) + (j.delay ?? 0);
const state = (j: Journey) => order[j.service?.state ?? "open"];
function compare(a: Journey, b: Journey) {
  return (
    state(a) - state(b) ||
    midpoint(a) - midpoint(b) ||
    a.metres - b.metres ||
    Number(!!a.transfer) - Number(!!b.transfer) ||
    a.segments - b.segments
  );
}
// Keep the options that no other one equals or beats on time, walking and
// changes. Everything else stays available in the rest.
export function undominated(journeys: Journey[]) {
  const best: Journey[] = [],
    rest: Journey[] = [];
  const sorted = [...journeys].sort(compare);
  for (const item of sorted) {
    const beaten =
      state(item) === order.closed ||
      state(item) > state(sorted[0]) ||
      best.some(
        (b) =>
          midpoint(b) <= midpoint(item) &&
          b.metres <= item.metres &&
          Number(!!b.transfer) <= Number(!!item.transfer),
      );
    (beaten ? rest : best).push(item);
  }
  return { best, rest };
}
// Trips that only differ in the second bus take the same time and change at
// the same station. The passenger boards whichever comes first.
export function interchangeable(journeys: Journey[]) {
  const groups = new Map<string, Journey[]>();
  journeys.forEach((j, i) => {
    const key = j.transfer
      ? JSON.stringify([
          j.route.id,
          j.transfer.at,
          j.start.station.id,
          j.end.station.id,
          j.time.low,
          j.time.high,
          j.service,
          j.delay,
        ])
      : String(i);
    groups.set(key, [...(groups.get(key) ?? []), j]);
  });
  return [...groups.values()];
}
export function plan(
  data: Network,
  origin: Endpoint,
  destination: Endpoint,
  departure?: Departure,
) {
  const starts = connections(data, origin, false);
  const ends = connections(data, destination, true);
  const options: Journey[] = [];
  const transfers: Journey[] = [];
  const stations = new Map(data.stations.map((s) => [s.id, s]));
  if (typeof origin !== "string" && samePoint(origin, destination))
    return {
      starts,
      ends,
      options,
      transfers,
      best: [],
      rest: [],
      detour: false,
    };
  function check(route: Route, after: number) {
    if (!departure) return {};
    const board = shift(departure, after);
    let service = serviceAt(route, data.validity, board);
    // Walking past midnight is not a way to reach the next opening. Unless the
    // service runs by then, that night is over, as at the closest station.
    if (board.date !== departure.date && service.state !== "open") {
      const night = { date: departure.date, time: "23:59" };
      service = serviceAt(route, data.validity, night);
      if (service.state === "open")
        service = { state: "closed", covered: service.covered };
    }
    return {
      service,
      delay: service.from ? minutes(service.from) - minutes(board.time) : 0,
    };
  }
  // The longest estimated wait decides whether the second bus still runs.
  function checkBoth(
    route: Route,
    next: Route,
    walk: number,
    ride: number,
  ): Pick<Journey, "service" | "delay"> {
    const first = check(route, walk);
    if (!first.service) return {};
    const second = check(next, walk + first.delay + 15 + ride + 3);
    const [late, name] =
      order[second.service!.state] > order[first.service.state]
        ? [second.service!, next.name]
        : [first.service, route.name];
    return {
      service: {
        ...late,
        ...(late.state !== "open" && { name }),
        covered: first.service.covered && second.service!.covered,
      },
      delay: first.delay + second.delay!,
    };
  }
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
          ...check(route, walkingMinutes(start)),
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
            const ride = estimate(first, stations, 0, false).ride;
            const days = compatibleDays(
              route,
              next,
              ride,
              estimate(second, stations, 0, false).ride,
            );
            if (!departure && !days.length) continue;
            const candidate: Journey = {
              start,
              end,
              route,
              stops,
              segments: stops.length - 1,
              metres,
              time: estimate(stops, stations, metres, true),
              ...checkBoth(route, next, walkingMinutes(start), ride),
              transfer: { at, next, days },
            };
            if (!best || compare(candidate, best) < 0) best = candidate;
          }
          if (best) transfers.push(best);
        }
      }
    }
  // Reaching the bus and leaving it must beat going all the way.
  const whole = apart(data.stations, origin, destination);
  const sensible = (j: Journey) => {
    const outside = reach(j.start) + reach(j.end);
    return !outside || outside < whole;
  };
  const closest = (j: Journey) => j.start === starts[0] && j.end === ends[0];
  const [reference] = [...options, ...transfers]
    .filter((j) => closest(j) && sensible(j))
    .sort(compare);
  const runs = (j: Journey) => state(j) <= order.later;
  // A walk that only fills the wait for the first bus saves nothing, so the
  // wait counts only when the other service starts earlier.
  const worth = (j: Journey, than: Journey) =>
    midpoint(j) <= midpoint(than) - WORTH &&
    (ready(j) < ready(than) || moving(j) <= moving(than) - WORTH);
  const keep = (j: Journey) =>
    sensible(j) &&
    (closest(j) ||
      !reference ||
      (state(j) < state(reference) && !runs(reference)) ||
      (state(j) <= state(reference) && worth(j, reference)));
  const kept = options.filter(keep).sort(compare),
    changes = transfers.filter(keep).sort(compare);
  const { best, rest } = undominated([...kept, ...changes]);
  // The closest stations lead when their services run.
  const lead = best.findIndex(closest);
  if (lead > 0) best.unshift(...best.splice(lead, 1));
  // Both sides are rounded, so allow a small difference.
  const detour =
    !kept.length &&
    !changes.length &&
    !!starts.length &&
    !!ends.length &&
    reach(starts[0]) + reach(ends[0]) >= whole - 2;
  return {
    starts,
    ends,
    options: kept,
    transfers: changes,
    best,
    rest,
    detour,
  };
}
const walkingMinutes = (leg: Leg) => Math.ceil((leg.walk?.metres ?? 0) / 75);
export function range({ low, high }: Estimate) {
  return low + "–" + high + " min";
}
export function walkingTime(metres: number) {
  return metres < 75
    ? "menos de 1 min"
    : "aprox. " + Math.round(metres / 75) + " min";
}
