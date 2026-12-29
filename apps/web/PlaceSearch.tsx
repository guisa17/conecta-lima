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
  find,
  locate,
  loadPlaces,
  metresText,
  nearby,
  SPOT_TOLERANCE,
  type Place,
  type Spot,
} from "./places";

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
  const [places, setPlaces] = useState<Place[]>();
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const [locating, setLocating] = useState(false);
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    loadPlaces().then(
      (data) => open.current && setPlaces(data),
      () => open.current && setFailed(true),
    );
    return () => {
      open.current = false;
    };
  }, []);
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
    () => stations.map((s): Place => [s.name, "", s.position]),
    [stations],
  );
  // Without a query, every station is one scroll away.
  const found = query.trim()
    ? find(names, query, 5)
    : [...names].sort((x, y) => x[0].localeCompare(y[0], "es"));
  const results = find(places ?? [], query);
  return (
    <>
      <label className="search">
        <Search size={19} />
        <input
          type="search"
          placeholder="Lugar, calle o estación"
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
                <small>En los caminos registrados cerca de una estación</small>
              </span>
            </button>
          )}
        </div>
      )}
      {!query.trim() && <h3>Estaciones</h3>}
      {found.map(([name]) => (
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
      {results.map(([label, detail, position]) => {
        const [{ station, metres }] = nearby(stations, position, 1);
        return (
          <button
            key={label + position}
            className="row"
            onClick={() => save({ position, label, tolerance: SPOT_TOLERANCE })}
          >
            <Search size={17} />
            <span>
              <b>{label}</b>
              {detail && <small>{detail}</small>}
              <small>
                A {metresText(metres)} de {station.name} en línea recta
              </small>
            </span>
            <ChevronRight size={16} />
          </button>
        );
      })}
      {query.trim() && !found.length && !results.length && (
        <p className="hint">
          {failed
            ? "No se pudo cargar la lista de lugares. Las estaciones sí se pueden buscar."
            : places
              ? "Sin coincidencias. Faltan lugares en el mapa libre: prueba con una calle o marca el punto en el mapa."
              : "Cargando lugares…"}
        </p>
      )}
      <small className="hint">
        Lugares de{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          © OpenStreetMap
        </a>
        , cerca del corredor. La búsqueda funciona sin conexión.
      </small>
    </>
  );
}
