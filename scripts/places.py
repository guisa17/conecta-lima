"""Build the offline place index of Lima and Callao from Overpass results."""
import argparse
import json
import re
import unicodedata
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from scripts.station_access import allowed

PUBLIC = ("shop", "amenity", "leisure", "tourism", "office", "historic", "healthcare")
STREETS = {"primary", "secondary", "tertiary", "residential", "living_street",
           "unclassified", "pedestrian", "trunk"}
# Destinations that many people look for come first among similar names.
MAJOR = {"amenity": {"hospital", "university", "bus_station"}, "shop": {"mall"},
         "aeroway": {"aerodrome", "terminal"}, "railway": {"station"}}

OVERPASS = "https://overpass-api.de/api/interpreter"
SETTINGS = "[out:json][timeout:280][maxsize:1000000000][bbox:-12.52,-77.20,-11.70,-76.62];"
QUERIES = {
    "named": '(nwr["addr:housenumber"]["addr:street"];'
             'nwr["name"][~"^(' + "|".join(PUBLIC) + ')$"~"."];nwr["name"]["place"];'
             'nwr["name"]["railway"="station"];nwr["iata"];nwr["aeroway"="terminal"];)->.all;'
             "node.all;out;way.all;out tags geom;rel.all;out geom;",
    "streets": 'way["highway"~"^(' + "|".join(sorted(STREETS)) + ')$"]["name"];out tags geom;',
    "districts": 'rel["boundary"="administrative"]["admin_level"~"^(6|8)$"];out geom;',
}


def download(folder):
    folder.mkdir(parents=True, exist_ok=True)
    for name, query in QUERIES.items():
        request = Request(OVERPASS, urlencode({"data": SETTINGS + query}).encode(),
                          {"User-Agent": "osm-place-index/1.0"})
        with urlopen(request, timeout=320) as response:
            content = response.read()
        # A query that runs out of time answers with a remark and partial data.
        if "remark" in json.loads(content):
            raise SystemExit("Incomplete answer for " + name)
        (folder / (name + ".json")).write_bytes(content)

PHONE = re.compile(r"\d{7}")


def metres(a, b):
    return (((a[0] - b[0]) * 108800) ** 2 + ((a[1] - b[1]) * 111200) ** 2) ** 0.5


def fold(text):
    plain = unicodedata.normalize("NFD", text.lower())
    return "".join(c for c in plain if c.isalnum())


def describe(tags, area=False):
    """Return the label and detail of a public place or a full address."""
    # Passengers do enter an airport whose grounds are private.
    airport = "iata" in tags
    if not airport and (
            not allowed(tags) or tags.get("access") not in (None, "yes", "permissive")):
        return None
    number, street = tags.get("addr:housenumber"), tags.get("addr:street", "")
    address = f"{street} {number}" if street and number else ""
    # The outline of a neighbourhood says little about where it is.
    public = airport or any(tags.get(key, "no") != "no" for key in PUBLIC) or (
        tags.get("railway") == "station") or (
        tags.get("place") == "square" if area else "place" in tags)
    name = tags.get("name") if public and not tags.get("public_transport") else None
    if not name and not address:
        return None
    short = tags.get("short_name", "")
    label = name or address
    if name and short and fold(short) not in fold(name):
        label += f" ({short.upper() if short.islower() else short})"
    # Bare numbers say nothing, and some records hold a phone number.
    label = " ".join(label.split())
    if not any(c.isalpha() for c in label) or PHONE.search(label):
        return None
    parts = (" ".join((part or "").split()) for part in (tags.get("alt_name"), address or street))
    return label, " · ".join(dict.fromkeys(
        p for p in parts if p and p not in (label, name) and not PHONE.search(p)))


def weight(tags):
    """Rank a common destination at 2 and a place with its own article at 1."""
    if any(tags.get(key) in values for key, values in MAJOR.items()):
        return 2
    return int("wikidata" in tags or "wikipedia" in tags)


def outline(element):
    """List the lines of an element as rounded positions."""
    if element["type"] == "node":
        return [[(round(element["lon"], 5), round(element["lat"], 5))]]
    parts = [element] if element["type"] == "way" else [
        m for m in element["members"] if m["type"] == "way" and m["role"] != "inner"]
    return [[(round(p["lon"], 5), round(p["lat"], 5)) for p in part.get("geometry", ()) if p]
            for part in parts]


class Area:
    """Answer whether a point is inside a boundary, with its edges sorted by latitude."""

    STEP = 0.002

    def __init__(self, element):
        self.name = element["tags"].get("name", "")
        self.bands = defaultdict(list)
        for member in element["members"]:
            line = [(p["lon"], p["lat"]) for p in member.get("geometry", ()) if p]
            for a, b in zip(line, line[1:]) if member["type"] == "way" else ():
                low, high = sorted((a[1], b[1]))
                for band in range(int(low // self.STEP), int(high // self.STEP) + 1):
                    self.bands[band].append((*a, *b))

    def __contains__(self, point):
        x, y = point
        inside = False
        for x1, y1, x2, y2 in self.bands.get(int(y // self.STEP), ()):
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                inside = not inside
        return inside


def locator(boundaries):
    """Return a function that names the district of a point in Lima or Callao."""
    level = defaultdict(list)
    for element in boundaries:
        level[element["tags"].get("admin_level")].append(Area(element))
    provinces = [area for area in level["6"] if area.name in ("Lima", "Callao")]
    known = {}

    def district(point):
        if point not in known:
            name = next((area.name for area in level["8"] if point in area), None)
            if name and not any(point in area for area in provinces):
                name = None
            known[point] = "Cercado de Lima" if name == "Lima" else name
        return known[point]
    return district


def build(named, ways, boundaries, walking, stations):
    """Return [label, detail, district, position, weight] rows."""
    cells = defaultdict(set)
    for x, y in walking["nodes"]:
        cells[round(x * 500), round(y * 500)].add((x, y))

    def gap(point):
        i, j = round(point[0] * 500), round(point[1] * 500)
        return min((metres(point, other) for u in range(i - 1, i + 2)
                    for v in range(j - 1, j + 2) for other in cells.get((u, v), ())),
                   default=float("inf"))

    def middle(points):
        x = sum(p[0] for p in points) / len(points)
        y = sum(p[1] for p in points) / len(points)
        return min(points, key=lambda p: (metres(p, (x, y)), p))

    # The middle of an airport is a runway. Its open terminal says more.
    terminals = [middle(lines[0]) for element in named
                 if element["tags"].get("aeroway") == "terminal"
                 and "closed" not in element["tags"].get("name", "").lower()
                 and (lines := outline(element))]
    district = locator(boundaries)
    rows = []
    for element in named:
        lines = [line for line in outline(element) if line]
        area = element["type"] != "node"
        if not lines or (element["type"] == "way" and lines[0][0] != lines[0][-1]):
            continue
        text = describe(element["tags"], area)
        if not text:
            continue
        points = [point for line in lines for point in line]
        # Prefer an outline vertex near the walking network over the middle.
        point = min(points, key=lambda p: (gap(p), p))
        if gap(point) == float("inf"):
            low, high = (tuple(f(p[i] for p in points) for i in (0, 1)) for f in (min, max))
            point = tuple(round((a + b) / 2, 5) for a, b in zip(low, high))
        if "iata" in element["tags"]:
            point = min((t for t in terminals if metres(t, point) < 3000),
                        key=lambda t: metres(t, point), default=point)
        if place := district(point):
            rows.append([*text, place, point, weight(element["tags"])])
    # A street gets one entry per district, or one for each station it passes there.
    near, whole = {}, defaultdict(set)
    for way in ways:
        tags = way["tags"]
        if tags.get("highway") not in STREETS or not tags.get("name") or not allowed(tags):
            continue
        for point in outline(way)[0]:
            place = district(point)
            if not place:
                continue
            key = fold(tags["name"]), place
            whole[key].add((point, tags["name"]))
            away = gap(point)
            if away > 40:
                continue
            station = min(stations, key=lambda name: metres(point, stations[name]))
            best = away, metres(point, stations[station]), tags["name"], point
            entries = near.setdefault(key, {})
            entries[station] = min(entries.get(station, best), best)
    for key, points in whole.items():
        if key in near:
            found = [(name, point) for _, _, name, point in near[key].values()]
        else:
            point = middle([point for point, _ in sorted(points)])
            found = [(min(name for other, name in points if other == point), point)]
        rows += [[name, "", key[1], point, 0] for name, point in found]
    # The same place is often mapped twice, as a point and as an outline.
    kept = defaultdict(list)
    for row in sorted(rows, key=lambda row: (-row[4], -len(row[1]), row)):
        same = kept[fold(row[0])]
        if all(metres(row[3], other[3]) > 60 for other in same):
            same.append(row)
    return sorted(row for same in kept.values() for row in same)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("results", type=Path, help="folder with the Overpass results")
    parser.add_argument("--download", action="store_true", help="fetch the results first")
    args = parser.parse_args()
    if args.download:
        download(args.results)

    def load(path):
        return json.loads(path.read_text(encoding="utf8"))
    walking = load(args.directory / "walking.json")
    pins = load(args.directory / "stations.osm.geojson")
    stations = {pin["properties"]["stationId"]: pin["geometry"]["coordinates"]
                for pin in pins["features"]}
    results = [load(args.results / (name + ".json")) for name in ("named", "streets", "districts")]
    rows = build(*(result["elements"] for result in results), walking, stations)
    districts = sorted({row[2] for row in rows})
    lines = [json.dumps([label, detail, districts.index(place), *point] + [rank] * (rank > 0),
                        ensure_ascii=False, separators=(",", ":"))
             for label, detail, place, point, rank in rows]
    (args.directory / "places.json").write_text(
        '{"date":' + json.dumps(results[0]["osm3s"]["timestamp_osm_base"][:10])
        + ',"districts":' + json.dumps(districts, ensure_ascii=False)
        + ',"places":[\n' + ",\n".join(lines) + "\n]}\n", encoding="utf8", newline="\n")
    print(len(rows), "places in", len(districts), "districts")
