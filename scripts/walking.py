"""Build bounded, offline shortest-path trees toward station candidates."""
import argparse
import heapq
import json
import math
from collections import defaultdict
from pathlib import Path

from scripts.station_access import allowed, delta, read_map


STREETS = {"residential", "unclassified", "tertiary", "secondary", "service", "primary"}


def pedestrian_edges(nodes, ways):
    incoming = defaultdict(dict)
    for refs, tags in ways.values():
        if tags.get("highway") in STREETS:
            # Keep only explicitly mapped sidewalks on both sides.
            both = (tags.get("sidewalk") == "both" or tags.get("sidewalk:both") == "yes"
                    or tags.get("sidewalk:left") == tags.get("sidewalk:right") == "yes")
            if not both or any(tags.get(k) in {"separate", "no", "none"} for k in
                               ("sidewalk", "sidewalk:both", "sidewalk:left", "sidewalk:right")):
                continue
        elif tags.get("highway") == "cycleway":
            if tags.get("foot") not in {"yes", "designated"}:
                continue
        elif tags.get("highway") not in {"footway", "steps", "pedestrian", "path", "living_street"}:
            continue
        if tags.get("access") not in {None, "yes", "permissive", "designated"}:
            continue
        if not allowed(tags) or tags.get("area") == "yes" or tags.get("construction"):
            continue
        if tags.get("foot", "yes") not in {"yes", "designated", "permissive"}:
            continue
        direction = tags.get("oneway:foot", "no")
        for a, b in zip(refs, refs[1:]):
            if not all(i in nodes and allowed(nodes[i][1]) for i in (a, b)):
                continue
            length = math.hypot(*delta(nodes[a][0], nodes[b][0]))
            if not length:
                continue
            if direction in {"no", "0", "false", "yes", "1", "true"}:
                incoming[b][a] = length
            if direction in {"no", "0", "false", "-1"}:
                incoming[a][b] = length
    return incoming


def routes(nodes, incoming, candidates, limit=2000):
    # Reverse multi-source Dijkstra. Each parent is already finalized when
    # appended. Negative parent values encode the chosen access index.
    queue = []
    best = {}
    for index, candidate in enumerate(candidates):
        key = candidate["node"]
        if list(nodes[key][0]) != candidate["position"]:
            raise ValueError("Access and walking snapshots differ")
        if incoming.get(key):
            heapq.heappush(queue, (0, index, key, -1 - index))
            best[key] = 0
    tree = []
    visited = {}
    while queue:
        distance, index, node, parent = heapq.heappop(queue)
        if node in visited:
            continue
        visited[node] = len(tree)
        tree.append([*nodes[node][0], parent])
        for neighbor, length in incoming.get(node, {}).items():
            total = distance + length
            if total <= limit and total < best.get(neighbor, math.inf):
                best[neighbor] = total
                heapq.heappush(queue, (total, index, neighbor, visited[node]))
    # Retain non-tree links too, so a start halfway down a block can
    # approach either endpoint when pedestrian direction permits it.
    edges = []
    for target, t in visited.items():
        for source in incoming.get(target, {}):
            if source in visited:
                edges.append([visited[source], t])
    return {"tree": tree, "edges": edges}


def reverse_edges(incoming):
    # Searching from station roots on the original outgoing arcs finds
    # legal paths from the station to the final destination.
    outgoing = defaultdict(dict)
    for target, sources in incoming.items():
        for source, length in sources.items():
            outgoing[source][target] = length
    return outgoing


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("extracts", nargs="+", type=Path)
    args = parser.parse_args()
    nodes, ways, _ = read_map(args.extracts, (*STREETS, "living_street", "cycleway"))
    incoming = pedestrian_edges(nodes, ways)
    outgoing = reverse_edges(incoming)
    access = json.loads((args.directory / "access.json").read_text(encoding="utf8"))
    output = {}
    for station, candidates in access.items():
        graph = routes(nodes, incoming, candidates)
        graph["egress"] = routes(nodes, outgoing, candidates)
        output[station] = graph
        print(station, len(graph["tree"]), len(graph["edges"]))
    target = args.directory / "walking.json"
    tmp = target.with_suffix(".tmp")
    tmp.write_text(json.dumps(output, separators=(",", ":")), encoding="utf8")
    tmp.replace(target)


if __name__ == "__main__":
    main()
