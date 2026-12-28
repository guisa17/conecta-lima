import type { Network, Route, ServiceDay } from "./network";

const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const lima = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Lima",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const weekday = new Intl.DateTimeFormat("es-PE", {
  timeZone: "UTC",
  weekday: "short",
});
const label = new Intl.DateTimeFormat("es-PE", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
});

export function weekdayOf(date: string) {
  return weekdays[new Date(date + "T00:00:00Z").getUTCDay()];
}
export function limaDate(now = new Date()) {
  const parts = Object.fromEntries(
    lima.formatToParts(now).map((p) => [p.type, p.value]),
  );
  return parts.year + "-" + parts.month + "-" + parts.day;
}
// Follows resolveServiceDay in scripts/service-patterns.mjs, except that it
// does not judge evidence. The interface presents every schedule as unconfirmed.
export function dayOn(
  route: Pick<Route, "week" | "exceptions">,
  validity: Network["validity"],
  date: string,
): ServiceDay {
  const unknown: ServiceDay = { status: "unknown", windows: [] };
  if (date < validity.from || date > validity.through) return unknown;
  return route.exceptions[date] ?? route.week[weekdayOf(date)] ?? unknown;
}
// The published week without a claim that it applies on this date.
export function referenceDay(
  route: Pick<Route, "week">,
  date: string,
): ServiceDay {
  return route.week[weekdayOf(date)] ?? { status: "unknown", windows: [] };
}
export function specialDates(route: Pick<Route, "exceptions">, after: string) {
  return Object.entries(route.exceptions)
    .filter(([date]) => date > after)
    .sort(([a], [b]) => (a < b ? -1 : 1));
}
export function dayText({ status, windows }: ServiceDay) {
  if (status === "unavailable") return "Sin servicio";
  return windows.map((w) => w.start + " – " + w.end).join(" / ") || "Sin datos";
}
export function dateText(date: string) {
  return label.format(new Date(date + "T00:00:00Z")).replace(".", "");
}
export function weekdayText(date: string) {
  const day = weekday.format(new Date(date + "T00:00:00Z")).replace(".", "");
  return day[0].toUpperCase() + day.slice(1) + " " + dateText(date);
}
