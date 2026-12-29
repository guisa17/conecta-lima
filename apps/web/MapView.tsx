import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useEffect, useRef, useState } from "react";
import type { Map as GLMap, StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Plus, Minus, Scan, X, ChevronRight, ExternalLink } from "lucide-react";
import {
  runs,
  walksFrom,
  type Position,
  type Walk,
  type WalkingNetwork,
} from "./walking";
import type { Station } from "./network";

import type { Endpoint, Journey } from "./journey";
// The whole network, to choose where a trip starts and ends.
type Overview = {
  lines: Position[][];
  ends: [Endpoint, Endpoint];
  major: string[];
  pick: (id: string) => void;
  // The device and the stations around it.
  here?: Position;
  near: { station: Station; walk?: Walk }[];
};
export default function MapView({
  network,
  walking,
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
  walking: WalkingNetwork;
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
  const walkable = !!station && !!walking.access[station.id]?.length;
  const walkTo = (position: Position) =>
    walksFrom(walking, position).get(station!.id) ?? "gap";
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
  const here = network?.here;
  // Ends without a mapped walk still need a place on the map.
  const loose = (network ? [] : [journey?.start, journey?.end]).map(
    (end) => (!walk && !active && end?.point) || undefined,
  );
  const chosen = network
    ? network.ends.flatMap((end) =>
        typeof end === "string"
          ? []
          : [Array.isArray(end) ? end : end.position],
      )
    : loose.flatMap((point) => (point ? [point] : []));
  const extrema = (axis: number) => [
    ...(here ? [] : chosen).map((pos) => pos[axis]),
    ...(here
      ? [here, ...network.near.slice(0, 3).map((n) => n.station.position)]
      : points.map((s) => s.position)
    ).map((pos) => pos[axis]),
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
    // Shortcuts sit below the bar on a phone and beside it on a desktop.
    const chips = document.querySelector(".chips")?.getBoundingClientRect();
    const inset = Math.max(cover ? topBar.bottom : 0, chips?.bottom ?? 0) + 8;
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
          bottom: cover + 26 + Math.min(40, h * 0.08),
        },
        duration: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0
          : duration,
        maxZoom: here ? 16 : 15,
      },
    );
  }
  useEffect(() => {
    if (!map || !picking || !station) return;
    const choose = (e: { lngLat: { lng: number; lat: number } }) => {
      setMode(walkTo([e.lngLat.lng, e.lngLat.lat]));
    };
    map.on("click", choose);
    return () => {
      map.off("click", choose);
    };
  }, [map, picking, station]);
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
          picking ? 16.5 : 18,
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
              ? !detail && mode === "idle" && walkable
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
    walkable,
    journey,
    leg,
    origin,
    destination,
    here,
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
        : network?.near.some((n) => n.station.id === points[i].id)
          ? 2
          : network?.major.includes(points[i].id)
            ? 3
            : 4;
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
              strokeWidth={i ? 2.75 : 5.5}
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
                r="6"
                stroke="white"
                strokeWidth="2.5"
                fill={i ? "var(--pin)" : "var(--blue)"}
              />
            );
          })}
        {map && here && (
          <g className="here">
            {network.near[0]?.walk && dotted(network.near[0].walk, map)}
            <circle className="halo" {...at(map.project(here))} r="18" />
            <circle className="dot" {...at(map.project(here))} r="7" />
          </g>
        )}
        {!network &&
          ["var(--casing)", "var(--route)"].map((stroke, i) => (
            <polyline
              key={stroke}
              points={path}
              stroke={stroke}
              strokeWidth={i ? 4.5 : 7.5}
              strokeLinecap="round"
              fill="none"
              strokeLinejoin="round"
            />
          ))}
        {map &&
          loose.map(
            (point, i) =>
              point && (
                <circle
                  key={i}
                  className="loose"
                  {...at(map.project(point))}
                  r="6"
                  stroke="white"
                  strokeWidth="2.5"
                  fill={i ? "var(--pin)" : "var(--blue)"}
                />
              ),
          )}
        {map &&
          paths.map(({ walk, exit }) => {
            if (!walk) return null;
            const origin = map.project(exit ? walk.path.at(-1)! : walk.path[0]);
            return (
              <g key={exit ? "end" : "start"} className="walk-path">
                {dotted(walk, map)}
                <circle
                  {...at(origin)}
                  r="6"
                  stroke="white"
                  strokeWidth="2.5"
                  fill={exit ? "var(--pin)" : "var(--blue)"}
                />
              </g>
            );
          })}
      </svg>
      {network && (closer || !map) && (
        <p className="map-hint" role="status">
          {map
            ? "Ahora toca tu estación"
            : "Cargando mapa. También puedes elegir en la lista."}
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
      {pin && (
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
                    ? "No hay un camino registrado desde ahí. Prueba otro punto."
                    : "Toca el mapa o muévelo y usa el centro."}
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
                  {walk.adjustment >= 15
                    ? "Punto ajustado " + Math.round(walk.adjustment) + " m. "
                    : ""}
                  {walk.streetMetres >= 1
                    ? Math.round(walk.streetMetres) +
                      " m por calles sin vereda registrada. "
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
                {picking && map ? (
                  <button
                    onClick={() => {
                      const { left, inset, width, height } = bounds();
                      const p = map.unproject([
                        left + width / 2,
                        inset + (height - 140) / 2,
                      ]);
                      setMode(walkTo([p.lng, p.lat]));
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
                {map && walkable && (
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

// Plain streets look lighter than mapped paths.
const dotted = (walk: Walk, map: GLMap) =>
  runs(walk).map(({ street, path }, i) => (
    <polyline
      key={i}
      className={"walk-path dots" + (street ? " street" : "")}
      points={path
        .map((pos) => {
          const p = map.project(pos);
          return p.x + "," + p.y;
        })
        .join(" ")}
    />
  ));
const at = ({ x, y }: { x: number; y: number }) => ({ cx: x, cy: y });

// Place names show at every zoom when the map itself is the search.
export function useBasemap(
  initial: Position,
  remote: boolean,
  labelled = false,
) {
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
            paint: { "background-color": "#f2f3f4" },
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
                ["*", 0.3, ["get", "level"]],
                15,
                ["*", 1.7, ["get", "level"]],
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
        minZoom: 8,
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
          if (layer.type === "background")
            layer.paint = { ...layer.paint, "background-color": "#f2f3f4" };
          if (layer.type === "symbol" && !labelled)
            layer.minzoom = Math.max(13, layer.minzoom ?? 0);
          if (layer.type === "fill" && /water/.test(layer.id))
            layer.paint = { ...layer.paint, "fill-color": "#a5dcea" };
          if (layer.type === "fill" && /park|grass|wood/.test(layer.id))
            layer.paint = { ...layer.paint, "fill-color": "#cdeed3" };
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
