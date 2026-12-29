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
  const original = connections(data, value, exit)[0]?.station;
  const [area, setArea] = useState(
    original ??
      stations.find((s) => s.id === (exit ? "balta" : "matellini")) ??
      (exit ? stations.at(-1)! : stations[0]),
  );
  const [gap, setGap] = useState(false);
  const { host, map, simple } = useBasemap(
    area.position,
    data.pilot && !fromDevice(value),
  );
  useEffect(() => {
    if (!map) return;
    map.resize();
    const center: Position =
      area !== original || typeof value === "string"
        ? area.position
        : Array.isArray(value)
          ? value
          : value.position;
    map.jumpTo({ center, zoom: 17 });
  }, [map, area, original, value]);
  function choose(pos: Position) {
    if (!connections(data, pos, exit).length) {
      setGap(true);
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
          value={area.id}
          onChange={(e) => {
            setGap(false);
            setArea(stations.find((s) => s.id === e.target.value)!);
          }}
        >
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
          : gap
            ? "Ese punto queda lejos de las estaciones. Prueba otro."
            : "Toca el mapa o muévelo y usa el centro."}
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
