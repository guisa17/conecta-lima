import unittest

from scripts.station_access import extract


class StationAccessTest(unittest.TestCase):
    def setUp(self):
        self.nodes = {
            1: ((0, 0), {}),
            2: ((0, 0.0005), {"barrier": "turnstile"}),
            3: ((0, 0.00052), {}),
            4: ((0, 0.0009), {}),
        }
        self.ways = {
            5: ([1, 2, 3], {"highway": "footway"}),
            6: ([3, 4], {"highway": "footway"}),
        }
        self.areas = {7: {1, 2}}
        self.pins = [{"properties": {"stationId": "demo", "source": "node/1"},
                      "geometry": {"coordinates": [0, 0]}}]

    def result(self, review=None):
        return extract(self.nodes, self.ways, self.areas, self.pins, review or {})["demo"]

    def test_control_is_evidence_only(self):
        self.assertEqual([r["node"] for r in self.result()], [3])
        self.assertEqual(self.result()[0]["evidence"], "junction")
        self.assertFalse(self.result({"demo": {"junctions": [2]}}))

    def test_requires_connected_public_way(self):
        self.ways[6][1]["access"] = "private"
        self.assertFalse(self.result())
        self.ways[6] = ([4], {"highway": "footway"})
        self.assertFalse(self.result())

    def test_only_related_entrances(self):
        self.nodes[3][1]["entrance"] = "yes"
        self.areas[7] = {1}
        self.assertFalse(self.result())
        self.areas[7].add(3)
        self.assertEqual(self.result()[0]["evidence"], "tagged")
        self.nodes[3][1]["entrance"] = "exit"
        self.assertFalse(self.result())

    def test_rejects_long_and_unrelated_paths(self):
        self.nodes[3] = ((0, 0.0008), {})
        self.assertFalse(self.result())
        with self.assertRaises(ValueError):
            self.result({"missing": {}})
