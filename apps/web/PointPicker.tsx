import { useState, useEffect } from "react";
import { useBasemap } from "./MapView";
import { connections, type Endpoint } from "./journey";
import type { Network } from "./network";
import type { Position } from "./walking";
import { fromDevice } from "./places";

export default function PointPicker({
  data,
  exit,
  value,
  save,
  cancel,
}: {
  data: Network;
  exit: boolean;
  value: Endpoint;
  save: (p: Position) => void;
  cancel: () => void;
}) {
  const stations = data.stations.filter(
    (s) => data.walking.access[s.id]?.length,
  );
  const current: Position | undefined =
    typeof value === "string"
      ? stations.find((s) => s.id === value)?.position
      : Array.isArray(value)
        ? value
        : value.position;
  // "" keeps the current point, "all" shows the city, the rest are stations.
  const [area, setArea] = useState(current ? "" : "all");
  const [status, setStatus] = useState<"" | "outside" | "closer">("");
  const middle = (axis: 0 | 1) => {
    const values = stations.map((s) => s.position[axis]);
    return (Math.min(...values) + Math.max(...values)) / 2;
  };
  const city: Position = [middle(0), middle(1)];
  const { host, map, simple } = useBasemap(
    current ?? city,
    data.pilot && !fromDevice(value),
    true,
  );
  useEffect(() => {
    if (!map) return;
    map.resize();
    if (area === "all") map.jumpTo({ center: city, zoom: 10.5 });
    else
      map.jumpTo({
        center: stations.find((s) => s.id === area)?.position ?? current,
        zoom: 17,
      });
  }, [map, area, value]);
  function choose(pos: Position) {
    if (!connections(data, pos, exit).length) {
      setStatus("outside");
      return;
    }
    // A finger covers whole blocks from afar. Zoom in first.
    if (map!.getZoom() < 14) {
      setStatus("closer");
      map!.easeTo({
        center: pos,
        zoom: 16,
        duration: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0
          : 380,
      });
      return;
    }
    save(pos);
  }
  useEffect(() => {
    if (!map) return;
    const tap = (e: { lngLat: { lng: number; lat: number } }) =>
      choose([e.lngLat.lng, e.lngLat.lat]);
    map.on("click", tap);
    return () => {
      map.off("click", tap);
    };
  });
  return (
    <>
      <label className="area-select">
        Acercar el mapa a
        <select
          value={area}
          onChange={(e) => {
            setStatus("");
            setArea(e.target.value);
          }}
        >
          {current && <option value="">Punto actual</option>}
          <option value="all">Toda Lima</option>
          {[...stations]
            .sort((a, b) => a.name.localeCompare(b.name, "es"))
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
        </select>
      </label>
      <div className="point-map">
        <div className="tiles" ref={host} />
        <span aria-hidden="true" className="crosshair" />
        {data.pilot && (
          <small className="point-credit">
            <a href="https://openfreemap.org" target="_blank" rel="noreferrer">
              OpenFreeMap
            </a>{" "}
            ·{" "}
            <a href="https://openmaptiles.org" target="_blank" rel="noreferrer">
              OpenMapTiles
            </a>{" "}
            ·{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
            >
              © OpenStreetMap
            </a>
          </small>
        )}
      </div>
      <p role="status">
        {simple
          ? "Mapa no disponible. Elige una estación."
          : status === "outside"
            ? "Ese punto queda fuera de Lima. Prueba otro."
            : status === "closer"
              ? "Ahora toca el punto exacto o usa el centro."
              : "Toca cualquier punto de Lima o mueve el mapa y usa el centro."}
      </p>
      <div className="point-actions">
        <button onClick={cancel}>Cancelar</button>
        <button
          disabled={!map}
          onClick={() => {
            const c = map!.getCenter();
            choose([c.lng, c.lat]);
          }}
        >
          Usar centro
        </button>
      </div>
    </>
  );
}
