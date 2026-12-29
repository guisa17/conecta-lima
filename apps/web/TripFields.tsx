import { ArrowUpDown, X } from "lucide-react";
import type { Endpoint } from "./journey";
import type { Station } from "./network";

export default function TripFields({
  ends,
  target,
  stations,
  search,
  clear,
  swap,
}: {
  ends: [Endpoint, Endpoint];
  target: 0 | 1;
  stations: Map<string, Station>;
  search: (end: 0 | 1) => void;
  clear: (end: 0 | 1) => void;
  swap: () => void;
}) {
  const label = (value: Endpoint) =>
    typeof value === "string"
      ? stations.get(value)?.name
      : Array.isArray(value)
        ? "Punto en el mapa"
        : value.label;
  return (
    <div className="trip">
      {([0, 1] as const).map((end) => {
        const heading = end ? "Destino" : "Origen";
        const text = label(ends[end]);
        return (
          <div
            key={end}
            className={
              "field" +
              (end ? " to" : " from") +
              (!text && target === end ? " next" : "")
            }
          >
            <button
              className="pick"
              aria-label={heading + ": " + (text ?? "buscar")}
              onClick={() => search(end)}
            >
              <i />
              <span className={text ? "" : "empty"}>
                {text ?? (end ? "¿A dónde vas?" : "¿Desde dónde sales?")}
              </span>
            </button>
            {text && (
              <button
                className="clear"
                aria-label={"Borrar " + heading.toLowerCase()}
                onClick={() => clear(end)}
              >
                <X size={17} />
              </button>
            )}
          </div>
        );
      })}
      <button
        className="swap"
        aria-label="Intercambiar origen y destino"
        disabled={!ends[0] && !ends[1]}
        onClick={swap}
      >
        <ArrowUpDown size={19} />
      </button>
    </div>
  );
}
