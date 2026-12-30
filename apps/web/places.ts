import type { Station } from "./network.ts";
import { distance, type Position } from "./walking.ts";

export type Place = {
  label: string;
  detail: string;
  district: string;
  position: Position;
};
// Columns share the repeated parts, so the file is smaller to send and read.
export type PlaceFile = {
  labels: string;
  details: string;
  districts: string[];
  district: number[];
  lon: number[];
  lat: number[];
  // One digit per place: 2 for a common destination, 1 for a known place.
  weight: string;
};
// A searched place or the device location. The device flag keeps its area
// away from the remote map.
export type Spot = {
  position: Position;
  label: string;
  district?: string;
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

const kinds = new Set(
  (
    "avenida av jiron calle ca pasaje alameda paseo malecon prolongacion " +
    "carretera autopista ovalo plaza parque de del la las los el y"
  ).split(" "),
);
// Folds the whole list at once. Each place keeps one line and each part of its
// text ends with a mark, so a word search runs over a single string.
const PART = "\u0001",
  DISTRICT = "\u0002";
export type Index = {
  labels: string[];
  details: string[];
  districts: string[];
  file: PlaceFile;
  text: string;
  lines: string[];
};
export function createIndex(file: PlaceFile): Index {
  const labels = file.labels.split("\n"),
    details = file.details.split("\n");
  const text = labels
    .map(
      (label, i) =>
        label +
        PART +
        details[i].replaceAll(" · ", PART) +
        DISTRICT +
        file.districts[file.district[i]],
    )
    .join("\n")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\n\u0001\u0002]+/gu, " ")
    .replace(/ ?([\n\u0001\u0002]) ?/g, "$1 ")
    .replace(
      / (jr|psje|urb)(?![\p{L}\p{N}])/gu,
      (_, word) => " " + abbreviations[word],
    );
  const all = " " + text.trimStart();
  return {
    labels,
    details,
    districts: file.districts,
    file,
    text: all,
    lines: all.split("\n"),
  };
}
type Row = Place & { weight?: number };
export function fromRows(rows: Row[]) {
  const districts = [...new Set(rows.map((row) => row.district))];
  return createIndex({
    labels: rows.map((row) => row.label).join("\n"),
    details: rows.map((row) => row.detail).join("\n"),
    districts,
    district: rows.map((row) => districts.indexOf(row.district)),
    lon: rows.map((row) => row.position[0]),
    lat: rows.map((row) => row.position[1]),
    weight: rows.map((row) => row.weight ?? 0).join(""),
  });
}
export const placeAt = (index: Index, i: number): Place => ({
  label: index.labels[i],
  detail: index.details[i],
  district: index.districts[index.file.district[i]],
  position: [index.file.lon[i], index.file.lat[i]],
});
const starts = (words: string) =>
  words
    .split(" ")
    .filter(Boolean)
    .map((word) => " " + word);
// Visits the lines that hold the longest word before checking the others.
function* candidates({ text, lines }: Index, words: string[]) {
  const key = words.reduce((a, b) => (b.length > a.length ? b : a));
  let row = 0,
    end = lines[0].length;
  for (let at = text.indexOf(key); at >= 0; at = text.indexOf(key, end)) {
    while (at > end) end += lines[++row].length + 1;
    if (words.every((word) => lines[row].includes(word))) yield row;
  }
}
// "avenida larco" also starts with "larco".
function named(label: string, query: string) {
  const wanted = untyped(query) || query;
  let rest = label;
  while (!rest.startsWith(" " + wanted)) {
    const next = rest.indexOf(" ", 1);
    if (next < 0 || !kinds.has(rest.slice(1, next))) return false;
    rest = rest.slice(next);
  }
  return true;
}
// Every word must start a word of the label, the detail or the district. An
// address needs its street and its number together.
export function find(index: Index, query: string, limit = 20) {
  const wanted = fold(query);
  if (!wanted) return [];
  const exact = address(query);
  const words = starts(
    exact
      ? [untyped(exact.street), exact.block ?? exact.number, exact.near].join(
          " ",
        )
      : wanted,
  );
  const number =
    exact &&
    new RegExp(
      (exact.block === undefined
        ? " " + exact.number
        : " (cuadra|cdra) " + exact.block) + "[a-z]?(?![\\p{L}\\p{N}])",
      "u",
    );
  const matches: { row: number; score: number }[] = [];
  for (const row of candidates(index, words)) {
    const line = index.lines[row];
    const label = line.slice(0, line.indexOf(PART));
    let score;
    if (exact) {
      const fits = (part: string) =>
        number!.test(part) && onStreet(part, exact.street);
      if (!line.split(DISTRICT)[0].split(PART).some(fits)) continue;
      score = fits(label) ? 0 : 1;
    } else if (words.every((word) => label.includes(word))) {
      // A common destination goes before labels that match a little better.
      score =
        (label === " " + wanted ? -4 : named(label, wanted) ? 0 : 2) -
        [0, 1, 3][Number(index.file.weight[row])];
    } else score = 6;
    matches.push({ row, score: score * 1000 + Math.min(999, label.length) });
  }
  return matches
    .sort((a, b) => a.score - b.score || a.row - b.row)
    .slice(0, limit)
    .map(({ row }) => placeAt(index, row));
}

const types = new Set(
  "avenida av jiron calle ca pasaje alameda paseo malecon carretera".split(" "),
);
const untyped = (text: string) =>
  text
    .split(" ")
    .filter((word) => !types.has(word))
    .join(" ");
// Many records leave out the type of street, but another type is another street.
function onStreet(part: string, street: string) {
  if (starts(street).every((word) => part.includes(word))) return true;
  return (
    !part.split(" ").some((word) => types.has(word)) &&
    starts(untyped(street)).every((word) => part.includes(word))
  );
}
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
    // What follows the number usually names the district.
    near: words.slice(at + 1).join(" "),
  };
}

type Numbered = { number: number; position: Position };
type Street = {
  name: string;
  district: string;
  text: string;
  numbers: Numbered[];
};
const numbered = new WeakMap<Index, Street[]>();
// Numbers of a street name count only within their district.
function streetsOf(index: Index) {
  let streets = numbered.get(index);
  if (!streets) {
    const found = new Map<string, Street>();
    index.labels.forEach((label, i) => {
      const detail = index.details[i];
      if (!/\d/.test(label) && !/\d/.test(detail)) return;
      for (const part of [label, ...detail.split(" · ")]) {
        const match = /^(.*\p{L}.*) (\d{1,5})[a-z]?$/iu.exec(part);
        if (!match) continue;
        const text = " " + fold(match[1]);
        // "Colegio No. 868" is a name, not an address.
        if (/ (no|nro|n)$/.test(text)) continue;
        const { district, position } = placeAt(index, i);
        const key = text + DISTRICT + district;
        if (!found.has(key))
          found.set(key, { name: match[1], district, text, numbers: [] });
        found.get(key)!.numbers.push({ number: Number(match[2]), position });
        break;
      }
    });
    streets = [...found.values()];
    for (const street of streets)
      street.numbers.sort((a, b) => a.number - b.number);
    numbered.set(index, streets);
  }
  return streets;
}
// Numbers advance about 100 per block of 100 m. Two known numbers can place
// the ones between them when their distance agrees with that.
export function approximate(index: Index, query: string, limit = 3) {
  const wanted = address(query);
  if (!wanted) return [];
  const { number, block } = wanted;
  const near = starts(wanted.near);
  const streets = streetsOf(index).filter(({ text }) =>
    onStreet(text, wanted.street),
  );
  const within = (district: string) =>
    near.every((word) => (" " + fold(district)).includes(word));
  // Words that name no district say nothing about where the street is.
  const known = index.districts.some(within);
  const results: { spot: Spot; span: number }[] = [];
  for (const { name, district, numbers } of streets) {
    if (known && !within(district)) continue;
    const add = (position: Position, span: number, estimated: string) =>
      results.push({
        span,
        spot: {
          position,
          label:
            name + " " + (block === undefined ? number : "cuadra " + block),
          district,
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

export type Answer = {
  query: string;
  results: Place[];
  // Estimated addresses, or else streets without that number.
  guesses: Spot[];
  streets: Place[];
};
export function search(index: Index, query: string): Answer {
  const results = find(index, query);
  // An address missing from the map sits between its known neighbours.
  const guesses = results.length ? [] : approximate(index, query);
  const wanted = address(query);
  const streets =
    wanted && !results.length && !guesses.length
      ? ([wanted.street + " " + wanted.near, wanted.street]
          .map((text) => find(index, text, 5))
          .find((found) => found.length) ?? [])
      : [];
  return { query, results, guesses, streets };
}
