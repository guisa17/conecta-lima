import { useState, useRef, useMemo, useEffect, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  ArrowUpDown,
  BusFront,
  ChevronRight,
  ExternalLink,
  Footprints,
  Info,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Moon,
  Search,
  Sun,
  X,
} from "lucide-react";
import { useSheet, type Level } from "./useSheet";
import MapView from "./MapView";
import PointPicker from "./PointPicker";
import PlaceSearch from "./PlaceSearch";
import TripFields from "./TripFields";
import Library, { summarize } from "./Library";
import StationList, { type Near } from "./StationList";
import Badge from "./Badge";
import { fromDevice, locate, metresText, nearby, type Spot } from "./places";
import {
  apart,
  connections,
  interchangeable,
  far,
  onFoot,
  partial,
  plan,
  range,
  samePoint,
  walkingTime,
  type Endpoint,
  type Journey,
} from "./journey";
import {
  corridor,
  hours,
  kind,
  track,
  type Network,
  type Route,
  type Station,
} from "./network";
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
const ignore = () => {};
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
  // Home shares the screen between the map and the list.
  const sheet = useSheet(level, setLevel, home ? 0.46 : 0);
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
      ?.setAttribute("content", dark ? "#1f2023" : "#ffffff");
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
  // The device position, to list the stations around it.
  const [here, setHere] = useState<Spot>();
  const [locating, setLocating] = useState(false);
  const [problem, setProblem] = useState("");
  // Drop the remote map as soon as the device location is in use.
  const nearDevice = !!here || fromDevice(a) || fromDevice(b);
  // Other second buses that serve the chosen trip equally well.
  const [others, setOthers] = useState<Journey[]>([]);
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
  const { best, rest, starts, ends, detour } = useMemo(
    () => plan(data, a, b, departure),
    [data, a, b, departure.date, departure.time],
  );
  const gaps = [
    { value: a, end: false, legs: starts },
    { value: b, end: true, legs: ends },
  ].flatMap(({ value, end, legs }) =>
    typeof value === "string" || legs.length ? [] : [{ value, end }],
  );
  // Ends too far to walk, each with its closest station.
  const distant = [starts[0], ends[0]].flatMap((leg, end) =>
    leg && far(leg) ? [{ leg, end: !!end }] : [],
  );
  const labelOf = (value: Endpoint) =>
    typeof value === "object" && "label" in value
      ? value.label
      : "El punto elegido";
  const groups = useMemo(
    () => ({
      best: interchangeable(best),
      rest: interchangeable(rest),
    }),
    [best, rest],
  );
  // Compare at least three trips when their services run at that time.
  const spare = groups.rest
    .filter(([j]) => best.length && j.service?.state === "open")
    .slice(0, Math.max(0, 3 - groups.best.length));
  const more = groups.rest.filter((group) => !spare.includes(group));
  const rows = useMemo(() => corridor(data), [data]);
  const near = useMemo((): Near[] => {
    if (!here) return [];
    const walks = connections(data, here, false);
    return nearby(stations, here.position, 4)
      .map((item) => ({
        ...item,
        walk: walks.find((w) => w.station === item.station)?.walk,
      }))
      .sort(
        (a, b) =>
          (a.walk?.metres ?? Infinity) - (b.walk?.metres ?? Infinity) ||
          a.metres - b.metres,
      );
  }, [here, stations]);
  const viaClosest = (j: Journey) =>
    j.start.station === starts[0]?.station &&
    j.end.station === ends[0]?.station;
  const nearest = best.some(viaClosest);
  // Too close for a bus.
  const whole = a && b ? apart(stations, a, b) : Infinity;
  const tooClose =
    !gaps.length &&
    !samePoint(a, b) &&
    !best.length &&
    !rest.length &&
    whole < 2000;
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
  const lineOf = (r: Route, from: string, to: string, j?: Journey) =>
    j?.transfer
      ? [
          ...track(r, from, j.transfer.at, stationsById),
          ...track(j.transfer.next, j.transfer.at, to, stationsById),
        ]
      : track(r, from, to, stationsById);
  const line = useMemo(
    () => lineOf(route, start, end, journey),
    [route, start, end, journey, stationsById],
  );
  // With both ends, home previews the first option on the map.
  const first = home && a && b && !gaps.length ? best[0] : undefined;
  const preview = useMemo(
    () =>
      first && {
        journey: first,
        points: first.stops.map((id) => stationsById.get(id)!),
        line: lineOf(first.route, first.stops[0], first.stops.at(-1)!, first),
      },
    [first, stationsById],
  );
  const times = hours(route);
  const scrolled = useRef(0);
  useEffect(() => {
    // The back gesture of the phone returns to the list, as the button does.
    const back = ({ state }: PopStateEvent) => {
      setView(state?.view ?? "home");
      setTab(state?.tab ?? "trip");
      setLevel(state?.tab === "services" && !state.view ? 2 : 1);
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
    list.current?.scrollTo(0, 0);
    const other = end ? a : b;
    setTarget(value && !other ? (end ? 0 : 1) : value ? 1 : end);
    // Both ends show the trip on the map with its options below.
    if (value && other) setLevel(1);
  }
  function pickStation(value: string | Spot) {
    if (value === a) setEnd(0, "");
    else setEnd(target, value);
  }
  function showNear() {
    if (here) return setHere(undefined);
    setProblem("");
    setLocating(true);
    locate()
      .then(
        (spot) => {
          setHere(spot);
          list.current?.scrollTo(0, 0);
        },
        (message: string) => setProblem(message),
      )
      .finally(() => setLocating(false));
  }
  function openServices() {
    history.pushState({ tab: "services" }, "");
    scrolled.current = 0;
    setTab("services");
    list.current?.scrollTo(0, 0);
    expand(true);
  }
  function choose(r: Route, result?: Journey, group: Journey[] = []) {
    if (home) {
      scrolled.current = list.current?.scrollTop ?? 0;
      history.pushState({ view: "route", tab }, "");
      setView("route");
    }
    const segment = result
      ? [result.start.station.id, result.end.station.id]
      : [];
    setJourney(result);
    setOthers(group);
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
      dialog.current?.querySelector<HTMLElement>("input[type=search]")?.focus();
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
  const between = (segments: number) =>
    segments < 2
      ? "sin paradas intermedias"
      : segments === 2
        ? "1 parada intermedia"
        : segments - 1 + " paradas intermedias";
  const row = (r: Route) => (
    <button className="row" key={r.id} onClick={() => choose(r)}>
      <Badge route={r} />
      <span>
        <b>
          {name(r.stops[0])} → {name(r.stops.at(-1)!)}
        </b>
        <small>{r.stops.length} paradas</small>
      </span>
      <ChevronRight size={18} />
    </button>
  );
  const badges = (j: Journey) => (
    <span className="badges">
      <Badge route={j.route} />
      {j.transfer && (
        <>
          <ChevronRight size={14} />
          <Badge route={j.transfer.next} />
        </>
      )}
    </span>
  );
  const option = (group: Journey[]) => {
    const [j] = group;
    const { transfer } = j;
    return (
      <button
        className={"row option" + (j === first ? " shown" : "")}
        key={[
          j.route.id,
          transfer?.next.id,
          j.start.station.id,
          j.end.station.id,
        ].join("/")}
        onClick={() => choose(j.route, j, group)}
      >
        <span>
          <span className="lead">
            <b className="duration">
              {range(j.time)}
              {partial(j) && " + caminata"}
              {(far(j.start) || far(j.end)) && " + tramo aparte"}
            </b>
            {badges(j)}
          </span>
          <span>
            {j.route.name}
            {transfer
              ? " y " + transfer.next.name
              : " directo, " + between(j.segments)}
          </span>
          {transfer && (
            <small>
              Cambio en {name(transfer.at)}
              {group.length > 1 &&
                ". También sirve" +
                  (group.length > 2 ? "n " : " ") +
                  group
                    .slice(1)
                    .map((g) => g.transfer!.next.name)
                    .join(", ")}
            </small>
          )}
          {withWalk && (
            <small>
              {j.start.station.name} → {j.end.station.name}
              {onFoot(j) > 0 &&
                " · " + metresText(Math.round(onFoot(j))) + " a pie"}
              {partial(j) && ", en parte en línea recta"}
            </small>
          )}
          {nearest && !viaClosest(j) && (
            <small className="faster">
              Caminas más, pero llegas antes que por la estación más cercana
            </small>
          )}
          {j.service && j.service.state !== "open" && (
            <small className="suspended">{serviceText(j.service)}</small>
          )}
        </span>
        <ChevronRight size={18} />
      </button>
    );
  };
  const stop = ({ id, name: label }: Station, className = "", note = "") => (
    <button
      key={id}
      id={"stop-" + id}
      className={"stop " + className}
      aria-pressed={active === id}
      onClick={() => focus(id)}
    >
      <i />
      <span>
        {label}
        {transfer?.at === id && (
          <small className="change-label">
            Cambia a {transfer.next.name} hacia{" "}
            {name(transfer.next.stops.at(-1)!)}. Confirma el andén.
          </small>
        )}
      </span>
      {note && <small>{note}</small>}
    </button>
  );
  // One bus of the trip, with the stops in between folded.
  const ride = (r: Route, ids: string[]) => {
    const middle = ids.slice(1, -1);
    const title = (
      <>
        <Badge route={r} />
        <span>
          {r.name} hacia {name(r.stops.at(-1)!)}
          <small>
            {between(ids.length - 1)}
            {!transfer && " · " + journey!.time.ride + " min en bus"}
          </small>
        </span>
      </>
    );
    return middle.length ? (
      <details className="ride">
        <summary>{title}</summary>
        {middle.map((id) => stop(stationsById.get(id)!))}
      </details>
    ) : (
      <div className="ride">
        <div>{title}</div>
      </div>
    );
  };
  const walkRow = (part: "start" | "end") => {
    const item = journey?.[part];
    if (item?.straight !== undefined)
      return (
        <div className="walk-leg">
          {far(item) ? <MapPin size={18} /> : <Footprints size={18} />}
          <span>
            <b>
              {part === "start"
                ? "Origen → " + item.station.name
                : item.station.name + " → Destino"}
            </b>
            <small>
              {metresText(item.straight)} en línea recta.{" "}
              {far(item)
                ? "Queda lejos para ir a pie. El tiempo total no incluye este tramo."
                : "No hay un camino registrado, así que el tiempo total no incluye este tramo."}
            </small>
          </span>
        </div>
      );
    if (!item?.walk) return null;
    const w = item.walk;
    const guessed = [a, b][part === "start" ? 0 : 1];
    return (
      <button
        className="walk-leg"
        aria-pressed={leg === part}
        onClick={() => {
          focus("");
          setLeg(part === leg ? undefined : part);
        }}
      >
        <Footprints size={18} />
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
          {w.streetMetres >= 1 && (
            <small>
              {Math.round(w.streetMetres)} m por calles sin vereda registrada
            </small>
          )}
          {typeof guessed === "object" &&
            "estimated" in guessed &&
            guessed.estimated && (
              <small>Dirección aproximada, {guessed.estimated}</small>
            )}
          {w.adjustment >= 15 && (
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
        className={
          (expanded ? "expanded" : "") +
          (home && tab === "trip" && (a || b) ? " planning" : "")
        }
        data-level={level}
        style={
          {
            "--cover": sheet.cover + "px",
            "--hidden": sheet.hidden + "px",
          } as React.CSSProperties
        }
      >
        <div className="tools">
          {home && tab === "trip" ? (
            a || b ? (
              <>
                <button
                  className="leave"
                  aria-label="Empezar de nuevo"
                  onClick={() => {
                    from("");
                    to("");
                    setTarget(0);
                    list.current?.scrollTo(0, 0);
                  }}
                >
                  <ArrowLeft size={22} />
                </button>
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
              </>
            ) : (
              <>
                <button
                  className="pick plan"
                  aria-label="Origen: buscar"
                  onClick={() => open("Buscar origen")}
                >
                  <img
                    src="./conecta.svg"
                    alt="Conecta Lima"
                    width="28"
                    height="28"
                  />
                  <span>
                    Dirección, lugar o estación
                    {offline && <small>Sin conexión · Datos locales</small>}
                  </span>
                  <Search size={20} />
                </button>
                <button
                  className="info"
                  aria-label="Información y ajustes"
                  onClick={() => open("Sobre el mapa")}
                >
                  <Info size={20} />
                </button>
              </>
            )
          ) : (
            <button className="plan" onClick={() => history.back()}>
              <ArrowLeft size={22} />
              <span>
                {home
                  ? "Planificar viaje"
                  : tab === "trip"
                    ? "Opciones de viaje"
                    : "Todos los servicios"}
                {offline && <small>Sin conexión · Datos locales</small>}
              </span>
            </button>
          )}
        </div>
        {home && tab === "trip" && !a && !b && (
          <div className="chips" inert={expanded}>
            <button
              aria-pressed={!!here}
              disabled={locating}
              onClick={showNear}
            >
              <LocateFixed size={17} />
              Cerca de mí
              {here && <X size={15} />}
            </button>
            <button onClick={openServices}>
              <BusFront size={17} />
              Servicios
            </button>
          </div>
        )}
        <div inert={expanded} className="mapFrame">
          <MapView
            walking={data.walking}
            network={
              home && !preview
                ? {
                    lines,
                    ends: [a, b],
                    major: lanes.flatMap((r) => [r.stops[0], r.stops.at(-1)!]),
                    pick: pickStation,
                    here: here?.position,
                    near,
                  }
                : undefined
            }
            journey={home ? preview?.journey : journey}
            leg={home ? undefined : leg}
            points={home ? (preview?.points ?? stations) : visible}
            line={home ? (preview?.line ?? none) : line}
            active={active}
            accessIndex={accessIndex}
            nextAccess={setAccessIndex}
            select={home ? ignore : focus}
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
            {...sheet.summary(
              () => {
                if (!home && !trip.length && variants.length === 2)
                  choose(variants.find((r) => r !== route)!);
              },
              () => sheet.mobile && expand(!expanded),
            )}
          >
            {home ? (
              <div className="heading">
                <h1>
                  {tab === "services"
                    ? "Servicios"
                    : a && b
                      ? "Opciones de viaje"
                      : target
                        ? "¿A dónde vas?"
                        : "¿De dónde sales?"}
                </h1>
                <small role="status">
                  {tab === "services"
                    ? services.length +
                      " servicios · " +
                      (running || "ninguno") +
                      (running > 1 ? " operan" : " opera") +
                      " ahora"
                    : a && b
                      ? "Tiempos estimados, con 5–15 min de espera por bus"
                      : locating
                        ? "Buscando tu ubicación…"
                        : problem || "Elige una estación en la lista o el mapa"}
                </small>
              </div>
            ) : (
              <>
                <div className="destination" key={route.id + end}>
                  <span className="service">
                    {journey ? badges(journey) : <Badge route={route} />}
                    <span>
                      {route.name}
                      {transfer && " y " + transfer.next.name}
                      {!pilot && " · Datos ficticios"}
                    </span>
                  </span>
                  <strong>{journey ? range(journey.time) : name(end)}</strong>
                  <span className="origin">
                    {journey
                      ? name(start) + " → " + name(end)
                      : "Desde " +
                        name(start) +
                        (route.north ? " · Hacia el norte" : " · Hacia el sur")}
                  </span>
                </div>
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
                      <ArrowUpDown size={20} />
                    </button>
                  ) : (
                    <small>Sentido único</small>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="tabs" inert={sheet.mobile && level === 0}>
            {!home && (
              <>
                <button
                  aria-pressed={!schedule}
                  onClick={() => {
                    showSchedule(false);
                    expand(true);
                  }}
                >
                  {journey ? "Itinerario" : visible.length + " paradas"}
                </button>
                <button
                  aria-pressed={schedule}
                  onClick={() => {
                    showSchedule(true);
                    expand(true);
                  }}
                >
                  Horarios
                </button>
              </>
            )}
          </div>

          <div
            className="content"
            ref={list}
            inert={sheet.mobile && !expanded && !(home && level)}
          >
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
                  <StationList
                    rows={rows}
                    origin={a}
                    here={target ? undefined : here}
                    near={near}
                    pick={pickStation}
                  />
                ) : (
                  <>
                    <div className="departure">
                      <label>
                        <span>Salida</span>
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
                          <b>{labelOf(value)}</b> queda fuera de Lima. Las
                          estaciones más cercanas, en línea recta:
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
                    ) : tooClose ? (
                      <p>
                        Tu destino está a {metresText(Math.round(whole))} en
                        línea recta. A esa distancia conviene ir a pie.
                      </p>
                    ) : detour ? (
                      <p>
                        El Metropolitano no conviene para este viaje. Tu destino
                        está a {metresText(Math.round(whole))} en línea recta, y
                        solo llegar a las estaciones y salir de ellas suma lo
                        mismo o más.
                      </p>
                    ) : best.length || rest.length ? (
                      <>
                        {distant.length > 0 && (
                          <section className="gap">
                            <p>
                              <b>
                                {distant
                                  .map(
                                    ({ leg, end }) =>
                                      metresText(leg.straight!) +
                                      (end ? " desde " : " hasta ") +
                                      leg.station.name,
                                  )
                                  .join(" y ")}
                              </b>
                              , en línea recta. Queda lejos para ir a pie y el
                              tiempo no lo incluye.
                              {!distant[0].end &&
                                " La salida cuenta desde la estación."}
                            </p>
                          </section>
                        )}
                        {!best.length && (
                          <h3>Ningún servicio publica horario a esa hora</h3>
                        )}
                        {[...groups.best, ...spare].map(option)}
                        {more.length > 0 && (
                          <details className="more">
                            <summary>
                              {more.length === 1
                                ? "Ver 1 opción más"
                                : "Ver " + more.length + " opciones más"}
                            </summary>
                            {more.map(option)}
                          </details>
                        )}
                        <p className="hint">
                          {!covers(departure.date) &&
                            "Horario publicado, consultado el " +
                              consulted +
                              ". Puede haber cambiado para el " +
                              weekdayText(departure.date).toLowerCase() +
                              ". "}
                          Hora de Lima. Confirma los horarios antes de viajar.
                        </p>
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
                {walkRow("start")}
                {journey ? (
                  <>
                    {stop(visible[0], "first", "Sube")}
                    {ride(
                      route,
                      transfer
                        ? journey.stops.slice(
                            0,
                            journey.stops.indexOf(transfer.at) + 1,
                          )
                        : journey.stops,
                    )}
                    {transfer && (
                      <>
                        {stop(stationsById.get(transfer.at)!, "change")}
                        {others.length > 1 && (
                          <div className="others">
                            <small>Desde aquí también sirven</small>
                            {others
                              .filter((j) => j.transfer!.next !== transfer.next)
                              .map((j) => (
                                <button
                                  key={j.transfer!.next.id}
                                  aria-label={
                                    "Cambiar a " + j.transfer!.next.name
                                  }
                                  onClick={() => choose(j.route, j, others)}
                                >
                                  <Badge route={j.transfer!.next} />
                                </button>
                              ))}
                          </div>
                        )}
                        {ride(
                          transfer.next,
                          journey.stops.slice(
                            journey.stops.indexOf(transfer.at),
                          ),
                        )}
                      </>
                    )}
                    {stop(visible.at(-1)!, "last", "Baja")}
                  </>
                ) : (
                  visible.map((s, i) =>
                    stop(
                      s,
                      i === 0
                        ? "first"
                        : i === visible.length - 1
                          ? "last"
                          : "",
                      i === 0
                        ? "Inicio"
                        : i === visible.length - 1
                          ? "Destino"
                          : "",
                    ),
                  )
                )}
                {walkRow("end")}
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
                {route.north && route.service === "expreso-1" && (
                  <p>
                    Embarque de Canaval y Moreyra por confirmar en relación con
                    Andrés Reyes.
                  </p>
                )}
              </>
            )}
            {(!home || (a && b)) && (
              <button className="note" onClick={() => open("Sobre el mapa")}>
                {pilot
                  ? "Recorrido aproximado · Datos de la ATU"
                  : "Prototipo con datos ficticios"}
                <Info size={15} />
              </button>
            )}
          </div>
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
              save={(value) => {
                open("");
                setEnd(modal === "Buscar origen" ? 0 : 1, value);
              }}
              mark={
                data.walking.edges.length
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
              <button className="row theme" onClick={() => setDark(!dark)}>
                {dark ? <Sun size={20} /> : <Moon size={20} />}
                <b>{dark ? "Usar modo claro" : "Usar modo oscuro"}</b>
              </button>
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
                La caminata usa caminos y calles registrados, puede incluir
                escaleras y estima 75 m por minuto. En el mapa, los puntos
                claros son calles sin vereda registrada. Comprueba los cruces y
                el acceso. La línea del bus sigue la vía registrada en
                OpenStreetMap y puede diferir del recorrido real. Al elegir una
                parada puedes ver posibles accesos peatonales. Son puntos
                aproximados. La apertura, la accesibilidad y el andén están por
                confirmar. Algunos sentidos se deducen de una ficha compartida.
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
