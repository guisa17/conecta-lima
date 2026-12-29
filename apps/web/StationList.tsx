import { Navigation } from "lucide-react";
import type { Endpoint } from "./journey";
import type { corridor, Station } from "./network";
import { metresText, type Spot } from "./places";
import type { Walk } from "./walking";

export type Near = { station: Station; metres: number; walk?: Walk };
const walkText = (metres: number) =>
  Math.max(1, Math.round(metres / 75)) + " min a pie";

// The line as a list. With the device position, the closest stations lead.
export default function StationList({
  rows,
  origin,
  here,
  near,
  pick,
}: {
  rows: ReturnType<typeof corridor>;
  origin: Endpoint;
  here?: Spot;
  near: Near[];
  pick: (value: string | Spot) => void;
}) {
  return (
    <div className="stations">
      {here && (
        <section className="near">
          {near.some((n) => n.walk) && (
            <button className="row" onClick={() => pick(here)}>
              <Navigation size={20} />
              <span>
                <b>Mi ubicación</b>
                <small>Compara la caminata a cada estación</small>
              </span>
            </button>
          )}
          <h3>Estaciones cerca de ti</h3>
          {near.map(({ station, metres, walk }) => (
            <button
              key={station.id}
              className="row"
              onClick={() => pick(station.id)}
            >
              <i />
              <b>{station.name}</b>
              <small>
                {walk
                  ? walkText(walk.metres)
                  : metresText(metres) + " en línea recta"}
              </small>
            </button>
          ))}
          <h3>Todas, de norte a sur</h3>
        </section>
      )}
      {rows.map(({ station, joined, branch }, i) => (
        <button
          key={station.id}
          className={
            "station" +
            (joined ? " joined" : "") +
            (rows[i + 1]?.joined ? " goes-on" : "")
          }
          disabled={station.id === origin}
          onClick={() => pick(station.id)}
        >
          <i />
          <span>
            {station.name}
            {branch && <small>Otro ramal desde {branch}</small>}
          </span>
          {station.id === origin && <small>Sales de aquí</small>}
        </button>
      ))}
    </div>
  );
}
