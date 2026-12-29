"""Build one offline walking network around the station candidates."""
import argparse
import heapq
import json
import math
from collections import defaultdict
from pathlib import Path

from scripts.station_access import allowed, delta, read_map


PATHS = {"footway", "steps", "pedestrian", "path", "living_street"}
STREETS = {"residential", "unclassified", "tertiary", "secondary", "service", "primary"}
SIDEWALKS = ("sidewalk", "sidewalk:both", "sidewalk:left", "sidewalk:right")
FORWARD, BACKWARD, STREET = 1, 2, 4


def walkable(tags):
    """Return None, 0 for a mapped path or STREET for a plain street."""
    kind = tags.get("highway")
    if tags.get("access") not in {None, "yes", "permissive", "designated"}:
        return None
    if not allowed(tags) or tags.get("area") == "yes" or tags.get("construction"):
        return None
    if tags.get("foot", "yes") not in {"yes", "designated", "permissive"}:
        return None
    if kind in PATHS:
        return 0
    if kind == "cycleway":
        return 0 if tags.get("foot") in {"yes", "designated"} else None
    # A sidewalk mapped on its own replaces the centerline.
    if kind not in STREETS or any(tags.get(k) in {"separate", "no", "none"} for k in SIDEWALKS):
        return None
    if (tags.get("sidewalk") == "both" or tags.get("sidewalk:both") == "yes"
            or tags.get("sidewalk:left") == tags.get("sidewalk:right") == "yes"):
        return 0
    # Without a mapped sidewalk, keep only streets open to the public.
    if (tags.get("service") not in {None, "alley"} or tags.get("tunnel", "no") != "no"
            or tags.get("motorroad") == "yes"
            or any(tags.get(k) in {"yes", "designated"} for k in ("bus", "psv"))):
        return None
    return STREET


def links(nodes, ways):
    """Return {(a, b): [metres, flags]} with a < b."""
    result = {}
    for refs, tags in ways.values():
        street = walkable(tags)
        if street is None:
            continue
        direction = tags.get("oneway:foot", "no")
        forward = direction in {"no", "0", "false", "yes", "1", "true"}
        backward = direction in {"no", "0", "false", "-1"}
        for a, b in zip(refs, refs[1:]):
            if not all(i in nodes and allowed(nodes[i][1]) for i in (a, b)):
                continue
            metres = math.hypot(*delta(nodes[a][0], nodes[b][0]))
            if not metres:
                continue
            flip = a > b
            flags = (FORWARD if (backward if flip else forward) else 0) | (
                BACKWARD if (forward if flip else backward) else 0)
            if not flags:
                continue
            key = (b, a) if flip else (a, b)
            old = result.get(key)
            # A mapped path wins over a street between the same nodes.
            if old and old[1] & STREET <= street:
                if old[1] & STREET == street:
                    old[1] |= flags
                continue
            result[key] = [metres, flags | street]
    return result


def reach(edges, sources, limit, outward):
    """Return the nodes within the limit from the sources, or toward them."""
    near = defaultdict(list)
    for (a, b), (metres, flags) in edges.items():
        if flags & (FORWARD if outward else BACKWARD):
            near[a].append((b, metres))
        if flags & (BACKWARD if outward else FORWARD):
            near[b].append((a, metres))
    best = dict.fromkeys(sources, 0)
    queue = [(0, node) for node in sorted(best)]
    while queue:
        distance, node = heapq.heappop(queue)
        if distance > best[node]:
            continue
        for other, metres in near[node]:
            total = distance + metres
            if total <= limit and total < best.get(other, math.inf):
                best[other] = total
                heapq.heappush(queue, (total, other))
    return best.keys()


def build(nodes, ways, access, limit=2000):
    for rows in access.values():
        for row in rows:
            if list(nodes[row["node"]][0]) != row["position"]:
                raise ValueError("Access and walking snapshots differ")
    edges = links(nodes, ways)
    roots = {row["node"] for rows in access.values() for row in rows}
    # Isolated pieces would catch a point without leading anywhere.
    kept = reach(edges, roots, limit, True) & reach(edges, roots, limit, False)
    order = sorted(kept, key=lambda i: (nodes[i][0], i))
    index = {node: i for i, node in enumerate(order)}
    return {
        "nodes": [[round(v, 6) if node not in roots else v for v in nodes[node][0]]
                  for node in order],
        "edges": sorted([index[a], index[b], flags] for (a, b), (_, flags) in edges.items()
                        if a in index and b in index),
        "access": {station: [index[row["node"]] for row in rows]
                   for station, rows in access.items()},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("extracts", nargs="+", type=Path)
    args = parser.parse_args()
    nodes, ways, _ = read_map(args.extracts, (*STREETS, "living_street", "cycleway"))
    access = json.loads((args.directory / "access.json").read_text(encoding="utf8"))
    network = build(nodes, ways, access)
    street = sum(flags >= STREET for *_, flags in network["edges"])
    print(len(network["nodes"]), "nodes,", len(network["edges"]), "links,", street, "on streets")
    target = args.directory / "walking.json"
    tmp = target.with_suffix(".tmp")
    tmp.write_text(json.dumps(network, separators=(",", ":")) + "\n", encoding="utf8", newline="\n")
    tmp.replace(target)


if __name__ == "__main__":
    main()
