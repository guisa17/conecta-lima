import { limaDate, weekdayOf } from "./calendar.ts";
import type { Network, Route } from "./network";

// Lima wall-clock time. It never depends on the time zone of the device.
export type Departure = { date: string; time: string };
export type Service = {
  state: "open" | "later" | "closed" | "unknown";
  // First published time, when the service has not started yet.
  from?: string;
  // The service that is missing or starts later, in a trip with a change.
  name?: string;
  // False when the date is outside validity and the hours are a reference.
  covered: boolean;
};

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "America/Lima",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
export function limaNow(now = new Date()): Departure {
  return { date: limaDate(now), time: clock.format(now) };
}
export function minutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}
export function shift({ date, time }: Departure, add: number): Departure {
  const day = new Date(date + "T00:00:00Z");
  day.setUTCMinutes(minutes(time) + add);
  const text = day.toISOString();
  return { date: text.slice(0, 10), time: text.slice(11, 16) };
}
export function serviceAt(
  route: Pick<Route, "week" | "exceptions">,
  validity: Network["validity"],
  { date, time }: Departure,
): Service {
  const covered = validity.from <= date && date <= validity.through;
  const day =
    (covered && route.exceptions[date]) || route.week[weekdayOf(date)];
  if (!day || day.status === "unknown") return { state: "unknown", covered };
  // Windows include the start and exclude the end, as in the data contract.
  if (day.windows.some((w) => w.start <= time && time < w.end))
    return { state: "open", covered };
  const next = day.windows.find((w) => w.start > time);
  return next
    ? { state: "later", from: next.start, covered }
    : { state: "closed", covered };
}
