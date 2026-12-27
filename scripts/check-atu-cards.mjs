// Compare the live ATU service cards with the fingerprints of the ones that
// were transcribed. With --record, and only when every card is unchanged,
// move the consultation date to today. This never edits a schedule.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const root = new URL("../data/metropolitano/atu/", import.meta.url);
const sha = (value) => createHash("sha256").update(value).digest("hex");

export function compareCards(expected, actual) {
  const found = new Map(actual.map((card) => [card.id, card]));
  return expected
    .filter(({ id, text, image }) => {
      const card = found.get(id);
      return !card || card.text !== text || card.image !== image;
    })
    .map((card) => card.id);
}
export function visibleText(html) {
  return html
    .replace(/<(style|script)[\s\S]*?<\/\1>|<!--[\s\S]*?-->|<[^>]*>/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}
export function routeImage(html) {
  const images = [
    ...html.matchAll(/["'(]([^"'()]*imagenes\/[^"']+?\.(?:jpe?g|png))/gi),
  ]
    .map((match) => match[1])
    .filter((path) => !/banda|Img\.png|footer|logo|icon/i.test(path));
  return new Set(images).size === 1 ? images[0] : null;
}
async function get(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(40000) });
  if (!response.ok) throw Error(url + " returned " + response.status);
  return Buffer.from(await response.arrayBuffer());
}
export async function fingerprint({ id, locator }) {
  const html = (await get(locator)).toString("utf8");
  const image = routeImage(html);
  if (!image) throw Error(id + ": expected one route image");
  return {
    id,
    text: sha(visibleText(html)),
    image: sha(await get(new URL(image, locator))),
  };
}
async function main() {
  const path = new URL("service-patterns.json", root);
  const data = JSON.parse(readFileSync(path, "utf8"));
  const expected = JSON.parse(
    readFileSync(new URL("cards.json", root), "utf8"),
  );
  const cards = await Promise.all(data.sources.map(fingerprint));
  const changed = compareCards(expected, cards);
  if (changed.length) {
    console.error("Review these cards by hand:", changed.join(", "));
    process.exitCode = 1;
    return;
  }
  console.log(cards.length, "cards unchanged");
  if (!process.argv.includes("--record")) return;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
  }).format(new Date());
  if (data.validity.through === today) return;
  data.revision = "qr-" + today + "-r1";
  data.validity = { from: today, through: today };
  for (const source of data.sources) source.recordedOn = today;
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
  console.log("Recorded", today);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main();
