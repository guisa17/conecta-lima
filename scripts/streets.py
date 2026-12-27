"""Build the offline street outline from complete OpenStreetMap extracts."""
import argparse
import json
from pathlib import Path
from xml.etree import ElementTree as ET

LEVELS = {
    "motorway": 3, "trunk": 3, "primary": 3,
    "secondary": 2, "tertiary": 2,
    "residential": 1, "living_street": 1, "unclassified": 1,
}


def extract(files):
    nodes, ways = {}, {}
    for file in sorted(files):
        root = ET.parse(file).getroot()
        for node in root.iter("node"):
            nodes[node.get("id")] = [
                round(float(node.get("lon")), 6), round(float(node.get("lat")), 6)]
        for way in root.iter("way"):
            tags = {tag.get("k"): tag.get("v") for tag in way.iter("tag")}
            level = LEVELS.get(tags.get("highway"))
            if level:
                name = tags.get("name", "") if level >= 2 else ""
                ways[way.get("id")] = level, name, [n.get("ref") for n in way.iter("nd")]
    return [[level, name, [nodes[ref] for ref in refs]]
            for level, name, refs in ways.values()
            if len(refs) >= 2 and all(ref in nodes for ref in refs)]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("extracts", type=Path, nargs="+")
    args = parser.parse_args()
    rows = extract(args.extracts)
    (args.directory / "streets.json").write_text(
        json.dumps(rows, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    print(len(rows), "street segments")
