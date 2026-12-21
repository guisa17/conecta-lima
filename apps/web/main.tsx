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
import { direct, hours, type Network, type Route } from "./network";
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
  const { routes, stations, pilot } = data;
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
  const [a, from] = useState(""),
    [b, to] = useState("");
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
  const options = direct(routes, a, b);
  const start = trip[0] ?? route.stops[0],
    end = trip[1] ?? route.stops.at(-1)!;
  const visible = useMemo(
    () =>
      points.slice(route.stops.indexOf(start), route.stops.indexOf(end) + 1),
    [points, start, end, route],
  );
  const times = hours(route);
  const normalize = (s: string) =>
    s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const matches = (s: string) => normalize(s).includes(normalize(query.trim()));
  function choose(r: Route, segment: string[] = []) {
    setRoute(r);
    setTrip(segment);
    setActive("");
    open("");
    showSchedule(false);
    expand(false);
    list.current?.scrollTo(0, 0);
  }
  function focus(id: string) {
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
  const row = (r: Route, segment = false) => (
    <button
      className="row"
      key={r.id}
      onClick={() => choose(r, segment ? [a, b] : [])}
    >
      <span className="bus">{code(r)}</span>
      <span>
        <b>{r.name}</b>
        <small>
          {segment
            ? r.stops.indexOf(b) -
              r.stops.indexOf(a) +
              " tramos · " +
              (hours(r)
                .map((t) => t.day + " " + t.text)
                .join(" · ") || "Sin horario")
            : name(r.stops[0]) + " → " + name(r.stops.at(-1)!)}
        </small>
      </span>
      {r.id === route.id && !segment ? <Check /> : <ChevronRight />}
    </button>
  );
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
              ¿A dónde vas?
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
                  {pilot ? route.name : route.name + " · Datos ficticios"}{" "}
                  <ChevronDown size={16} />
                </span>
                <strong>{name(end)}</strong>
                <span className="origin">
                  Desde {name(start)} ·{" "}
                  {trip.length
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
              {visible.length} paradas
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
                {times.map((t) => (
                  <p key={t.day}>
                    {t.day}
                    <b>{t.text}</b>
                  </p>
                ))}
                {!times.length && <p>Horario pendiente</p>}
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
                    Ver ficha de la ATU <ExternalLink size={15} />
                  </a>
                )}
              </div>
            ) : (
              <>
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
                    <span>{name}</span>
                    {i === 0 ? (
                      <small>Inicio</small>
                    ) : i === visible.length - 1 ? (
                      <small>Destino</small>
                    ) : null}
                    <ChevronRight size={16} />
                  </button>
                ))}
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
          {modal === "Planificar viaje" && (
            <>
              <div className="fields">
                {[a, b].map((v, i) => (
                  <label key={i}>
                    {i ? "Destino" : "Origen"}
                    <select
                      value={v}
                      onChange={(e) => (i ? to : from)(e.target.value)}
                    >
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
                ))}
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
                <p>Elige dos estaciones para ver servicios directos.</p>
              ) : a === b ? (
                <p>Elige dos estaciones distintas.</p>
              ) : options.length ? (
                <>
                  <p>
                    Servicios directos por número de tramos. Revisa los días y
                    horarios antes de salir.
                  </p>
                  {options.map((r) => row(r, true))}
                </>
              ) : (
                <p>
                  Sin servicio directo en este sentido. Aún no calculamos
                  transbordos.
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
