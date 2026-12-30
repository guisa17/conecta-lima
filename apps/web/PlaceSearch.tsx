import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronRight,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Search,
} from "lucide-react";
import type { Station } from "./network";
import {
  address,
  find,
  fromRows,
  locate,
  metresText,
  nearby,
  type Answer,
  type Place,
  type Spot,
} from "./places";
import { connect } from "./search";

export default function PlaceSearch({
  stations,
  save,
  mark,
}: {
  stations: Station[];
  save: (value: string | Spot) => void;
  mark?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [ready, setReady] = useState(false);
  const [answer, setAnswer] = useState<Answer>();
  const [ask, setAsk] = useState<(query: string) => void>();
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const [locating, setLocating] = useState(false);
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    const list = connect((reply) => {
      if ("failed" in reply) setFailed(true);
      else if ("ready" in reply) setReady(true);
      else setAnswer(reply);
    });
    setAsk(() => list.ask);
    return () => {
      open.current = false;
      list.close();
    };
  }, []);
  useEffect(() => {
    ask?.(query.trim());
  }, [ask, query]);
  function useDevice() {
    setLocating(true);
    setStatus("Buscando tu ubicación…");
    locate().then(
      (spot) => open.current && save(spot),
      (problem: string) => {
        if (!open.current) return;
        setLocating(false);
        setStatus(problem);
      },
    );
  }
  const names = useMemo(
    () =>
      fromRows(
        stations.map((s) => ({
          label: s.name,
          detail: "",
          district: "",
          position: s.position,
        })),
      ),
    [stations],
  );
  // Without a query, every station is one scroll away.
  const found = query.trim()
    ? find(names, query, 5)
    : stations
        .map(({ name }) => ({ label: name }))
        .sort((x, y) => x.label.localeCompare(y.label, "es"));
  // The previous answer stays until the next one arrives.
  const current = !!query.trim() && answer?.query === query.trim();
  const { results, guesses, streets } =
    query.trim() && answer ? answer : { results: [], guesses: [], streets: [] };
  const wanted = address(answer?.query ?? "");
  const away = (position: Place["position"]) => {
    const [{ station, metres }] = nearby(stations, position, 1);
    return (
      "A " + metresText(metres) + " de " + station.name + " en línea recta"
    );
  };
  return (
    <>
      <label className="search">
        <Search size={19} />
        <input
          type="search"
          placeholder="Dirección, lugar o estación"
          aria-label="Buscar lugar, calle o estación"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {!query.trim() && (
        <div className="shortcuts">
          <button className="row" disabled={locating} onClick={useDevice}>
            <LocateFixed size={20} />
            <span>
              <b>Usar mi ubicación</b>
              <small role="status">
                {status ||
                  "Solo se consulta al tocar. No se guarda ni se envía."}
              </small>
            </span>
          </button>
          {mark && (
            <button className="row" onClick={mark}>
              <MapIcon size={20} />
              <span>
                <b>Marcar un punto</b>
                <small>En cualquier parte de Lima</small>
              </span>
            </button>
          )}
        </div>
      )}
      {!query.trim() && <h3>Estaciones</h3>}
      {found.map(({ label: name }) => (
        <button
          key={name}
          className="row"
          onClick={() => save(stations.find((s) => s.name === name)!.id)}
        >
          <MapPin size={19} />
          <span>
            <b>{name}</b>
            {query.trim() && <small>Estación del Metropolitano</small>}
          </span>
          <ChevronRight size={16} />
        </button>
      ))}
      {guesses.map((spot) => (
        <button
          key={spot.label + spot.position}
          className="row"
          onClick={() => save(spot)}
        >
          <MapPin size={17} />
          <span>
            <b>{spot.label}</b>
            <small>Ubicación aproximada, {spot.estimated}</small>
            <small>
              {spot.district} · {away(spot.position)}
            </small>
          </span>
          <ChevronRight size={16} />
        </button>
      ))}
      {streets.length > 0 && (
        <p className="hint">
          No encontramos el número {wanted!.block ?? wanted!.number}. Elige la
          calle o marca el punto en el mapa.
        </p>
      )}
      {[...results, ...streets].map(({ label, detail, district, position }) => (
        <button
          key={label + position}
          className="row"
          onClick={() => save({ position, label })}
        >
          <Search size={17} />
          <span>
            <b>{label}</b>
            <small>{[detail, district].filter(Boolean).join(" · ")}</small>
            <small>{away(position)}</small>
          </span>
          <ChevronRight size={16} />
        </button>
      ))}
      {current && !results.length && mark && (
        <button className="row" onClick={mark}>
          <MapIcon size={20} />
          <span>
            <b>Marcar el punto en el mapa</b>
          </span>
        </button>
      )}
      {query.trim() &&
        !found.length &&
        !results.length &&
        !guesses.length &&
        !streets.length &&
        (failed || !ready || current) && (
          <p className="hint">
            {failed
              ? "No se pudo cargar la lista de lugares. Las estaciones sí se pueden buscar."
              : ready
                ? "Sin coincidencias. Al mapa libre le faltan lugares: prueba con la calle y el número, o marca el punto."
                : "Cargando lugares…"}
          </p>
        )}
      <small className="hint">
        Lugares de Lima y Callao de{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          © OpenStreetMap
        </a>
        . La búsqueda funciona sin conexión.
      </small>
    </>
  );
}
