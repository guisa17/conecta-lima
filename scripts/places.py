"""Build the offline place index from the same OpenStreetMap extracts as walking."""
import argparse
import json
import unicodedata
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from xml.etree import ElementTree as ET

from scripts.station_access import allowed

PUBLIC = ("shop", "amenity", "leisure", "tourism", "office", "historic", "healthcare")
STREETS = {"primary", "secondary", "tertiary", "residential", "living_street",
           "unclassified", "pedestrian"}


def metres(a, b):
    return (((a[0] - b[0]) * 108800) ** 2 + ((a[1] - b[1]) * 111200) ** 2) ** 0.5


def fold(text):
    plain = unicodedata.normalize("NFD", text.lower())
    return "".join(c for c in plain if c.isalnum())


def describe(tags, area=False):
    """Return the label and detail of a public place or a full address."""
    if not allowed(tags) or tags.get("access") not in (None, "yes", "permissive"):
        return None
    number, street = tags.get("addr:housenumber"), tags.get("addr:street", "")
    address = f"{street} {number}" if street and number else ""
    # The outline of a neighbourhood says little about where it is.
    public = any(tags.get(key, "no") != "no" for key in PUBLIC) or (
        tags.get("place") == "square" if area else "place" in tags)
    name = tags.get("name") if public and not tags.get("public_transport") else None
    if not name and not address:
        return None
    label = tags.get("short_name") or name if name else address
    parts = (name, tags.get("alt_name"), address or street, tags.get("addr:city"))
    return label, " · ".join(dict.fromkeys(p for p in parts if p and p != label))


def read(file):
    """List named points and street vertices in one extract."""
    nodes, ways, places, streets = {}, {}, {}, {}
    for element in ET.parse(file).getroot():
        kind, key = element.tag, element.get("id")
        tags = {tag.get("k"): tag.get("v") for tag in element.findall("tag")}
        if kind == "node":
            points = nodes[key] = [
                (round(float(element.get("lon")), 6), round(float(element.get("lat")), 6))]
        elif kind == "way":
            refs = [node.get("ref") for node in element.findall("nd")]
            points = ways[key] = [nodes[ref][0] for ref in refs if ref in nodes]
            if tags.get("highway") in STREETS:
                if tags.get("name") and allowed(tags):
                    streets[key] = tags["name"], points
                continue
            if refs[0] != refs[-1]:
                continue
        elif kind == "relation":
            # Any known vertex of the outline is a valid point of the place.
            points = [point for member in element.findall("member")
                      if member.get("type") == "way" and member.get("role") != "inner"
                      for point in ways.get(member.get("ref"), ())]
        else:
            continue
        text = describe(tags, kind != "node")
        if text and points:
            places.setdefault((kind, key), (*text, []))[2].extend(points)
    return places, streets


def build(parts, walking, stations):
    cells = {}
    for graph in walking.values():
        for x, y, _ in graph["tree"]:
            cells.setdefault((round(x * 500), round(y * 500)), set()).add((x, y))

    def gap(point):
        i, j = round(point[0] * 500), round(point[1] * 500)
        return min((metres(point, other) for u in range(i - 1, i + 2)
                    for v in range(j - 1, j + 2) for other in cells.get((u, v), ())),
                   default=float("inf"))

    places, streets = {}, {}
    for found, named in parts:
        # Extracts overlap, and a large outline may span several of them.
        for key, (label, detail, points) in found.items():
            places.setdefault(key, (label, detail, []))[2].extend(points)
        for key, (name, points) in named.items():
            streets.setdefault(key, (name, []))[1].extend(points)
    # Prefer an outline vertex near the walking network over a centroid.
    rows = [[label, detail, min(points, key=gap)] for label, detail, points in places.values()]
    # A long street gets one entry for each station it passes.
    near = {}
    for name, points in streets.values():
        for point in points:
            away = gap(point)
            if away > 40:
                continue
            station = min(stations, key=lambda key: metres(point, stations[key]))
            key = fold(name), station
            best = away, metres(point, stations[station]), name, point
            near[key] = min(near.get(key, best), best)
    rows += [[name, "", point] for _, _, name, point in near.values()]
    # The same place is often mapped twice, as a point and as an outline.
    kept = {}
    for row in sorted(rows, key=lambda row: (-len(row[1]), row)):
        same = kept.setdefault(fold(row[0]), [])
        if all(metres(row[2], other[2]) > 60 for other in same):
            same.append(row)
    return sorted(row for same in kept.values() for row in same)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("extracts", type=Path, nargs="+")
    args = parser.parse_args()
    walking = json.loads((args.directory / "walking.json").read_text(encoding="utf8"))
    pins = json.loads((args.directory / "stations.osm.geojson").read_text(encoding="utf8"))
    stations = {pin["properties"]["stationId"]: pin["geometry"]["coordinates"]
                for pin in pins["features"]}
    with ProcessPoolExecutor(4) as pool:
        rows = build(pool.map(read, sorted(args.extracts)), walking, stations)
    (args.directory / "places.json").write_text(
        json.dumps(rows, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8", newline="\n")
    print(len(rows), "places")
