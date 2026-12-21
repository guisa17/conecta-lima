"""Extract provisional station connections from local OSM XML, offline."""
import argparse
import json
import math
from collections import defaultdict
from pathlib import Path
from xml.etree import ElementTree as ET


def read_map(paths, extra_highways=()):
    nodes, ways, areas = {}, {}, {}
    for path in sorted(paths):
        root = ET.parse(path).getroot()
        for element in root:
            if element.tag not in {"node", "way", "relation"}:
                continue
            key = int(element.get("id"))
            tags = {t.get("k"): t.get("v") for t in element.findall("tag")}
            if element.tag == "node":
                nodes[key] = ((float(element.get("lon")), float(element.get("lat"))), tags)
            elif element.tag == "way" and tags.get("highway") in {
                "footway", "pedestrian", "steps", "path", "bus_stop", *extra_highways
            }:
                ways[key] = ([int(n.get("ref")) for n in element.findall("nd")], tags)
            elif element.tag == "relation" and tags.get("public_transport") == "stop_area":
                areas[key] = {int(m.get("ref")) for m in element.findall("member")
                              if m.get("type") == "node"}
    return nodes, ways, areas


def allowed(tags):
    return tags.get("access") not in {"no", "private", "customers", "staff"} and (
        tags.get("foot") not in {"no", "private"} and not tags.get("barrier")
    )


def delta(a, b):
    return (b[0] - a[0]) * 108800, (b[1] - a[1]) * 111200


def extract(nodes, ways, areas, pins, review):
    links = defaultdict(set)
    for way, (refs, tags) in ways.items():
        if allowed(tags):
            for ref in refs:
                links[ref].add(way)
    result = {}
    for pin in pins:
        props = pin["properties"]
        station = props["stationId"]
        origin = pin["geometry"]["coordinates"]
        source = int(props["source"].rsplit("/", 1)[1])
        edits = review.get(station, {})
        matches = {key for key, refs in areas.items() if source in refs}
        matches.update(edits.get("areas", []))
        members = set().union(*(areas[key] for key in matches))
        controls = {i for i in members if i in nodes and
                    nodes[i][1].get("barrier") == "turnstile"}
        controls.update(edits.get("controls", []))
        controls.difference_update(edits.get("exclude", []))
        candidates = set(edits.get("junctions", []))
        tagged = {i for i in members if i in nodes and
                  nodes[i][1].get("entrance") in {"yes", "main"}}
        if tagged:
            candidates.update(tagged)
        elif not candidates:
            for control in controls:
                if nodes[control][1].get("barrier") != "turnstile":
                    raise ValueError(f"Stale control for {station}")
                for way in links[control]:
                    refs, tags = ways[way]
                    if tags["highway"] != "footway":
                        continue
                    # Inspect the short end of the control aisle only.
                    def distance(i):
                        return math.hypot(*delta(nodes[control][0], nodes[i][0]))
                    end = min((refs[0], refs[-1]), key=distance)
                    segment = sorted([refs.index(end), refs.index(control)])
                    if distance(end) <= 10 and all(
                        allowed(nodes[j][1]) for j in refs[segment[0]:segment[1]+1] if j != control
                    ):
                        candidates.add(end)

        rows = []
        for i in sorted(candidates):
            position, tags = nodes[i]
            if not allowed(tags) or tags.get("entrance") in {"no", "exit", "emergency", "service"}:
                continue
            if len(links[i]) < 2 or not any(
                ways[w][1]["highway"] != "bus_stop" for w in links[i]
            ):
                continue
            dx, dy = delta(origin, position)
            metres = round(math.hypot(dx, dy))
            if metres > 300:
                continue
            evidence = "tagged" if tags.get("entrance") in {"yes", "main"} else "junction"
            rows.append(dict(node=i, ways=sorted(links[i]), position=position,
                             metres=metres, evidence=evidence))
        result[station] = sorted(rows, key=lambda r: r["metres"])
    if set(review) - result.keys():
        raise ValueError("Unknown station in review file")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("extracts", nargs="+", type=Path)
    args = parser.parse_args()
    def read(name):
        return json.loads((args.directory / name).read_text(encoding="utf8"))
    pins = read("stations.osm.geojson")["features"]
    data = extract(*read_map(args.extracts), pins, read("access-review.json"))
    if len(data) != len(pins):
        raise ValueError("Duplicate station IDs")
    for station, rows in data.items():
        print(station, len(rows), [r["metres"] for r in rows])
    print(len(data), "stations,", sum(map(len, data.values())), "candidates")
    target = args.directory / "access.json"
    tmp = target.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, indent=2), encoding="utf8")
    tmp.replace(target)


if __name__ == "__main__":
    main()
