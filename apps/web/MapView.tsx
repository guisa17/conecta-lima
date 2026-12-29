import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useEffect, useRef, useState } from "react";
import type { Map as GLMap, StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Plus, Minus, Scan, X, ChevronRight, ExternalLink } from "lucide-react";
import { walkFrom, type Position, type Walk } from "./walking";
import type { Station } from "./network";

import type { Endpoint, Journey } from "./journey";
// The whole network, to choose where a trip starts and ends.
type Overview = {
  lines: Position[][];
  ends: [Endpoint, Endpoint];
  target: 0 | 1;
  major: string[];
  pick: (id: string) => void;
};
export default function MapView({
  network,
  journey,
  leg,
  points,
  line,
  active,
  select,
  accessIndex,
  nextAccess,

  cover,
  pilot,
  remote,
  consulted,
}: {
  network?: Overview;
  journey?: Journey;
  leg?: "start" | "end";
  points: Station[];
  line: Position[][];
  active: string;
  accessIndex: number;
  nextAccess: (index: number) => void;
  select: (id: string) => void;

  cover: number;
  remote: boolean;
  consulted: string;
  pilot: boolean;
}) {
  const detail = leg && journey?.[leg];
  const station = detail?.station ?? points.find((p) => p.id === active);
  const [mode, setMode] = useState<"idle" | "pick" | "gap" | Walk>("idle");
  const [previous, setPrevious] = useState(active);
  if (previous !== active) {
    setPrevious(active);
    setMode("idle");
  }
  const picking = mode === "pick" || mode === "gap";
  const walk = detail?.walk ?? (typeof mode === "object" ? mode : null);
  const graph = station?.walking;
  const current = walk?.index ?? accessIndex;
  const access = station?.access[current];
  const side =
    station && access && access.metres > 0
      ? [
          "Norte",
          "Noreste",
          "Este",
          "Sureste",
          "Sur",
          "Suroeste",
          "Oeste",
          "Noroeste",
        ][
          (Math.round(
            (Math.atan2(
              (access.position[0] - station.position[0]) * 108800,
              (access.position[1] - station.position[1]) * 111200,
            ) *
              4) /
              Math.PI,
          ) +
            8) %
            8
        ]
      : "";
  const { host, map, simple, local } = useBasemap(points[0].position, remote);
  const paths = walk
    ? [{ walk, exit: leg === "end" }]
    : journey && !active
      ? [
          { walk: journey.start.walk, exit: false },
          { walk: journey.end.walk, exit: true },
        ]
      : [];
  const extrema = (axis: number) => [
    ...points.map((s) => s.position[axis]),
    ...line.flatMap((leg) => leg.map((pos) => pos[axis])),
    ...paths.flatMap((p) => p.walk?.path.map((pos) => pos[axis]) ?? []),
  ];
  const west = Math.min(...extrema(0)),
    east = Math.max(...extrema(0)),
    south = Math.min(...extrema(1)),
    top = Math.max(...extrema(1));
  function bounds() {
    const area = host.current!;
    const topBar = document.querySelector(".tools")!.getBoundingClientRect();
    const left = cover ? 0 : topBar.right + 12;
    // The hint of the overview sits below the bar, or alone at the top.
    const inset =
      (cover ? topBar.bottom + 8 : 0) + (network ? (cover ? 34 : 48) : 0);
    return {
      inset,
      left,
      width: area.clientWidth - left,
      height: area.clientHeight - cover - inset,
    };
  }
  function fit(duration = 0) {
    if (!map) return;
    const { inset, left, width: w, height: h } = bounds();
    if (w < 50 || h < 60) return;
    map.fitBounds(
      [
        [west, south],
        [east, top],
      ],
      {
        padding: {
          left: left + Math.min(100, w * 0.24),
          right: Math.min(110, w * 0.24),
          top: inset + Math.min(62, h * 0.11),
          bottom: cover + Math.min(65, h * 0.14),
        },
        duration: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0
          : duration,
        maxZoom: 15,
      },
    );
  }
  useEffect(() => {
    if (!map || !picking || !graph) return;
    const choose = (e: { lngLat: { lng: number; lat: number } }) => {
      setMode(walkFrom(graph, [e.lngLat.lng, e.lngLat.lat]) ?? "gap");
    };
    map.on("click", choose);
    return () => {
      map.off("click", choose);
    };
  }, [map, picking, graph]);
  // Fingers cannot separate stations that nearly touch. Zoom in first.
  function tap(x: number, y: number) {
    if (!map || !network) return;
    const [first, second] = points
      .map((s) => {
        const p = map.project(s.position);
        return { id: s.id, ...p, away: Math.hypot(p.x - x, p.y - y) };
      })
      .sort((p, q) => p.away - q.away);
    if (first.away > 32) return;
    const gap = Math.hypot(first.x - second.x, first.y - second.y);
    if (gap < 26 && second.away < 32 && map.getZoom() < 15) {
      setCloser(true);
      map.easeTo({
        around: map.unproject([x, y]),
        zoom: Math.min(15, map.getZoom() + Math.log2(56 / Math.max(5, gap))),
        duration: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0
          : 380,
      });
    } else {
      setCloser(false);
      network.pick(first.id);
    }
  }
  const [closer, setCloser] = useState(false);
  const tapped = useRef(tap);
  tapped.current = tap;
  useEffect(() => {
    if (!map) return;
    const choose = (e: { point: { x: number; y: number } }) =>
      tapped.current(e.point.x, e.point.y);
    map.on("click", choose);
    return () => {
      map.off("click", choose);
    };
  }, [map]);
  const [origin, destination] = network?.ends ?? [];
  const firstFrame = useRef(true);
  useEffect(() => {
    if (!map) return;
    function frame(duration: number) {
      const s = station;
      if (!map) return;
      const { left, inset, width, height } = bounds();
      if (!s) return fit(duration);
      const center: [number, number] = [...s.position];
      let zoom = Math.max(map.getZoom(), 14);
      if (walk || picking) {
        const positions: Position[] = walk
          ? walk.path
          : station!.access.map((p) => p.position);
        const xs = positions.map((p) => p[0]),
          ys = positions.map((p) => p[1]);
        const west = Math.min(...xs),
          east = Math.max(...xs),
          north = Math.max(...ys),
          south = Math.min(...ys);
        center[0] = (west + east) / 2;
        center[1] = (north + south) / 2;
        const resolution = Math.max(
          ((east - west) * 108800) / Math.max(60, width - 104),
          ((north - south) * 111200) /
            Math.max(60, height - (detail ? 282 : 240)),
        );
        zoom = Math.min(
          picking && graph && graph.tree.length > 40 ? 16.5 : 18,
          Math.log2(76500 / Math.max(0.1, resolution)),
        );
      } else if (access) {
        const [lon, lat] = access.position;
        center[0] = (lon + s.position[0]) / 2;
        center[1] = (lat + s.position[1]) / 2;
        // Reserve space for the access card, map controls and marker tips.
        const metresPerPixel = Math.max(
          (Math.abs(lon - s.position[0]) * 108800) / Math.max(60, width - 110),
          (Math.abs(lat - s.position[1]) * 111200) / Math.max(60, height - 295),
        );
        zoom = Math.min(18, Math.log2(76500 / Math.max(0.1, metresPerPixel)));
      }
      map.easeTo({
        center,
        offset: [
          left / 2,
          (inset -
            cover -
            (access
              ? !detail && mode === "idle" && graph?.edges.length
                ? 194
                : 140
              : 0)) /
            2,
        ],
        zoom,
        duration: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0
          : duration,
      });
    }
    let width = host.current!.clientWidth,
      height = host.current!.clientHeight;
    const resize = new ResizeObserver(() => {
      const el = host.current!;
      if (width === el.clientWidth && height === el.clientHeight) return;
      width = el.clientWidth;
      height = el.clientHeight;
      map.resize();
      frame(0);
    });
    resize.observe(host.current!);
    frame(firstFrame.current ? 0 : 380);
    firstFrame.current = false;
    return () => resize.disconnect();
  }, [
    map,
    cover,
    active,
    points,
    access,
    picking,
    walk,
    graph,
    journey,
    leg,
    origin,
    destination,
  ]);
  const w = host.current?.clientWidth || 360,
    h = host.current?.clientHeight || 400;
  const projected = points.map((s, i) => ({
    ...s,
    ...(map
      ? map.project(s.position)
      : { x: w * 0.48, y: 42 + (i * (h - 84)) / (points.length - 1) }),
  }));
  const pin = map && access && map.project(access.position);
  const taken: number[][] = pin ? [[pin.x - 26, pin.x + 26, pin.y - 20]] : [];
  const labels = new Map<string, string>();
  const last = points.length - 1;
  const role = (i: number) =>
    network
      ? points[i].id === origin
        ? "first"
        : points[i].id === destination
          ? "last"
          : ""
      : i === 0
        ? "first"
        : i === last
          ? "last"
          : "";
  const priority = (i: number) =>
    points[i].id === active || points[i].id === journey?.transfer?.at
      ? 0
      : role(i)
        ? 1
        : network?.major.includes(points[i].id)
          ? 2
          : 3;
  projected
    .map((_, i) => i)
    .sort((a, b) => priority(a) - priority(b))
    .forEach((i) => {
      const { x, y, name, id } = projected[i],
        size =
          w < 370
            ? (name.length + (journey?.transfer?.at === id ? 9 : 0)) * 6.3 +
              (role(i) ? 16 : 5)
            : (name.length + (journey?.transfer?.at === id ? 9 : 0)) * 7 + 24;
      for (const side of i % 2 ? ["left", "right"] : ["right", "left"]) {
        const x0 = side === "left" ? x - 17 - size : x + 17,
          x1 = x0 + size;
        if (
          x0 < 3 ||
          x1 > w - 3 ||
          y < 14 ||
          y > h - cover - 16 ||
          (x1 > w - 62 &&
            y >
              h -
                cover -
                (window.matchMedia("(max-width: 760px)").matches ? 82 : 195)) ||
          taken.some(
            ([a, b, c]) =>
              x0 < b && x1 > a && Math.abs(y - c) < (w < 370 ? 23 : 31),
          )
        )
          continue;
        labels.set(id, side);
        taken.push([x0, x1, y]);
        break;
      }
    });

  const networkPoints =
    map && picking && graph?.tree.map(([x, y]) => map.project([x, y]));
  const overview =
    map && network
      ? network.lines.map((lane) =>
          lane
            .map((pos) => {
              const p = map.project(pos);
              return p.x + "," + p.y;
            })
            .join(" "),
        )
      : [];
  // Without a map the stops form a plain diagram.
  const lanes = map
    ? line.map((leg) => leg.map((pos) => map.project(pos)))
    : projected.slice(1).map((p, i) => [projected[i], p]);
  const path = lanes
    .flat()
    .map((p) => [p.x, p.y].join(","))
    .join(" ");
  return (
    <section
      className={
        network
          ? "map overview"
          : mode === "idle" && !detail
            ? "map"
            : "map walking"
      }
      aria-label={network ? "Mapa de la red" : "Mapa del recorrido"}
    >
      <div ref={host} className="tiles" />
      <svg className="lines" width="100%" height="100%" aria-hidden="true">
        {["var(--casing)", "var(--network)"].map((stroke, i) =>
          overview.map((lane, j) => (
            <polyline
              key={stroke + j}
              className="lane"
              points={lane}
              stroke={stroke}
              strokeWidth={i ? 5 : 9}
              fill="none"
              strokeLinejoin="round"
            />
          )),
        )}
        {map &&
          network?.ends.map((end, i) => {
            if (typeof end === "string") return null;
            const p = map.project(Array.isArray(end) ? end : end.position);
            return (
              <circle
                key={i}
                cx={p.x}
                cy={p.y}
                r="8"
                stroke="white"
                strokeWidth="3"
                fill={i ? "var(--route)" : "#1252aa"}
              />
            );
          })}
        {!network &&
          ["var(--casing)", "var(--route)"].map((stroke, i) => (
            <polyline
              key={stroke}
              points={path}
              stroke={stroke}
              strokeWidth={i ? 6 : 10}
              fill="none"
              strokeLinejoin="round"
            />
          ))}
        {!network &&
          lanes.map((lane, i) => {
            const arrow = halfway(lane);
            return (
              arrow.length > 48 && (
                <path
                  key={i}
                  d="M-3 -4L1 0L-3 4"
                  fill="none"
                  stroke="white"
                  strokeWidth="2"
                  transform={`translate(${arrow.x} ${arrow.y}) rotate(${arrow.angle})`}
                />
              )
            );
          })}
        {networkPoints && graph && (
          <path
            className="walk-network"
            fill="none"
            strokeWidth="5"
            strokeLinecap="round"
            d={graph.edges
              .map(([a, b]) => {
                const p = networkPoints[a],
                  q = networkPoints[b];
                return "M" + p.x + "," + p.y + "L" + q.x + "," + q.y;
              })
              .join("")}
          />
        )}
        {map &&
          paths.map(({ walk, exit }) => {
            if (!walk) return null;
            const origin = map.project(exit ? walk.path.at(-1)! : walk.path[0]);
            return (
              <g key={exit ? "end" : "start"} className="walk-path">
                {[9, 5].map((size) => (
                  <polyline
                    key={size}
                    className="walk-path"
                    points={walk.path
                      .map((pos) => {
                        const p = map.project(pos);
                        return p.x + "," + p.y;
                      })
                      .join(" ")}
                    stroke={size === 9 ? "white" : "#00645b"}
                    fill="none"
                    strokeWidth={size}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
                <circle
                  cx={origin.x}
                  cy={origin.y}
                  r="8"
                  stroke="white"
                  strokeWidth="3"
                  fill="#1252aa"
                />
              </g>
            );
          })}
      </svg>
      {network && (
        <p className="map-hint" role="status">
          {!map
            ? "Cargando mapa. También puedes buscar tu estación."
            : closer
              ? "Ahora toca tu estación"
              : !origin || !destination
                ? network.target
                  ? "Toca la estación a la que vas"
                  : "Toca la estación de donde sales"
                : "Toca otra para cambiar el destino"}
        </p>
      )}
      {mode === "idle" &&
        !detail &&
        (map || !network) &&
        projected.map(({ id, x, y, name }, i) => (
          <button
            key={id}
            className={
              "marker " +
              role(i) +
              (journey?.transfer?.at === id ? " interchange" : "") +
              (active === id ? " active" : "")
            }
            style={{
              left: x,
              top: y,
              zIndex:
                active === id || (network && role(i))
                  ? 4
                  : labels.has(id)
                    ? 2
                    : 1,
            }}
            aria-label={(network ? "Elegir " : "Ubicar ") + name}
            tabIndex={-1}
            onClick={() =>
              network ? network.pick(id) : select(id === active ? "" : id)
            }
          >
            <i />
            {labels.has(id) && (
              <span className={labels.get(id)}>
                {journey?.transfer?.at === id ? "Cambio · " : ""}
                {name}
              </span>
            )}
          </button>
        ))}

      {picking && map && (
        <span
          aria-hidden="true"
          className="crosshair"
          style={{
            left: bounds().left + bounds().width / 2,
            top: bounds().inset + (bounds().height - 140) / 2,
          }}
        />
      )}
      {pin && !picking && (
        <div
          className="access-pin"
          aria-hidden="true"
          style={{ left: pin.x, top: pin.y }}
        >
          {current + 1}
        </div>
      )}
      {station && access && (
        <section className="selection access" aria-label="Accesos peatonales">
          <div aria-live="polite">
            <strong>{station.name}</strong>
            {picking ? (
              <>
                <span>¿Desde dónde caminas?</span>
                <small>
                  {mode === "gap"
                    ? "Fuera de cobertura. Toca una línea verde."
                    : "Toca una línea verde o mueve el mapa y usa el centro."}
                </small>
              </>
            ) : walk ? (
              <>
                <span>
                  {Math.round(walk.metres)} m ·{" "}
                  {walk.metres < 75
                    ? "Menos de 1"
                    : "Aprox. " + Math.round(walk.metres / 75)}{" "}
                  min a pie
                </span>
                <small>
                  {leg === "end" ? "Posible salida" : "Posible acceso"}{" "}
                  {current + 1} · {side}.{" "}
                  {walk.adjustment >= 1
                    ? "Punto ajustado " + Math.round(walk.adjustment) + " m. "
                    : ""}
                  Paso por confirmar.
                </small>
              </>
            ) : (
              <>
                <span>
                  Posible acceso {current + 1} de {station.access.length}
                  {side && " · " + side}
                </span>
                <small>
                  {access.evidence === "tagged"
                    ? "Entrada en OSM"
                    : "Punto inferido"}{" "}
                  · {access.metres} m en línea recta desde la parada
                </small>
              </>
            )}
          </div>
          <button
            className="dismiss"
            aria-label="Cerrar accesos"
            onClick={() => select("")}
          >
            <X size={18} />
          </button>
          <footer>
            {detail ? (
              <button onClick={() => select("")}>Ver viaje completo</button>
            ) : mode !== "idle" ? (
              <>
                {mode === "gap" && pilot && (
                  <a
                    className="walk-fallback"
                    target="_blank"
                    rel="noreferrer"
                    href={
                      "https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=" +
                      access.position[1] +
                      "%2C" +
                      access.position[0]
                    }
                  >
                    Google Maps · Acceso {current + 1}{" "}
                    <ExternalLink size={14} />
                  </a>
                )}
                <button onClick={() => setMode("idle")}>Volver</button>
                {picking && map && graph ? (
                  <button
                    onClick={() => {
                      const { left, inset, width, height } = bounds();
                      const p = map.unproject([
                        left + width / 2,
                        inset + (height - 140) / 2,
                      ]);
                      setMode(walkFrom(graph, [p.lng, p.lat]) ?? "gap");
                    }}
                  >
                    Usar centro
                  </button>
                ) : (
                  <button onClick={() => setMode("pick")}>
                    Cambiar inicio
                  </button>
                )}
              </>
            ) : (
              <>
                {map && !!graph?.edges.length && (
                  <button
                    className="walk-start"
                    onClick={() => setMode("pick")}
                  >
                    Cómo llegar a pie
                  </button>
                )}
                {pilot && (
                  <a
                    href={
                      "https://www.google.com/maps/search/?api=1&query=" +
                      access.position[1] +
                      "%2C" +
                      access.position[0]
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    Google Maps <ExternalLink size={14} />
                  </a>
                )}
                {station.access.length > 1 && (
                  <button
                    aria-label="Siguiente acceso"
                    onClick={() =>
                      nextAccess((accessIndex + 1) % station.access.length)
                    }
                  >
                    Siguiente <ChevronRight size={16} />
                  </button>
                )}
              </>
            )}
          </footer>
        </section>
      )}
      {map && (
        <div className="controls">
          <div>
            <button aria-label="Acercar" onClick={() => map.zoomIn()}>
              <Plus />
            </button>
            <button aria-label="Alejar" onClick={() => map.zoomOut()}>
              <Minus />
            </button>
          </div>
          <button
            aria-label={network ? "Ver toda la red" : "Ver recorrido completo"}
            onClick={() => {
              select("");
              setCloser(false);
              fit(360);
            }}
          >
            <Scan />
          </button>
        </div>
      )}
      <small className="credits">
        {pilot && (
          <b>No oficial de la ATU · Datos del {consulted} por confirmar</b>
        )}
        {!pilot
          ? "Esquema de prueba"
          : simple
            ? "Esquema · "
            : local
              ? "Mapa local · "
              : ""}
        {pilot && (
          <>
            <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">
              OpenFreeMap
            </a>{" "}
            ·{" "}
            <a
              href="https://openmaptiles.org/"
              target="_blank"
              rel="noreferrer"
            >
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
          </>
        )}
      </small>
    </section>
  );
}

// The middle of a line on screen and its direction there.
function halfway(lane: { x: number; y: number }[]) {
  const steps = lane
    .slice(1)
    .map((p, i) => Math.hypot(p.x - lane[i].x, p.y - lane[i].y));
  const length = steps.reduce((sum, step) => sum + step, 0);
  let left = length / 2,
    i = 0;
  while (i < steps.length - 1 && left > steps[i]) left -= steps[i++];
  const a = lane[i],
    b = lane[i + 1],
    t = left / (steps[i] || 1);
  return {
    length,
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
  };
}

export function useBasemap(initial: Position, remote: boolean) {
  const host = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<GLMap>();
  const [simple, setSimple] = useState(false);
  const [local, setLocal] = useState(true);
  const [, refresh] = useState(0);
  useEffect(() => {
    let m: GLMap | undefined,
      closed = false;
    const abort = new AbortController();
    async function start() {
      const gl = await import("maplibre-gl");
      gl.setWorkerUrl(workerUrl);
      if (closed) return;
      const style: StyleSpecification = {
        version: 8,
        sources: {
          streets: {
            type: "geojson",
            data: new URL("streets.json", document.baseURI).href,
          },
        },
        layers: [
          {
            id: "land",
            type: "background",
            paint: { "background-color": "#e8edf2" },
          },
          {
            id: "roads",
            type: "line",
            source: "streets",
            paint: {
              "line-color": "#fff",
              "line-width": [
                "interpolate",
                ["linear"],
                ["zoom"],
                10,
                ["*", 0.4, ["get", "level"]],
                15,
                ["*", 2, ["get", "level"]],
              ],
            },
          },
        ],
      };
      const instance = new gl.Map({
        container: host.current!,
        style,
        center: initial,
        zoom: 11,
        attributionControl: false,
        dragRotate: false,
        touchPitch: false,
        maxZoom: 18,
        minZoom: 9,
        renderWorldCopies: false,
      });
      m = instance;
      instance.touchZoomRotate.disableRotation();
      instance.on("move", () => refresh((i) => i + 1));
      setMap(instance);
      if (!remote) return;
      try {
        const res = await fetch(
          "https://tiles.openfreemap.org/styles/positron",
          { signal: abort.signal },
        );
        if (!res.ok) return;
        const base: StyleSpecification = await res.json();
        if (closed) return;
        for (const layer of base.layers) {
          if (layer.type === "symbol")
            layer.minzoom = Math.max(13, layer.minzoom ?? 0);
          if (layer.type === "fill" && /water/.test(layer.id))
            layer.paint = { ...layer.paint, "fill-color": "#b3dcf4" };
          if (layer.type === "fill" && /park|grass|wood/.test(layer.id))
            layer.paint = { ...layer.paint, "fill-color": "#c5e6cf" };
        }
        base.sources.streets = style.sources.streets;
        base.layers = base.layers.filter(
          (layer) => !layer.id.startsWith("highway-shield"),
        );
        base.layers.push(style.layers[1]);
        instance.on("idle", () => {
          if (closed || !instance.getLayer("roads")) return;
          const hasMap = instance
            .queryRenderedFeatures()
            .some((f) => f.source !== "streets");
          const next = hasMap ? "none" : "visible";
          if (
            (instance.getLayoutProperty("roads", "visibility") ?? "visible") !==
            next
          )
            instance.setLayoutProperty("roads", "visibility", next);
          setLocal(!hasMap);
        });
        instance.setStyle(base, { diff: false });
      } catch {
        /* Retain the local street layer when offline. */
      }
    }
    start().catch(() => {
      if (!closed) setSimple(true);
    });
    return () => {
      closed = true;
      abort.abort();
      setMap(undefined);
      setLocal(true);
      m?.remove();
    };
  }, [remote]);
  return { host, map, simple, local };
}
