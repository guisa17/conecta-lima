import type { Route, Station } from "./network";

export type Estimate = {
  walk: number;
  ride: number;
  change: number;
  low: number;
  high: number;
};
export function estimate(
  stops: string[],
  stations: Map<string, Station>,
  metres: number,
  transfer: boolean,
): Estimate {
  let distance = 0;
  for (let i = 1; i < stops.length; i++) {
    const a = stations.get(stops[i - 1])!.position,
      b = stations.get(stops[i])!.position;
    distance += Math.hypot((a[0] - b[0]) * 108800, (a[1] - b[1]) * 111200);
  }
  const ride = Math.max(1, Math.round((distance * 60) / 25000));
  const walk = Math.ceil(metres / 75),
    change = transfer ? 3 : 0;
  const base = ride + walk + change;
  const buses = transfer ? 2 : 1;
  return { walk, ride, change, low: base + 5 * buses, high: base + 15 * buses };
}

function minute(s: string) {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
}
// Conservative same-day filter. These are service windows, not stop times.
export function compatibleDays(
  first: Route,
  second: Route,
  firstRide: number,
  secondRide: number,
) {
  const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  const labels = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
  return days
    .filter((day) =>
      first.week[day]?.windows.some((a) =>
        second.week[day]?.windows.some((b) => {
          const board = Math.max(
            minute(a.start) + firstRide + 8,
            minute(b.start),
          );
          return (
            board + secondRide <= minute(b.end) &&
            board <= minute(a.end) &&
            minute(a.start) + firstRide <= minute(a.end)
          );
        }),
      ),
    )
    .map((day) => labels[days.indexOf(day)]);
}
