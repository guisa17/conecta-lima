import { useState, useRef, useMemo, useEffect, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  Clock3,
  ArrowLeftRight,
  ChevronDown,
  ChevronRight,
  Info,
  ListOrdered,
  Route as RouteIcon,
  BookOpen,
  X,
  ExternalLink,
  MapPin,
  Check,
  Map as MapIcon,
} from "lucide-react";

import { Moon, Sun } from "lucide-react";
import { useSheet, type Level } from "./useSheet";
import MapView from "./MapView";
import PointPicker from "./PointPicker";
import PlaceSearch from "./PlaceSearch";
import TripFields from "./TripFields";
import Library, { summarize } from "./Library";
import { fromDevice, metresText, nearby } from "./places";
import {
  plan,
  range,
  samePoint,
  walkingTime,
  type Endpoint,
  type Journey,
} from "./journey";
import { code, hours, kind, track, type Network, type Route } from "./network";
import { limaNow, type Departure, type Service } from "./departure";
import {
  dateText,
  dayOn,
  dayText,
  referenceDay,
  specialDates,
  weekdayText,
} from "./calendar";
import "./style.css";

function useLimaNow() {
  const [now, setNow] = useState(() => limaNow());
  useEffect(() => {
    const tick = () =>
      setNow((old) => {
        const next = limaNow();
        return next.date === old.date && next.time === old.time ? old : next;
      });
    const timer = setInterval(tick, 15000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return now;
}
function serviceText({ state, from, name }: Service) {
  const prefix = name ? name + ": " : "";
  if (state === "later") return prefix + "empieza a las " + from;
  if (state === "closed") return prefix + "sin servicio a esa hora";
  if (state === "unknown") return prefix + "sin datos para ese día";
  return "";
}
const none: [number, number][][] = [];
function App({ data }: { data: Network }) {
  const { routes, stations, pilot, validity } = data;
  const now = useLimaNow();
  // Null follows the clock.
  const [chosen, setChosen] = useState<Departure | null>(null);
  const departure = chosen ?? now;
  const today = now.date;
  const covers = (date: string) =>
    validity.from <= date && date <= validity.through;
  const consulted =
    dateText(validity.through) + " de " + validity.through.slice(0, 4);
  const [offline, setOffline] = useState(!navigator.onLine);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  // Home shows the whole network. A route shows one service or trip.
  const [view, setView] = useState<"home" | "route">("home");
  const home = view === "home";
  const [tab, setTab] = useState<"trip" | "services">("trip");
  const [route, setRoute] = useState(
    routes.find((r) => r.service === "expreso-1") ?? routes[0],
  );
  const [active, setActive] = useState("");
  const [accessIndex, setAccessIndex] = useState(0);
  const [level, setLevel] = useState<Level>(1);
  const sheet = useSheet(level, setLevel);
  const expanded = level === 2 && sheet.mobile;
  function expand(value: boolean) {
    setLevel(value ? 2 : 1);
  }
  const [dark, setDark] = useState(
    () => matchMedia("(prefers-color-scheme: dark)").matches,
  );
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setDark(media.matches);
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", dark ? "#101b20" : "#f5f6f5");
  }, [dark]);
  const [schedule, showSchedule] = useState(false);
  const [modal, open] = useState("");
  const [a, from] = useState<Endpoint>(""),
    [b, to] = useState<Endpoint>("");
  // The end that the next tap on the map fills.
  const [target, setTarget] = useState<0 | 1>(0);
  const [journey, setJourney] = useState<Journey>();
  const [leave, setLeave] = useState<Departure>();
  const [located, setLocated] = useState(false);
  // Drop the remote map as soon as the device location is in use.
  const nearDevice = fromDevice(a) || fromDevice(b);
  const shownDate = leave?.date ?? today;
  const [leg, setLeg] = useState<"start" | "end">();
  const [trip, setTrip] = useState<string[]>([]);

  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const stationsById = useMemo(
    () => new Map(stations.map((s) => [s.id, s])),
    [stations],
  );
  const name = (id: string) => stationsById.get(id)!.name;
  const points = useMemo(
    () => route.stops.map((id) => stationsById.get(id)!),
    [route],
  );
  const variants = routes.filter((r) => r.service === route.service);
  const services = useMemo(() => summarize(data, now), [data, now]);
  const running = services.filter((s) => s.state === "open").length;
  // One direction of each all-stop service draws every lane once.
  const lanes = useMemo(
    () =>
      services
        .map(({ variants }) => variants[0])
        .filter((r) => kind(r) === "Regulares"),
    [data],
  );
  const lines = useMemo(
    () =>
      lanes.map((r) =>
        track(r, r.stops[0], r.stops.at(-1)!, stationsById).flat(),
      ),
    [lanes, stationsById],
  );
  const { best, rest, starts, ends } = useMemo(
    () => plan(data, a, b, departure),
    [data, a, b, departure.date, departure.time],
  );
  const gaps = [
    { value: a, end: false, legs: starts },
    { value: b, end: true, legs: ends },
  ].flatMap(({ value, end, legs }) =>
    typeof value === "string" || legs.length ? [] : [{ value, end }],
  );
  const withWalk = typeof a !== "string" || typeof b !== "string";
  const start = trip[0] ?? route.stops[0],
    end = trip[1] ?? route.stops.at(-1)!;
  const transfer = journey?.transfer;
  const visible = useMemo(
    () =>
      journey
        ? journey.stops.map((id) => stationsById.get(id)!)
        : points.slice(
            route.stops.indexOf(start),
            route.stops.indexOf(end) + 1,
          ),
    [points, start, end, route, journey, stationsById],
  );
  const line = useMemo(() => {
    if (!transfer) return track(route, start, end, stationsById);
    return [
      ...track(route, start, transfer.at, stationsById),
      ...track(transfer.next, transfer.at, end, stationsById),
    ];
  }, [route, start, end, transfer, stationsById]);
  const times = hours(route);
  // On a phone the visible map always belongs to the planner.
  useEffect(() => {
    if (home && sheet.mobile && level < 2) setTab("trip");
  }, [home, sheet.mobile, level]);
  const scrolled = useRef(0);
  useEffect(() => {
    // The back gesture of the phone returns to the list, as the button does.
    const back = () => {
      setView("home");
      setLevel(2);
      setActive("");
      setLeg(undefined);
      showSchedule(false);
      open("");
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  useLayoutEffect(() => {
    list.current?.scrollTo(0, home ? scrolled.current : 0);
  }, [home]);
  function setEnd(end: 0 | 1, value: Endpoint) {
    (end ? to : from)(value);
    scrolled.current = 0;
    if (!value) setTarget(end);
    else if (end ? a : b) {
      setTarget(1);
      expand(true);
    } else setTarget(end ? 0 : 1);
  }
  function tapStation(id: string) {
    setTab("trip");
    if (id === a) setEnd(0, "");
    else if (id === b) setEnd(1, "");
    else setEnd(target, id);
  }
  function choose(r: Route, result?: Journey) {
    if (home) {
      scrolled.current = list.current?.scrollTop ?? 0;
      history.pushState(null, "");
      setView("route");
    }
    const segment = result
      ? [result.start.station.id, result.end.station.id]
      : [];
    setJourney(result);
    setLeave(result && departure);
    setLocated(!!result && (fromDevice(a) || fromDevice(b)));
    setLeg(undefined);
    setRoute(r);
    setTrip(segment);
    setActive("");
    open("");
    showSchedule(false);
    expand(false);
  }
  function focus(id: string) {
    setLeg(undefined);
    setAccessIndex(0);
    setActive(id);
    expand(false);
    showSchedule(false);
  }
  useEffect(() => {
    if (
      active &&
      !schedule &&
      (expanded || window.matchMedia("(min-width: 761px)").matches)
    )
      document
        .getElementById("stop-" + active)
        ?.scrollIntoView({ block: "nearest" });
  }, [active, schedule, expanded]);
  useEffect(() => {
    if (modal) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
  }, [modal]);
  const dates = (r: Route) => (
    <>
      <p className="today">
        {shownDate === today ? "Hoy" : weekdayText(shownDate)}
        {!covers(shownDate) && " · Referencia"}
        <b>
          {dayText(
            covers(shownDate)
              ? dayOn(r, validity, shownDate)
              : referenceDay(r, shownDate),
          )}
        </b>
      </p>
      {specialDates(r, shownDate).map(([date, day]) => (
        <p key={date}>
          {weekdayText(date)}
          <b>{dayText(day)}</b>
        </p>
      ))}
    </>
  );
  const row = (r: Route, result?: Journey) => (
    <button
      className="row"
      key={[
        r.id,
        result?.transfer?.next.id,
        result?.start.station.id,
        result?.end.station.id,
      ].join("/")}
      onClick={() => choose(r, result)}
    >
      <span className="bus">{code(r)}</span>
      <span>
        <b>
          {r.name}
          {result?.transfer && " → " + result.transfer.next.name}
        </b>
        {result && (
          <span className="duration">
            ≈ {range(result.time)} ·{" "}
            {result.transfer
              ? "Cambio en " + name(result.transfer.at)
              : "Directo"}
          </span>
        )}
        {result && withWalk && (
          <small>
            {result.start.station.name} → {result.end.station.name} ·{" "}
            {Math.round(result.metres)} m a pie
          </small>
        )}
        <small>
          {result?.transfer
            ? result.segments + " tramos"
            : result
              ? result.segments +
                " tramos · " +
                (hours(r)
                  .map((t) => t.day + " " + t.text)
                  .join(" · ") || "Sin horario")
              : name(r.stops[0]) + " → " + name(r.stops.at(-1)!)}
        </small>
        {result?.service && result.service.state !== "open" && (
          <small className="suspended">{serviceText(result.service)}</small>
        )}
      </span>
      {r.id === route.id && !result ? <Check /> : <ChevronRight />}
    </button>
  );
  const walkRow = (part: "start" | "end") => {
    const item = journey?.[part];
    if (!item?.walk) return null;
    const w = item.walk;
    return (
      <button
        className="walk-leg"
        aria-pressed={leg === part}
        onClick={() => {
          focus("");
          setLeg(part === leg ? undefined : part);
        }}
      >
        <MapPin size={19} />
        <span>
          <b>
            {part === "start"
              ? "Origen → " + item.station.name
              : item.station.name + " → Destino"}
          </b>
          <small>
            {Math.round(w.metres)} m a pie · {walkingTime(w.metres)} ·{" "}
            {part === "start" ? "Acceso" : "Salida"} {w.index + 1} por confirmar
          </small>
          {w.adjustment >= 1 && (
            <small>Punto ajustado {Math.round(w.adjustment)} m</small>
          )}
        </span>
        <ChevronRight size={16} />
      </button>
    );
  };
  return (
    <>
      <main
        className={expanded ? "expanded" : ""}
        data-level={level}
        style={{ "--cover": sheet.cover + "px" } as React.CSSProperties}
      >
        <div className="tools">
          {home ? (
            <div className="plan brand">
              <img src="./conecta.svg" alt="" width="28" height="28" />
              <span>
                Conecta Lima
                <small>
                  {offline ? "Sin conexión · Datos locales" : "Metropolitano"}
                </small>
              </span>
            </div>
          ) : (
            <button className="plan" onClick={() => history.back()}>
              <ArrowLeft size={21} />
              <span>
                {tab === "trip" ? "Opciones de viaje" : "Todos los servicios"}
                {offline && <small>Sin conexión · Datos locales</small>}
              </span>
            </button>
          )}
          <button
            className="theme"
            aria-label={dark ? "Modo claro" : "Modo oscuro"}
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <button
            className="info"
            aria-label="Información del mapa"
            onClick={() => open("Sobre el mapa")}
          >
            <Info size={20} />
          </button>
        </div>
        <div inert={expanded} className="mapFrame">
          <MapView
            network={
              home
                ? {
                    lines,
                    ends: [a, b],
                    target,
                    major: lanes.flatMap((r) => [r.stops[0], r.stops.at(-1)!]),
                    pick: tapStation,
                  }
                : undefined
            }
            journey={home ? undefined : journey}
            leg={home ? undefined : leg}
            points={home ? stations : visible}
            line={home ? none : line}
            active={active}
            accessIndex={accessIndex}
            nextAccess={setAccessIndex}
            select={focus}
            pilot={pilot}
            consulted={dateText(route.date)}
            remote={pilot && !nearDevice && (home || !located)}
            cover={sheet.cover}
          />
        </div>
        <aside
          ref={sheet.ref}
          aria-label={
            home ? "Planificador y servicios" : "Detalles del servicio"
          }
        >
          <button
            className="handle"
            {...sheet.handle}
            aria-label={expanded ? "Mostrar mapa" : "Ampliar panel"}
            aria-expanded={expanded}
          >
            <i />
          </button>
          <div
            className="summary"
            {...sheet.summary(() => {
              if (!home && !trip.length && variants.length === 2)
                choose(variants.find((r) => r !== route)!);
            })}
          >
            {home ? (
              tab === "trip" ? (
                <TripFields
                  ends={[a, b]}
                  target={target}
                  stations={stationsById}
                  search={(end) =>
                    open(end ? "Buscar destino" : "Buscar origen")
                  }
                  clear={(end) => setEnd(end, "")}
                  swap={() => {
                    from(b);
                    to(a);
                    setTarget(b ? 1 : 0);
                  }}
                />
              ) : (
                <div className="destination heading">
                  <strong>Servicios</strong>
                  <span className="origin">
                    {services.length} servicios · {running || "ninguno"}{" "}
                    {running > 1 ? "operan" : "opera"} ahora
                  </span>
                </div>
              )
            ) : (
              <>
                <button
                  className="picker"
                  aria-label={
                    (journey
                      ? "Cambiar viaje, actual "
                      : "Cambiar servicio, actual ") + route.name
                  }
                  onClick={() => history.back()}
                >
                  <span className="destination" key={route.id + end}>
                    <span className="service">
                      {transfer
                        ? code(route) + " → " + code(transfer.next)
                        : pilot
                          ? route.name
                          : route.name + " · Datos ficticios"}{" "}
                      <ChevronDown size={16} />
                    </span>
                    <strong>{name(end)}</strong>
                    <span className="origin">
                      {journey
                        ? "≈ " + range(journey.time) + " · "
                        : "Desde " + name(start) + " · "}
                      {transfer
                        ? "Cambio en " + name(transfer.at)
                        : trip.length
                          ? "Bus a " + name(route.stops.at(-1)!)
                          : route.north
                            ? "Hacia el norte"
                            : "Hacia el sur"}
                    </span>
                  </span>
                </button>
                <div className="ends">
                  {trip.length ? (
                    <button className="full" onClick={() => choose(route)}>
                      Ver todo
                    </button>
                  ) : variants.length > 1 ? (
                    <button
                      aria-label="Cambiar sentido"
                      onClick={() =>
                        variants.length === 2
                          ? choose(variants.find((r) => r !== route)!)
                          : open("Elegir recorrido")
                      }
                    >
                      <ArrowLeftRight size={19} />
                    </button>
                  ) : (
                    <small>Sentido único</small>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="tabs" inert={sheet.mobile && level === 0}>
            {home ? (
              <>
                <button
                  aria-pressed={tab === "trip"}
                  onClick={() => {
                    setTab("trip");
                    list.current?.scrollTo(0, 0);
                    // Without both ends the map is the way forward.
                    expand(!!a && !!b && (tab !== "trip" || !expanded));
                  }}
                >
                  <RouteIcon size={18} />
                  {a && b ? "Opciones" : "Viajar"}
                </button>
                <button
                  aria-pressed={tab === "services"}
                  onClick={() => {
                    setTab("services");
                    list.current?.scrollTo(0, 0);
                    expand(true);
                  }}
                >
                  <BookOpen size={18} />
                  Servicios
                </button>
              </>
            ) : (
              <>
                <button
                  aria-pressed={!schedule}
                  onClick={() => {
                    showSchedule(false);
                    expand(true);
                  }}
                >
                  <ListOrdered size={19} />
                  {journey &&
                  (transfer || journey.start.walk || journey.end.walk)
                    ? "Itinerario"
                    : visible.length + " paradas"}
                </button>
                <button
                  aria-pressed={schedule}
                  onClick={() => {
                    showSchedule(true);
                    expand(true);
                  }}
                >
                  <Clock3 size={18} />
                  Horarios
                </button>
              </>
            )}
          </div>

          <div className="content" ref={list} inert={sheet.mobile && !expanded}>
            {home && tab === "services" ? (
              <Library
                data={data}
                now={now}
                consulted={consulted}
                choose={choose}
              />
            ) : home ? (
              <div className="options">
                {!a || !b ? (
                  <>
                    <p>
                      <b>Toca dos estaciones en el mapa:</b> primero de dónde
                      sales y luego a dónde vas.
                    </p>
                    <p>
                      También puedes tocar los campos de arriba para buscar un
                      lugar o una calle, o usar tu ubicación. Así se incluye la
                      caminata.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="departure">
                      <label>
                        Salida · hora de Lima
                        <input
                          type="datetime-local"
                          value={departure.date + "T" + departure.time}
                          onChange={(e) => {
                            const [date, time] = e.target.value.split("T");
                            setChosen(
                              time ? { date, time: time.slice(0, 5) } : null,
                            );
                          }}
                        />
                      </label>
                      <button
                        aria-pressed={!chosen}
                        onClick={() => setChosen(null)}
                      >
                        Ahora
                      </button>
                    </div>
                    {gaps.map(({ value, end }) => (
                      <section className="gap" role="status" key={String(end)}>
                        <p>
                          <b>
                            {Array.isArray(value)
                              ? "El punto elegido"
                              : value.label}
                          </b>{" "}
                          queda fuera de la cobertura peatonal. No hay una
                          caminata registrada {end ? "desde" : "hasta"} una
                          estación. Puedes usar una cercana, en línea recta:
                        </p>
                        {nearby(
                          stations,
                          Array.isArray(value) ? value : value.position,
                        ).map(({ station, metres }) => (
                          <button
                            key={station.id}
                            onClick={() => setEnd(end ? 1 : 0, station.id)}
                          >
                            {station.name} · {metresText(metres)}
                          </button>
                        ))}
                      </section>
                    ))}
                    {gaps.length ? null : samePoint(a, b) ? (
                      <p>Elige un origen y un destino distintos.</p>
                    ) : best.length || rest.length ? (
                      <>
                        <p>
                          {!covers(departure.date) &&
                            "Horario publicado, consultado el " +
                              consulted +
                              ". Puede haber cambiado para el " +
                              weekdayText(departure.date).toLowerCase() +
                              ". "}
                          Incluye 5–15 min de espera por bus. Horarios por
                          confirmar.
                        </p>
                        <h3>
                          {best.length
                            ? "Mejores opciones"
                            : "Ningún servicio publica horario a esa hora"}
                        </h3>
                        {best.map((result) => row(result.route, result))}
                        {rest.length > 0 && (
                          <details className="more">
                            <summary>
                              {rest.length === 1
                                ? "Ver 1 opción más"
                                : "Ver " + rest.length + " opciones más"}
                            </summary>
                            {rest.map((result) => row(result.route, result))}
                          </details>
                        )}
                      </>
                    ) : (
                      <p>
                        Sin ruta directa ni con un transbordo compatible en este
                        sentido.
                      </p>
                    )}
                  </>
                )}
              </div>
            ) : schedule ? (
              <div className="hours">
                <h2>Horario publicado</h2>
                {transfer && (
                  <p>
                    {transfer.days.length > 0 &&
                      "Coinciden " + transfer.days.join(" · ") + ". "}
                    Confirma el cambio en {name(transfer.at)}.
                  </p>
                )}
                {transfer && (
                  <strong>
                    {route.name} hacia {name(route.stops.at(-1)!)}
                  </strong>
                )}
                {dates(route)}
                {times.map((t) => (
                  <p key={t.day}>
                    {t.day}
                    <b>{t.text}</b>
                  </p>
                ))}
                {!times.length && <p>Horario pendiente</p>}
                {transfer && (
                  <>
                    <strong>
                      {transfer.next.name} hacia{" "}
                      {name(transfer.next.stops.at(-1)!)}
                    </strong>
                    {dates(transfer.next)}
                    {hours(transfer.next).map((t) => (
                      <p key={t.day}>
                        {t.day}
                        <b>{t.text}</b>
                      </p>
                    ))}
                    {transfer.next.link && (
                      <a
                        href={transfer.next.link}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Ficha de {transfer.next.name}
                      </a>
                    )}
                  </>
                )}
                {!covers(shownDate) && (
                  <p>
                    Horario publicado, consultado el {consulted}. Puede haber
                    cambiado para {shownDate === today ? "hoy" : "esa fecha"}.
                    Confírmalo antes de viajar.
                  </p>
                )}
                <p>
                  Hora de Lima. Las franjas corresponden al servicio, no a la
                  llegada a cada estación. Los feriados pueden variar.
                </p>
                {route.service === "lechucero" && (
                  <p>
                    Viernes y sábados por la noche, hasta las 04:00 del día
                    siguiente.
                  </p>
                )}
                {route.link && (
                  <a href={route.link} target="_blank" rel="noreferrer">
                    {transfer
                      ? "Ficha de " + route.name
                      : "Ver ficha de la ATU"}{" "}
                    <ExternalLink size={15} />
                  </a>
                )}
              </div>
            ) : (
              <>
                {journey && (
                  <details className="estimate">
                    <summary>Tiempo estimado · {range(journey.time)}</summary>
                    {leave && (
                      <p>
                        Salida {weekdayText(leave.date)}, {leave.time}.{" "}
                        {journey.service && serviceText(journey.service)}
                        {!journey.service?.covered &&
                          " Horario de referencia, por confirmar para esa fecha."}
                      </p>
                    )}
                    <p>
                      {journey.time.walk} min a pie · {journey.time.ride} min en
                      bus ·{" "}
                      {transfer
                        ? "10–30 min de espera y 3 min de cambio"
                        : "5–15 min de espera"}
                      .
                    </p>
                    <p>
                      Supuestos del piloto a 25 km/h entre paradas y 75 m/min a
                      pie. Las esperas son orientativas. No incluye colas ni
                      demoras en los accesos.
                    </p>
                  </details>
                )}
                {walkRow("start")}
                {journey && (
                  <p className="ride-label">
                    {route.name} hacia {name(route.stops.at(-1)!)} ·{" "}
                    {transfer
                      ? "baja en " + name(transfer.at)
                      : visible.length + " paradas"}
                  </p>
                )}
                {visible.map(({ id, name }, i) => (
                  <button
                    key={id}
                    id={"stop-" + id}
                    className={
                      "stop " +
                      (i === 0
                        ? "first"
                        : i === visible.length - 1
                          ? "last"
                          : "")
                    }
                    aria-pressed={active === id}
                    onClick={() => focus(id)}
                  >
                    <i />
                    <span>
                      {name}
                      {transfer?.at === id && (
                        <small className="change-label">
                          Cambia a {transfer.next.name} hacia{" "}
                          {stationsById.get(transfer.next.stops.at(-1)!)!.name}.
                          Confirma el andén.
                        </small>
                      )}
                    </span>
                    {i === 0 ? (
                      <small>{journey ? "Sube" : "Inicio"}</small>
                    ) : i === visible.length - 1 ? (
                      <small>{journey ? "Baja" : "Destino"}</small>
                    ) : null}
                    <ChevronRight size={16} />
                  </button>
                ))}
                {walkRow("end")}
                {route.north && route.service === "expreso-1" && (
                  <p>
                    Embarque de Canaval y Moreyra por confirmar en relación con
                    Andrés Reyes.
                  </p>
                )}
              </>
            )}
          </div>
          <button
            className="note"
            inert={sheet.mobile && !expanded}
            onClick={() => open("Sobre el mapa")}
          >
            <Info size={16} />
            {pilot
              ? "Recorrido aproximado · Datos de la ATU"
              : "Prototipo con datos ficticios"}
            <ChevronRight size={15} />
          </button>
          <button className="back" onClick={() => expand(false)}>
            <MapIcon size={17} />
            Volver al mapa
          </button>
        </aside>
        {active && !expanded && !stationsById.get(active)?.access.length && (
          <button className="selection" onClick={() => focus("")}>
            <MapPin size={17} />
            {name(active)}
            <X size={16} />
          </button>
        )}
      </main>
      <dialog
        ref={dialog}
        aria-labelledby="title"
        onCancel={() => open("")}
        onClick={(e) => {
          if (e.target === dialog.current) open("");
        }}
      >
        <article>
          <div className="title">
            <h2 id="title">
              {modal === "Sobre el mapa" ? "Conecta Lima" : modal}
            </h2>
            <button aria-label="Cerrar" onClick={() => open("")}>
              <X />
            </button>
          </div>
          {modal === "Elegir recorrido" && variants.map((r) => row(r))}
          {(modal === "Marcar origen" || modal === "Marcar destino") && (
            <PointPicker
              data={data}
              value={modal === "Marcar origen" ? a : b}
              exit={modal === "Marcar destino"}
              cancel={() => open("")}
              save={(pos) => {
                open("");
                setEnd(modal === "Marcar origen" ? 0 : 1, pos);
              }}
            />
          )}
          {(modal === "Buscar origen" || modal === "Buscar destino") && (
            <PlaceSearch
              stations={stations}
              cancel={() => open("")}
              save={(value) => {
                open("");
                setEnd(modal === "Buscar origen" ? 0 : 1, value);
              }}
              mark={
                stations.some(
                  (s) =>
                    (modal === "Buscar origen" ? s.walking : s.egress)?.edges
                      .length,
                )
                  ? () =>
                      open(
                        modal === "Buscar origen"
                          ? "Marcar origen"
                          : "Marcar destino",
                      )
                  : undefined
              }
            />
          )}
          {modal === "Sobre el mapa" && (
            <>
              <p>
                {pilot ? (
                  <>
                    <b>Proyecto independiente, no oficial de la ATU.</b> Usa
                    fichas del portal QR de la ATU consultadas el{" "}
                    {dateText(route.date)} de {route.date.slice(0, 4)}. Los
                    horarios están por confirmar.
                  </>
                ) : (
                  "Ejemplo con datos ficticios."
                )}{" "}
                Sin información en tiempo real.
              </p>
              <p>
                La caminata usa caminos registrados, puede incluir escaleras y
                estima 75 m por minuto. Comprueba los cruces y el acceso. La
                línea del bus sigue la vía registrada en OpenStreetMap y puede
                diferir del recorrido real. Al elegir una parada puedes ver
                posibles accesos peatonales. Son puntos aproximados. La
                apertura, la accesibilidad y el andén están por confirmar.
                Algunos sentidos se deducen de una ficha compartida.
              </p>
              {route.link && (
                <a href={route.link} target="_blank" rel="noreferrer">
                  Consultar ficha de la ATU <ExternalLink size={16} />
                </a>
              )}
            </>
          )}
        </article>
      </dialog>
    </>
  );
}
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker
    .register("sw.js")
    .then(({ waiting }) => {
      // A version downloaded earlier. Switch now, before the trip starts.
      if (!waiting || !navigator.serviceWorker.controller) return;
      navigator.serviceWorker.addEventListener(
        "controllerchange",
        () => location.reload(),
        { once: true },
      );
      waiting.postMessage("activate");
    })
    .catch(() => console.warn("Caché local no disponible"));
const root = createRoot(document.getElementById("root")!);
fetch("network.json")
  .then((res) => res.json())
  .then((data) => root.render(<App data={data} />))
  .catch(() =>
    root.render(
      <p>
        No se pudo cargar la red.{" "}
        <button onClick={() => location.reload()}>Reintentar</button>
      </p>,
    ),
  );
