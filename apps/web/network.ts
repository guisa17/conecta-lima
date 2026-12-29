export type Access = {
  position: [number, number];
  evidence: "tagged" | "junction";
  metres: number;
};
export type Station = {
  egress?: import("./walking").WalkingGraph;
  walking?: import("./walking").WalkingGraph;
  access: Access[];
  id: string;
  name: string;
  position: [number, number];
};
export type ServiceDay = {
  status: "scheduled" | "unavailable" | "unknown";
  windows: { start: string; end: string }[];
};
export type Route = {
  id: string;
  service: string;
  name: string;
  north: boolean;
  stops: string[];
  // One line per pair of consecutive stops, in travel order.
  path?: [number, number][][];
  week: Partial<Record<string, ServiceDay>>;
  exceptions: Record<string, ServiceDay>;
  link: string | null;
  date: string;
};
export type Network = {
  pilot: boolean;
  validity: { from: string; through: string };
  stations: Station[];
  routes: Route[];
};
// The short name on the badge.
export function code(r: Route) {
  if (r.service.startsWith("expreso-")) return "E" + r.service.slice(8);
  if (r.service.startsWith("regular-")) return r.service.slice(8).toUpperCase();
  return (
    (
      {
        lechucero: "L",
        superexpreso: "SX",
        "superexpreso-norte": "SXN",
      } as Record<string, string>
    )[r.service] ?? "M"
  );
}
export function kind({ service }: Route) {
  if (service === "lechucero") return "Nocturno";
  return /^(super)?expreso/.test(service) ? "Expresos" : "Regulares";
}
export function direct(routes: Route[], a: string, b: string) {
  return routes
    .filter(
      (r) => r.stops.includes(a) && r.stops.indexOf(b) > r.stops.indexOf(a),
    )
    .sort((p, q) => distance(p) - distance(q));
  function distance(r: Route) {
    return r.stops.indexOf(b) - r.stops.indexOf(a);
  }
}
// The line between two stops. Straight where the lane is not mapped.
export function track(
  route: Route,
  from: string,
  to: string,
  stations: Map<string, Station>,
) {
  const start = route.stops.indexOf(from);
  return route.stops
    .slice(start, route.stops.indexOf(to))
    .map(
      (id, i) =>
        route.path?.[start + i] ??
        [id, route.stops[start + i + 1]].map(
          (stop) => stations.get(stop)!.position,
        ),
    );
}
export function hours(r: Route) {
  const days = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
  const groups: { start: number; end: number; text: string }[] = [];
  ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].forEach((k, i) => {
    const text = (r.week[k]?.windows ?? [])
      .map((w) => w.start + " – " + w.end)
      .join(" / ");
    if (!text) return;
    const last = groups.at(-1);
    if (last && last.end === i - 1 && last.text === text) last.end = i;
    else groups.push({ start: i, end: i, text });
  });
  return groups.map((g) => ({
    day: days[g.start] + (g.end === g.start ? "" : " a " + days[g.end]),
    text: g.text,
  }));
}
