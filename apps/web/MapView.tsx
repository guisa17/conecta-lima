import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useEffect, useRef, useState } from "react";
import type { Map as GLMap, StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Plus, Minus, Scan, X, ChevronRight, ExternalLink } from "lucide-react";
import type { Station } from "./network";

export default function MapView({
  points,
  active,
  select,
  accessIndex,
  nextAccess,

  cover,
  pilot,
}: {
  points: Station[];
  active: string;
  accessIndex: number;
  nextAccess: (index: number) => void;
  select: (id: string) => void;

  cover: number;
  pilot: boolean;
}) {
  const station = points.find((p) => p.id === active);
  const access = station?.access[accessIndex];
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
          streets: { type: "geojson", data: location.origin + "/streets.json" },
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
        center: points[0].position,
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
      if (!pilot) return;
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
      m?.remove();
    };
  }, []);
  const extrema = (axis: number) => points.map((s) => s.position[axis]);
  const west = Math.min(...extrema(0)),
    east = Math.max(...extrema(0)),
    south = Math.min(...extrema(1)),
    top = Math.max(...extrema(1));
  function bounds() {
    const area = host.current!;
    const topBar = document.querySelector(".tools")!.getBoundingClientRect();
    const left = cover ? 0 : topBar.right + 12;
    const inset = cover ? topBar.bottom + 8 : 0;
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
  const firstFrame = useRef(true);
  useEffect(() => {
    if (!map) return;
    function frame(duration: number) {
      const s = points.find((p) => p.id === active);
      if (!map) return;
      const { left, inset, width, height } = bounds();
      if (!s) return fit(duration);
      const center: [number, number] = [...s.position];
      let zoom = Math.max(map.getZoom(), 14);
      if (access) {
        const [lon, lat] = access.position;
        center[0] = (lon + s.position[0]) / 2;
        center[1] = (lat + s.position[1]) / 2;
        // Reserve space for the access card, map controls and marker tips.
        const metresPerPixel = Math.max(
          (Math.abs(lon - s.position[0]) * 108800) / Math.max(60, width - 110),
          (Math.abs(lat - s.position[1]) * 111200) / Math.max(60, height - 235),
        );
        zoom = Math.min(18, Math.log2(76500 / Math.max(0.1, metresPerPixel)));
      }
      map.easeTo({
        center,
        offset: [left / 2, (inset - cover - (access ? 140 : 0)) / 2],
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
  }, [map, cover, active, points, access]);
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
  const priority = (i: number) =>
    points[i].id === active ? 0 : i === 0 || i === last ? 1 : 2;
  projected
    .map((_, i) => i)
    .sort((a, b) => priority(a) - priority(b))
    .forEach((i) => {
      const { x, y, name, id } = projected[i],
        size =
          w < 370
            ? name.length * 6.3 + (i === 0 || i === last ? 16 : 5)
            : name.length * 7 + 24;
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
  const path = projected.map((p) => [p.x, p.y].join(",")).join(" ");
  return (
    <section className="map" aria-label="Mapa del recorrido">
      <div ref={host} className="tiles" />
      <svg className="lines" width="100%" height="100%" aria-hidden="true">
        {["var(--casing)", "var(--route)"].map((stroke, i) => (
          <polyline
            key={stroke}
            points={path}
            stroke={stroke}
            strokeWidth={i ? 6 : 10}
            fill="none"
            strokeLinejoin="round"
          />
        ))}
        {projected.slice(1).map(({ x, y, id }, i) => {
          const a = projected[i];
          return (
            Math.hypot(x - a.x, y - a.y) > 48 && (
              <path
                key={id}
                d="M-3 -4L1 0L-3 4"
                fill="none"
                stroke="white"
                strokeWidth="2"
                transform={`translate(${(x + a.x) / 2} ${(y + a.y) / 2}) rotate(${(Math.atan2(y - a.y, x - a.x) * 180) / Math.PI})`}
              />
            )
          );
        })}
      </svg>
      {projected.map(({ id, x, y, name }, i) => (
        <button
          key={id}
          className={
            "marker " +
            (i === 0 ? "first" : i === last ? "last" : "") +
            (active === id ? " active" : "")
          }
          style={{
            left: x,
            top: y,
            zIndex: active === id ? 4 : labels.has(id) ? 2 : 1,
          }}
          aria-label={"Ubicar " + name}
          tabIndex={-1}
          onClick={() => select(id === active ? "" : id)}
        >
          <i />
          {labels.has(id) && <span className={labels.get(id)}>{name}</span>}
        </button>
      ))}

      {pin && (
        <div
          className="access-pin"
          aria-hidden="true"
          style={{ left: pin.x, top: pin.y }}
        >
          {accessIndex + 1}
        </div>
      )}
      {station && access && (
        <section className="selection access" aria-label="Accesos peatonales">
          <div aria-live="polite">
            <strong>{station.name}</strong>
            <span>
              Posible acceso {accessIndex + 1} de {station.access.length}
              {side && " · " + side}
            </span>
            <small>
              {access.evidence === "tagged"
                ? "Entrada en OSM"
                : "Punto inferido"}{" "}
              · {access.metres} m en línea recta desde la parada
            </small>
          </div>
          <button
            className="dismiss"
            aria-label="Cerrar accesos"
            onClick={() => select("")}
          >
            <X size={18} />
          </button>
          <footer>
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
            aria-label="Ver recorrido completo"
            onClick={() => {
              select("");
              fit(360);
            }}
          >
            <Scan />
          </button>
        </div>
      )}
      <small className="credits">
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
