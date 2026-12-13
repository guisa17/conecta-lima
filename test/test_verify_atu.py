"""Offline tests for the ATU audit. All vector data here is synthetic."""

import hashlib
import io
import json
import unittest
from contextlib import redirect_stderr
from unittest.mock import patch
from zipfile import ZipFile

from scripts import verify_atu as atu


def feature(fid, name, route=None):
    return {
        "geometry": {"type": "MultiLineString"},
        "properties": {"fid": fid, "nombre": name, "ruta": route, "sentido": None},
    }


class AuditTests(unittest.TestCase):
    def test_register_has_one_hash_per_export(self):
        register = atu.AUDIT.read_text(encoding="utf-8")
        for path in atu.EXPORTS:
            with self.subTest(path=path):
                url = atu.BASE + path
                self.assertEqual(len(atu.expected_hash(register, url)), 64)
                with self.assertRaises(ValueError):
                    atu.expected_hash(register + register, url)
                with self.assertRaises(ValueError):
                    atu.expected_hash("", url)

    def test_changed_bytes_fail_before_parsing(self):
        with self.assertRaisesRegex(ValueError, "SHA-256 changed"):
            atu.verify(b"<html>", "0" * 64, atu.shapefile, {})

    def test_counts_and_nulls_are_scoped_to_trunk_features(self):
        features = [
            feature(1, "Other"),
            feature(3, "Test Metropolitano"),
            feature(2, "Test Metropolitano", "X"),
        ]
        data = json.dumps({"features": features}).encode()
        self.assertEqual(atu.planned(data), {"lines": 3, "corridor_ids": [2, 3]})
        self.assertEqual(
            atu.operating(data),
            {"lines": 3, "trunk_ids": [2, 3], "null_route_direction": 1},
        )
        features[0]["geometry"]["type"] = "Point"
        with self.assertRaisesRegex(ValueError, "geometry"):
            atu.operating(json.dumps({"features": features}).encode())

    def test_kml_counts_placemarks_and_rejects_wrong_baseline(self):
        data = b"""<kml xmlns="http://www.opengis.net/kml/2.2">
          <Placemark><ExtendedData>
            <SimpleData name="nombre">Metropolitano test</SimpleData>
            <SimpleData name="fid">7</SimpleData>
          </ExtendedData><MultiGeometry><LineString/><LineString/></MultiGeometry>
          </Placemark></kml>"""
        digest = hashlib.sha256(data).hexdigest()
        expected = {"lines": 1, "corridor_ids": [7]}
        self.assertEqual(atu.verify(data, digest, atu.kml, expected), expected)
        with self.assertRaisesRegex(ValueError, "observed"):
            atu.verify(data, digest, atu.kml, dict(expected, lines=2))

    def test_shapefile_reports_independent_counts(self):
        data = io.BytesIO()
        with ZipFile(data, "w") as archive:
            archive.writestr("sit_pmu.shp", bytes(32) + b"\x03" + bytes(67))
            archive.writestr("sit_pmu.shx", bytes(100 + 2 * 8))
            archive.writestr("sit_pmu.dbf", bytes(4) + b"\x01" + bytes(27))
        self.assertEqual(
            atu.shapefile(data.getvalue()), {"index_entries": 2, "dbf_records": 1}
        )

    @patch.object(atu, "urlopen", side_effect=AssertionError("unexpected network"))
    def test_missing_files_fail_without_network_fallback(self, _):
        errors = io.StringIO()
        with redirect_stderr(errors):
            self.assertEqual(atu.main(["--from-dir", str(atu.AUDIT)]), 1)
        self.assertEqual(errors.getvalue().count("FAIL "), len(atu.EXPORTS))
