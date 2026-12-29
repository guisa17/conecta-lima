import { useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import { dayOn, dayText, referenceDay } from "./calendar";
import { serviceAt, type Departure } from "./departure";
import { code, kind, type Network, type Route } from "./network";
import { fold } from "./places";

const rank = { open: 0, later: 1, unknown: 2, closed: 3 };
// The direction that runs now, or the one that starts next, speaks for both.
export function summarize(data: Network, now: Departure) {
  const services = new Map<string, Route[]>();
  for (const route of data.routes)
    services.set(route.service, [
      ...(services.get(route.service) ?? []),
      route,
    ]);
  return [...services.values()].map((variants) => {
    const states = variants.map((route) => ({
      route,
      ...serviceAt(route, data.validity, now),
    }));
    const [first] = [...states].sort(
      (a, b) =>
        rank[a.state] - rank[b.state] ||
        (a.from ?? "").localeCompare(b.from ?? ""),
    );
    return {
      ...first,
      variants,
      partial: first.state === "open" && states.some((s) => s.state !== "open"),
    };
  });
}

export default function Library({
  data,
  now,
  consulted,
  choose,
}: {
  data: Network;
  now: Departure;
  consulted: string;
  choose: (route: Route) => void;
}) {
  const [query, setQuery] = useState("");
  const names = new Map(data.stations.map((s) => [s.id, s.name]));
  const wanted = fold(query);
  const all = summarize(data, now);
  const shown = all.filter(
    ({ variants: [route, ...others] }) =>
      [route.name, code(route)].some((text) => fold(text).includes(wanted)) ||
      [route, ...others].some((r) =>
        r.stops.some((id) => fold(names.get(id)!).includes(wanted)),
      ),
  );
  const covered =
    data.validity.from <= now.date && now.date <= data.validity.through;
  return (
    <div className="library">
      <label className="search">
        <Search size={19} />
        <input
          type="search"
          placeholder="Servicio o estación"
          aria-label="Buscar servicio o estación"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {!covered && (
        <p className="hint">
          Según el horario publicado, consultado el {consulted}. Confírmalo
          antes de viajar.
        </p>
      )}
      {(["Regulares", "Expresos", "Nocturno"] as const).map((group) => {
        const rows = shown.filter(({ route }) => kind(route) === group);
        if (!rows.length) return null;
        return (
          <section key={group}>
            <h3>{group}</h3>
            {rows.map(({ route, variants, state, from, partial }) => {
              const day = covered
                ? dayOn(route, data.validity, now.date)
                : referenceDay(route, now.date);
              const end = names.get(route.stops.at(-1)!);
              return (
                <button
                  key={route.service}
                  className="row"
                  onClick={() => choose(route)}
                >
                  <span className={"badge " + group.toLowerCase()}>
                    {code(route)}
                  </span>
                  <span>
                    <b>{route.name}</b>
                    <small>
                      {names.get(route.stops[0])}{" "}
                      {variants.length > 1 ? "⇄" : "→"} {end}
                    </small>
                    <small className={"state " + state}>
                      {state === "open"
                        ? "Opera ahora" + (partial ? " hacia " + end : "")
                        : state === "later"
                          ? "Empieza a las " + from
                          : state === "closed"
                            ? "Sin servicio a esta hora"
                            : "Sin datos para hoy"}
                      {(state === "open" || state === "later") && (
                        <span> · Hoy {dayText(day)}</span>
                      )}
                    </small>
                  </span>
                  <ChevronRight size={18} />
                </button>
              );
            })}
          </section>
        );
      })}
      {!shown.length && <p>Sin coincidencias. Prueba con otro nombre.</p>}
    </div>
  );
}
