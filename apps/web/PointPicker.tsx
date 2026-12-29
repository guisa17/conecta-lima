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
    (s) => (exit ? s.egress : s.walking)?.edges.length,
  );
  const original = connections(stations, value, exit)[0]?.station;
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
    const graph = (exit ? area.egress : area.walking)!;
    const [a, b] = graph.edges[0];
    const x = (graph.tree[a][0] + graph.tree[b][0]) / 2;
    const y = (graph.tree[a][1] + graph.tree[b][1]) / 2;
    const center: Position =
      area !== original || typeof value === "string"
        ? [x, y]
        : Array.isArray(value)
          ? value
          : value.position;
    map.jumpTo({ center, zoom: 17 });
  }, [map, area, original, value, exit]);
  function choose(pos: Position) {
    if (!connections(stations, pos, exit).length) {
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
  const lines: string[] = [];
  if (map) {
    const bounds = map.getBounds();
    for (const station of stations) {
      const graph = (exit ? station.egress : station.walking)!;
      const projected = graph.tree.map(([x, y]) =>
        bounds.contains([x, y]) ? map.project([x, y]) : null,
      );
      for (const [a, b] of graph.edges) {
        if (!projected[a] && !projected[b]) continue;
        const p =
          projected[a] ?? map.project([graph.tree[a][0], graph.tree[a][1]]);
        const q =
          projected[b] ?? map.project([graph.tree[b][0], graph.tree[b][1]]);
        lines.push("M" + p.x + "," + p.y + "L" + q.x + "," + q.y);
      }
    }
  }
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
        <svg width="100%" height="100%" aria-hidden="true">
          <path
            d={lines.join("")}
            stroke="var(--blue)"
            strokeWidth={3.5}
            strokeLinecap="round"
            fill="none"
          />
        </svg>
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
            ? "Fuera de cobertura. Toca un tramo azul."
            : "Toca un tramo azul o mueve el mapa y usa el centro."}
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
