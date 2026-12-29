import type { Station } from "./network.ts";
import { distance, type Position } from "./walking.ts";

export type Place = [label: string, detail: string, position: Position];
// A searched place or the device location. The device flag keeps its area
// away from the remote map.
export type Spot = {
  position: Position;
  label: string;
  tolerance: number;
  device?: true;
};
export const fromDevice = (value: string | Position | Spot) =>
  typeof value === "object" && "device" in value;
// Buildings sit farther from the pavement than a tap on it.
export const SPOT_TOLERANCE = 40;

const abbreviations: Record<string, string> = {
  jr: "jiron",
  psje: "pasaje",
  urb: "urbanizacion",
};
export function fold(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => abbreviations[word] ?? word)
    .join(" ");
}

const folded = new WeakMap<Place, [string, string]>();
function text(place: Place) {
  let value = folded.get(place);
  if (!value)
    folded.set(place, (value = [" " + fold(place[0]), " " + fold(place[1])]));
  return value;
}
// Every word must start a word of the label or the detail.
export function find(places: Place[], query: string, limit = 20) {
  const wanted = fold(query);
  if (!wanted) return [];
  const words = wanted.split(" ").map((word) => " " + word);
  const matches: { place: Place; rank: number }[] = [];
  for (const place of places) {
    const [label, detail] = text(place);
    if (!words.every((word) => (label + detail).includes(word))) continue;
    const rank = label.startsWith(" " + wanted)
      ? 0
      : words.every((word) => label.includes(word))
        ? 1
        : 2;
    matches.push({ place, rank });
  }
  return matches
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        a.place[0].length - b.place[0].length ||
        a.place[0].localeCompare(b.place[0], "es"),
    )
    .slice(0, limit)
    .map(({ place }) => place);
}

export function nearby(stations: Station[], position: Position, limit = 3) {
  return stations
    .map((station) => ({
      station,
      metres: Math.round(distance(position, station.position)),
    }))
    .sort((a, b) => a.metres - b.metres)
    .slice(0, limit);
}
export function metresText(metres: number) {
  return metres < 1000
    ? metres + " m"
    : (metres / 1000).toFixed(1).replace(".", ",") + " km";
}

const problems: Record<number, string> = {
  1: "No diste permiso para usar tu ubicación. Puedes activarlo en los ajustes del navegador o buscar un lugar.",
  2: "El celular no pudo obtener tu ubicación. Busca un lugar o elige una estación.",
  3: "La ubicación tardó demasiado. Inténtalo de nuevo o busca un lugar.",
};
// Asked only on tap. The position stays in memory until the page closes.
// Rejects with a message for the passenger.
export function locate() {
  return new Promise<Spot>((resolve, reject) => {
    if (!navigator.geolocation) return reject(problems[2]);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          position: [coords.longitude, coords.latitude],
          label:
            "Mi ubicación (±" + metresText(Math.ceil(coords.accuracy)) + ")",
          tolerance: SPOT_TOLERANCE,
          device: true,
        }),
      ({ code }) => reject(problems[code] ?? problems[2]),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

let loading: Promise<Place[]> | undefined;
export function loadPlaces() {
  loading ??= fetch("places.json")
    .then((res) => {
      if (!res.ok) throw Error("Places unavailable");
      return res.json();
    })
    .then((data) => data.places as Place[])
    .catch((error) => {
      loading = undefined;
      throw error;
    });
  return loading;
}
