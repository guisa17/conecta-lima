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
  loadPlaces,
  metresText,
  nearby,
  SPOT_TOLERANCE,
  type Place,
  type Spot,
} from "./places";

const problems: Record<number, string> = {
  1: "No diste permiso para usar tu ubicación. Puedes activarlo en los ajustes del navegador o buscar un lugar.",
  2: "El celular no pudo obtener tu ubicación. Busca un lugar o elige una estación.",
  3: "La ubicación tardó demasiado. Inténtalo de nuevo o busca un lugar.",
};

export default function PlaceSearch({
  stations,
  save,
  cancel,
  mark,
}: {
  stations: Station[];
  save: (value: string | Spot) => void;
  cancel: () => void;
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
  // Asked only on tap. The position stays in memory until the page closes.
  function locate() {
    if (!navigator.geolocation) {
      setStatus(problems[2]);
      return;
    }
    setLocating(true);
    setStatus("Buscando tu ubicación…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!open.current) return;
        save({
          position: [coords.longitude, coords.latitude],
          label:
            "Mi ubicación (±" + metresText(Math.ceil(coords.accuracy)) + ")",
          tolerance: SPOT_TOLERANCE,
          device: true,
        });
      },
      ({ code }) => {
        if (!open.current) return;
        setLocating(false);
        setStatus(problems[code] ?? problems[2]);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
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
      <div className="shortcuts">
        <button className="locate" disabled={locating} onClick={locate}>
          <LocateFixed size={18} />
          Usar mi ubicación
        </button>
        {mark && (
          <button onClick={mark}>
            <MapIcon size={18} />
            Marcar un punto
          </button>
        )}
      </div>
      <p className="hint" role="status">
        {status ||
          "Solo se consulta al tocar el botón. No se guarda ni se envía."}
      </p>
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
      <div className="point-actions">
        <button onClick={cancel}>Cancelar</button>
      </div>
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
