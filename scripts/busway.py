"""Trace each service pattern along its OpenStreetMap bus route, offline."""
import argparse
import heapq
import json
import math
from collections import defaultdict
from pathlib import Path
from xml.etree import ElementTree as ET

REACH = 150  # metres between a station pin and the lane that serves it
DETOUR = 10  # cost of leaving the mapped route or driving against its direction
TOLERANCE = 2  # metres lost when dropping nearly aligned points
# The extracts lack this direction. The Superexpreso links the same terminals.
BORROWED = {"expreso-3-southbound-naranjal": "SX"}
NAMED = {"lechucero": "L", "superexpreso": "SX", "superexpreso-norte": "SXN"}


def reference(service):
    """Return the OSM route number of a service."""
    kind, _, number = service.partition("-")
    if kind == "expreso":
        return "EX" + number
    return number.upper() if kind == "regular" else NAMED[service]


def read(files):
    nodes, ways, routes = {}, {}, defaultdict(dict)
    for file in sorted(files):
        for element in ET.parse(file).getroot():
            key = element.get("id")
            tags = {tag.get("k"): tag.get("v") for tag in element.findall("tag")}
            if element.tag == "node":
                nodes[key] = float(element.get("lon")), float(element.get("lat"))
            elif element.tag == "way" and "highway" in tags:
                ways[key] = [n.get("ref") for n in element.findall("nd")], tags
            elif (element.tag == "relation" and tags.get("route") == "bus"
                  and "Metropolitano" in tags.get("network", "") + tags.get("operator", "")):
                routes[tags.get("ref")][key] = {
                    m.get("ref") for m in element.findall("member")
                    if m.get("type") == "way" and not m.get("role").startswith("platform")}
    return nodes, ways, routes


def metres(a, b):
    return math.hypot((a[0] - b[0]) * 108800, (a[1] - b[1]) * 111200)


def closest(p, a, b):
    """Return the point of segment a-b closest to p."""
    dx, dy = (b[0] - a[0]) * 108800, (b[1] - a[1]) * 111200
    along = ((p[0] - a[0]) * 108800 * dx + (p[1] - a[1]) * 111200 * dy)
    t = max(0, min(1, along / ((dx * dx + dy * dy) or 1)))
    return a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])


def exclusive(tags):
    return tags["highway"] == "busway" or (
        tags["highway"] == "service" and tags.get("bus") in {"yes", "designated"})


def network(nodes, ways, route, pins):
    """Link the route and other bus lanes, with a stop point beside each pin."""
    links, stops = defaultdict(dict), defaultdict(dict)

    def link(a, b, cost):
        links[a][b] = min(cost, links[a].get(b, math.inf))

    for key, (refs, tags) in ways.items():
        if key not in route and not exclusive(tags):
            continue
        oneway = tags.get("oneway")
        points = [nodes[ref] for ref in refs if ref in nodes]
        for a, b in zip(points, points[1:]):
            cuts = {a, b}
            for station, pin in pins.items():
                point = closest(pin, a, b)
                if metres(pin, point) <= REACH:
                    stops[station][point] = metres(pin, point)
                    cuts.add(point)
            cuts = sorted(cuts, key=lambda p: metres(a, p))
            for p, q in zip(cuts, cuts[1:]):
                length = metres(p, q)
                link(p, q, length * (1 if key in route and oneway != "-1" else DETOUR))
                link(q, p, length * (1 if key in route and oneway != "yes" else DETOUR))
    return links, stops


def trace(links, stops, stations):
    """Return the cost and one line per pair of consecutive stops."""
    # Stop points are weighted so that a lane beside the pin wins.
    reached = {p: 3 * offset for p, offset in stops[stations[0]].items()}
    layers = []
    for station in stations[1:]:
        costs, previous = dict(reached), {}
        queue = [(cost, p) for p, cost in costs.items()]
        heapq.heapify(queue)
        targets = set(stops[station])
        while queue and targets:
            cost, p = heapq.heappop(queue)
            if cost > costs[p]:
                continue
            targets.discard(p)
            for q, length in links[p].items():
                if cost + length < costs.get(q, math.inf):
                    costs[q], previous[q] = cost + length, p
                    heapq.heappush(queue, (cost + length, q))
        reached = {p: costs[p] + 3 * offset
                   for p, offset in stops[station].items() if p in costs}
        layers.append(previous)
    if not reached:
        return math.inf, []
    end = min(reached, key=reached.get)
    total, lines = reached[end], []
    for previous in reversed(layers):
        line = [end]
        while line[-1] in previous:
            line.append(previous[line[-1]])
        end = line[-1]
        lines.append(line[::-1])
    return total, lines[::-1]


def simplify(line):
    if len(line) < 3:
        return line
    offsets = [metres(p, closest(p, line[0], line[-1])) for p in line]
    far = max(range(len(line)), key=offsets.__getitem__)
    if offsets[far] <= TOLERANCE:
        return [line[0], line[-1]]
    return simplify(line[:far + 1])[:-1] + simplify(line[far:])


def extract(files, pins, patterns):
    """Trace {pattern: (service, stations)} and report what each one used."""
    nodes, ways, routes = read(files)
    result, report = {}, {}
    for pattern, (service, stations) in patterns.items():
        # Both directions share a number. Driving the wrong one costs more.
        options = []
        for key, route in sorted(routes[BORROWED.get(pattern) or reference(service)].items()):
            links, stops = network(nodes, ways, route, pins)
            cost, lines = trace(links, stops, stations)
            options.append((cost, key, lines))
        cost, key, lines = min(options, default=(math.inf, "", []))
        if cost == math.inf:
            raise ValueError("No bus route for " + pattern)
        length = sum(metres(a, b) for line in lines for a, b in zip(line, line[1:]))
        report[pattern] = key, length, cost
        result[pattern] = [[[round(x, 5), round(y, 5)] for x, y in simplify(line)]
                           for line in lines]
    return result, report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("extracts", type=Path, nargs="+")
    args = parser.parse_args()
    pins = {f["properties"]["stationId"]: f["geometry"]["coordinates"]
            for f in json.loads((args.directory / "stations.osm.geojson").read_text(
                encoding="utf8"))["features"]}
    data = json.loads((args.directory.parent / "atu/service-patterns.json").read_text(
        encoding="utf8"))
    platforms = {p["id"]: p["stationId"] for p in data["platforms"]}
    patterns = {p["id"]: (p["serviceId"], [platforms[i] for i in p["platformIds"]])
                for p in data["patterns"]}
    result, report = extract(args.extracts, pins, patterns)
    for pattern, (key, length, cost) in report.items():
        print(pattern, "relation", key, round(length), "m, extra cost", round(cost - length))
    (args.directory / "busway.json").write_text(
        json.dumps(result, separators=(",", ":")), encoding="utf8")
    print(len(result), "patterns traced")


if __name__ == "__main__":
    main()
