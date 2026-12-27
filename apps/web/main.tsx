import { useState, useRef, useMemo, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Clock3,
  ArrowLeftRight,
  ChevronDown,
  ChevronRight,
  Info,
  ListOrdered,
  Search,
  X,
  ExternalLink,
  MapPin,
  ArrowUpDown,
  Check,
  Map as MapIcon,
} from "lucide-react";

import { Moon, Sun } from "lucide-react";
import { useSheet, type Level } from "./useSheet";
import MapView from "./MapView";
import PointPicker from "./PointPicker";
import {
  plan,
  range,
  walkingTime,
  type Endpoint,
  type Journey,
} from "./journey";
import { hours, type Network, type Route } from "./network";
import {
  dateText,
  dayOn,
  dayText,
  limaDate,
  specialDates,
  weekdayText,
} from "./calendar";
import "./style.css";

function code(r: Route) {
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
function App({ data }: { data: Network }) {
  const { routes, stations, pilot, validity } = data;
  const today = limaDate();
  const covered = validity.from <= today && today <= validity.through;
  const suspended = (r: Route) =>
    dayOn(r, validity, today).status === "unavailable";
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
  const [query, search] = useState("");
  const [a, from] = useState<Endpoint>(""),
    [b, to] = useState<Endpoint>("");
  const [journey, setJourney] = useState<Journey>();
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
  const services = routes.filter(
    (r, i) => routes.findIndex((s) => s.service === r.service) === i,
  );
  const { options, transfers, starts, ends } = useMemo(
    () => plan(data, a, b),
    [data, a, b],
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
  const times = hours(route);
  const normalize = (s: string) =>
    s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const matches = (s: string) => normalize(s).includes(normalize(query.trim()));
  function choose(r: Route, result?: Journey) {
    const segment = result
      ? [result.start.station.id, result.end.station.id]
      : [];
    setJourney(result);
    setLeg(undefined);
    setRoute(r);
    setTrip(segment);
    setActive("");
    open("");
    showSchedule(false);
    expand(false);
    list.current?.scrollTo(0, 0);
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
    search("");
  }, [modal]);
  const dates = (r: Route) => (
    <>
      <p className="today">
        Hoy
        <b>{dayText(dayOn(r, validity, today))}</b>
      </p>
      {specialDates(r, today).map(([date, day]) => (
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
            ? "Coinciden " + result.transfer.days.join(" · ")
            : result
              ? result.segments +
                " tramos · " +
                (hours(r)
                  .map((t) => t.day + " " + t.text)
                  .join(" · ") || "Sin horario")
              : name(r.stops[0]) + " → " + name(r.stops.at(-1)!)}
        </small>
        {result &&
          (suspended(r) ||
            (result.transfer && suspended(result.transfer.next))) && (
            <small className="suspended">Hoy sin servicio</small>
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
          <button
            className="plan"
            aria-label="Planificar viaje"
            onClick={() => open("Planificar viaje")}
          >
            <Search size={21} />
            <span>
              {journey ? "Editar viaje" : "¿A dónde vas?"}
              {offline && <small>Sin conexión · Datos locales</small>}
            </span>
          </button>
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
            journey={journey}
            leg={leg}
            points={visible}
            active={active}
            accessIndex={accessIndex}
            nextAccess={setAccessIndex}
            select={focus}
            pilot={pilot}
            cover={sheet.cover}
          />
        </div>
        <aside ref={sheet.ref} aria-label="Detalles del servicio">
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
              if (!trip.length && variants.length === 2)
                choose(variants.find((r) => r !== route)!);
            })}
          >
            <button
              className="picker"
              aria-label={"Elegir servicio, actual " + route.name}
              onClick={() => open("Elegir servicio")}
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
          </div>

          <div className="tabs" inert={sheet.mobile && level === 0}>
            <button
              aria-pressed={!schedule}
              onClick={() => {
                showSchedule(false);
                expand(true);
              }}
            >
              <ListOrdered size={19} />
              {journey && (transfer || journey.start.walk || journey.end.walk)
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
          </div>

          <div className="content" ref={list} inert={sheet.mobile && !expanded}>
            {schedule ? (
              <div className="hours">
                <h2>Horario publicado</h2>
                {transfer && (
                  <p>
                    Coinciden {transfer.days.join(" · ")}. Confirma el cambio en{" "}
                    {name(transfer.at)}.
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
                {!covered && (
                  <p>
                    Los datos cargados no cubren hoy. Van del{" "}
                    {dateText(validity.from)} al {dateText(validity.through)} de{" "}
                    {validity.through.slice(0, 4)}.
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
          {modal === "Elegir servicio" && (
            <>
              <label className="search">
                <Search size={19} />
                <input
                  placeholder="Buscar servicio o estación"
                  aria-label="Buscar servicio o estación"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              {services
                .filter((r) => matches(r.name) || matches(code(r)))
                .map((r) => row(r))}
              {query.trim() &&
                stations
                  .filter((s) => matches(s.name))
                  .map((s) => (
                    <button
                      key={s.id}
                      className="row"
                      onClick={() => {
                        from(s.id);
                        to("");
                        open("Planificar viaje");
                      }}
                    >
                      <MapPin />
                      {s.name}
                      <ChevronRight />
                    </button>
                  ))}
              {!services.some((r) => matches(r.name) || matches(code(r))) &&
                !stations.some((s) => matches(s.name)) && (
                  <p>Sin coincidencias. Prueba con otro nombre.</p>
                )}
            </>
          )}
          {modal === "Elegir recorrido" && variants.map((r) => row(r))}
          {(modal === "Marcar origen" || modal === "Marcar destino") && (
            <PointPicker
              data={data}
              value={modal === "Marcar origen" ? a : b}
              exit={modal === "Marcar destino"}
              cancel={() => open("Planificar viaje")}
              save={(pos) => {
                (modal === "Marcar origen" ? from : to)(pos);
                open("Planificar viaje");
              }}
            />
          )}
          {modal === "Planificar viaje" && (
            <>
              <div className="fields">
                {[a, b].map((v, i) => {
                  const near = (i ? ends : starts)[0]?.station;
                  const heading = i ? "Destino" : "Origen";
                  return (
                    <div key={i} className="endpoint">
                      <label>
                        {heading}
                        <select
                          value={typeof v === "string" ? v : "@point"}
                          onChange={(e) => (i ? to : from)(e.target.value)}
                        >
                          {typeof v !== "string" && (
                            <option value="@point">
                              Punto · {near?.name ?? "Sin cobertura"}
                            </option>
                          )}
                          <option value="">Elige una estación</option>
                          {[...stations]
                            .sort((x, y) => x.name.localeCompare(y.name, "es"))
                            .map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                        </select>
                      </label>
                      {stations.some(
                        (s) => (i ? s.egress : s.walking)?.edges.length,
                      ) && (
                        <button
                          aria-label={i ? "Marcar destino" : "Marcar origen"}
                          onClick={() =>
                            open(i ? "Marcar destino" : "Marcar origen")
                          }
                        >
                          <MapPin size={17} />
                          {typeof v === "string"
                            ? "Elegir en el mapa"
                            : "Cambiar punto"}
                        </button>
                      )}
                    </div>
                  );
                })}
                <button
                  aria-label="Intercambiar estaciones"
                  onClick={() => {
                    from(b);
                    to(a);
                  }}
                >
                  <ArrowUpDown />
                </button>
              </div>
              {!a || !b ? (
                <p>
                  Marca dos puntos en el mapa para incluir las caminatas.
                  También puedes elegir estaciones.
                </p>
              ) : !starts.length || !ends.length ? (
                <p>Sin cobertura peatonal en este sentido. Cambia el punto.</p>
              ) : a === b ||
                (typeof a !== "string" &&
                  typeof b !== "string" &&
                  a[0] === b[0] &&
                  a[1] === b[1]) ? (
                <p>Elige un origen y un destino distintos.</p>
              ) : options.length || transfers.length ? (
                <>
                  <p>
                    Incluye 5–15 min de espera por bus. Verifica los horarios.
                    {!covered && " Los datos cargados no cubren hoy."}
                  </p>
                  {options.length > 0 && <h3>Directos</h3>}
                  {options.map((result) => row(result.route, result))}
                  {transfers.length > 0 && (
                    <>
                      <h3>Un transbordo</h3>

                      {transfers.map((result) => row(result.route, result))}
                    </>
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
          {modal === "Sobre el mapa" && (
            <>
              <p>
                {pilot
                  ? "Prototipo independiente con fichas del portal QR de la ATU consultadas el " +
                    route.date +
                    "."
                  : "Ejemplo con datos ficticios."}{" "}
                Sin información en tiempo real.
              </p>
              <p>
                La caminata usa caminos registrados, puede incluir escaleras y
                estima 75 m por minuto. Comprueba los cruces y el acceso. La
                línea une las paradas en orden. Al elegir una parada puedes ver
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
    .register("/sw.js")
    .catch(() => console.warn("Caché local no disponible"));
const root = createRoot(document.getElementById("root")!);
fetch("/network.json")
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
