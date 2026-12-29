import type { Station } from "./network.ts";
import { distance, type Position } from "./walking.ts";

export type Place = [label: string, detail: string, position: Position];
// A searched place or the device location. The device flag keeps its area
// away from the remote map.
export type Spot = {
  position: Position;
  label: string;
  device?: true;
  // Explains how an address missing from the map was placed.
  estimated?: string;
};
export const fromDevice = (value: string | Position | Spot) =>
  typeof value === "object" && "device" in value;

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

const kinds = new Set(
  (
    "avenida av jiron calle ca pasaje alameda paseo malecon prolongacion " +
    "carretera autopista ovalo plaza parque de del la las los el y"
  ).split(" "),
);
// "Av. Arequipa 2450, Lince" or "Arequipa cuadra 24".
export function address(query: string) {
  const words = fold(query)
    .split(" ")
    .filter((word) => !["nro", "no", "numero"].includes(word));
  const at = words.findLastIndex((word) => /^\d{1,5}$/.test(word));
  if (at < 1) return;
  const block = ["cuadra", "cdra"].includes(words[at - 1]);
  const street = words.slice(0, block ? at - 1 : at);
  // "Av. 28 de Julio" names a street, not a number.
  if (street.every((word) => kinds.has(word))) return;
  const number = Number(words[at]);
  return {
    street: street.join(" "),
    number: block ? number * 100 + 50 : number,
    block: block ? number : undefined,
  };
}

type Numbered = { number: number; position: Position };
type Street = { name: string; text: string; numbers: Numbered[] };
const numbered = new WeakMap<Place[], Street[]>();
function streetsOf(places: Place[]) {
  let streets = numbered.get(places);
  if (!streets) {
    const found = new Map<string, Street>();
    for (const [label, detail, position] of places)
      for (const part of [label, ...detail.split(" · ")]) {
        const match = /^(.*\p{L}.*) (\d{1,5})[a-z]?$/iu.exec(part);
        if (!match) continue;
        const text = " " + fold(match[1]);
        // "Colegio No. 868" is a name, not an address.
        if (/ (no|nro|n)$/.test(text)) continue;
        if (!found.has(text))
          found.set(text, { name: match[1], text, numbers: [] });
        found.get(text)!.numbers.push({ number: Number(match[2]), position });
        break;
      }
    streets = [...found.values()];
    for (const street of streets)
      street.numbers.sort((a, b) => a.number - b.number);
    numbered.set(places, streets);
  }
  return streets;
}
// Numbers advance about 100 per block of 100 m. Two known numbers can place
// the ones between them when their distance agrees with that.
export function approximate(places: Place[], query: string, limit = 3) {
  const wanted = address(query);
  if (!wanted) return [];
  const { number, block } = wanted;
  const words = wanted.street.split(" ").map((word) => " " + word);
  const results: { spot: Spot; span: number }[] = [];
  for (const { name, text, numbers } of streetsOf(places)) {
    if (!words.every((word) => text.includes(word))) continue;
    const add = (position: Position, span: number, estimated: string) =>
      results.push({
        span,
        spot: {
          position,
          label:
            name + " " + (block === undefined ? number : "cuadra " + block),
          estimated,
        },
      });
    for (const low of numbers) {
      if (low.number > number) break;
      if (number - low.number > 300) continue;
      for (const high of numbers) {
        const span = high.number - low.number;
        if (high.number < number || high.number - number > 300) continue;
        const metres = distance(low.position, high.position);
        if (metres > span * 1.7 + 60 || metres < span * 0.3 - 60) continue;
        const t = span ? (number - low.number) / span : 0;
        add(
          [
            low.position[0] + t * (high.position[0] - low.position[0]),
            low.position[1] + t * (high.position[1] - low.position[1]),
          ],
          span,
          span
            ? "entre los números " + low.number + " y " + high.number
            : "junto al número " + low.number,
        );
      }
    }
    for (const near of numbers) {
      const span = Math.abs(near.number - number);
      // Prefer a pair of numbers over a single neighbour.
      if (span <= 60)
        add(near.position, 300 + span, "cerca del número " + near.number);
    }
  }
  // The same name can exist in several districts.
  const kept: Spot[] = [];
  for (const { spot } of results.sort((a, b) => a.span - b.span))
    if (
      kept.length < limit &&
      kept.every((other) => distance(other.position, spot.position) > 400)
    )
      kept.push(spot);
  return kept;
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
