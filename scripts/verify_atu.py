#!/usr/bin/env python3
"""Verify the four ATU vector resources against the dated source audit."""

import argparse
import hashlib
import io
import json
import re
import sys
import xml.etree.ElementTree as ET
from http.client import HTTPException
from pathlib import Path
from urllib.request import urlopen
from zipfile import BadZipFile, ZipFile

AUDIT = Path(__file__).resolve().parents[1] / "docs/metropolitano-audit.md"
BASE = "https://geovisor.atumovilidad.pe/"
LIMIT = 10 * 1024 * 1024


def geojson(data):
    features = json.loads(data)["features"]
    if any(f["geometry"]["type"] != "MultiLineString" for f in features):
        raise ValueError("unexpected geometry")
    trunk = [
        f["properties"]
        for f in features
        if "Metropolitano" in f["properties"]["nombre"]
    ]
    ids = sorted(p["fid"] for p in trunk)
    return features, trunk, ids


def planned(data):
    features, _, ids = geojson(data)
    return {"lines": len(features), "corridor_ids": ids}


def operating(data):
    features, trunk, ids = geojson(data)
    missing = sum(p["ruta"] is None and p["sentido"] is None for p in trunk)
    return {"lines": len(features), "trunk_ids": ids, "null_route_direction": missing}


def kml(data):
    marks = ET.fromstring(data).findall(".//{*}Placemark")
    ids = []
    for mark in marks:
        if mark.find(".//{*}LineString") is None:
            raise ValueError("placemark without line")
        fields = {e.get("name"): e.text for e in mark.findall(".//{*}SimpleData")}
        if "Metropolitano" in fields["nombre"]:
            ids.append(int(fields["fid"]))
    return {"lines": len(marks), "corridor_ids": sorted(ids)}


def shapefile(data):
    with ZipFile(io.BytesIO(data)) as archive:
        shape = archive.read("sit_pmu.shp")
        index = archive.read("sit_pmu.shx")
        table = archive.read("sit_pmu.dbf")
    # The SHX has a 100-byte header and one 8-byte entry per shape.
    entries, remainder = divmod(len(index) - 100, 8)
    if remainder or entries < 0 or len(table) < 32 or len(shape) < 100:
        raise ValueError("invalid Shapefile component length")
    if int.from_bytes(shape[32:36], "little") != 3:
        raise ValueError("expected PolyLine")
    return {"index_entries": entries, "dbf_records": int.from_bytes(table[4:8], "little")}


CORRIDORS = {"lines": 106, "corridor_ids": [83, 84]}
EXPORTS = {
    "files/sit_pmu.geojson": (planned, CORRIDORS),
    "files/sit_pmu.kml": (kml, CORRIDORS),
    "files/sit_pmu.zip": (shapefile, {"index_entries": 106, "dbf_records": 106}),
    "data/sit_actual.geojson": (
        operating,
        {"lines": 47, "trunk_ids": [45, 46, 47], "null_route_direction": 3},
    ),
}


def expected_hash(register, url):
    # Use the audit as the single source of checksums. Never fetch arbitrary links.
    pattern = r"\]\(" + re.escape(url) + r"\)[^\n]*`([a-f0-9]{64})`"
    matches = re.findall(pattern, register)
    if len(matches) != 1:
        raise ValueError("expected exactly one SHA-256 in the audit")
    return matches[0]


def verify(data, digest, inspect, expected):
    actual = hashlib.sha256(data).hexdigest()
    if actual != digest:
        raise ValueError(f"SHA-256 changed to {actual}. Review before parsing.")
    observed = inspect(data)
    if observed != expected:
        raise ValueError(f"expected {expected}, observed {observed}")
    return observed


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--from-dir", type=Path, help="read local filenames without network access"
    )
    args = parser.parse_args(argv)
    register = AUDIT.read_text(encoding="utf-8")
    failed = False
    for path, (inspect, expected) in EXPORTS.items():
        url = BASE + path
        try:
            digest = expected_hash(register, url)
            if args.from_dir is None:
                source = urlopen(url, timeout=30)
            else:
                source = (args.from_dir / Path(path).name).open("rb")
            with source:
                data = source.read(LIMIT + 1)
            if len(data) > LIMIT:
                raise ValueError("resource exceeds 10 MiB")
            observed = verify(data, digest, inspect, expected)
            print(f"OK {path} SHA-256 {digest} {observed}")
        except (
            OSError, HTTPException, ValueError, KeyError, TypeError, ET.ParseError, BadZipFile
        ) as error:
            print(f"FAIL {path} {error}", file=sys.stderr)
            failed = True
    return int(failed)


if __name__ == "__main__":
    sys.exit(main())
