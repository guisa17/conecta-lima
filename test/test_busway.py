import tempfile
import unittest
from pathlib import Path

from scripts.busway import extract, reference, simplify

# The route turns at node 3. A shorter lane outside the route joins 2 and 4.
MAP = """<osm>
<node id="1" lat="-12.00" lon="-77.00"/><node id="2" lat="-12.01" lon="-77.00"/>
<node id="3" lat="-12.01" lon="-76.99"/><node id="4" lat="-12.02" lon="-76.99"/>
<node id="5" lat="-12.00" lon="-77.0001"/><node id="6" lat="-12.01" lon="-77.0001"/>
<way id="10"><nd ref="1"/><nd ref="2"/><nd ref="3"/><nd ref="4"/>
<tag k="highway" v="primary"/><tag k="oneway" v="yes"/></way>
<way id="11"><nd ref="2"/><nd ref="4"/><tag k="highway" v="busway"/></way>
<way id="12"><nd ref="4"/><nd ref="6"/><nd ref="5"/>
<tag k="highway" v="busway"/><tag k="oneway" v="yes"/></way>
<relation id="20"><member type="way" ref="10" role=""/><member type="way" ref="11" role="platform"/>
<tag k="route" v="bus"/><tag k="ref" v="EX1"/><tag k="network" v="Metropolitano"/></relation>
<relation id="21"><member type="way" ref="12" role=""/>
<tag k="route" v="bus"/><tag k="ref" v="EX1"/><tag k="network" v="Metropolitano"/></relation>
</osm>"""
PINS = {"north": [-77.0, -12.0], "bend": [-77.0, -12.0101], "south": [-76.99, -12.02]}


class BuswayTest(unittest.TestCase):
    def trace(self, *stations, service="expreso-1"):
        with tempfile.TemporaryDirectory() as folder:
            file = Path(folder) / "map.osm"
            file.write_text(MAP, encoding="utf8")
            return extract([file], PINS, {"p": (service, list(stations))})

    def test_follows_the_mapped_route_and_not_a_shorter_lane(self):
        lines, report = self.trace("north", "bend", "south")
        self.assertEqual(lines["p"], [
            [[-77.0, -12.0], [-77.0, -12.01]],
            [[-77.0, -12.01], [-76.99, -12.01], [-76.99, -12.02]],
        ])
        self.assertEqual(report["p"][0], "20")

    def test_picks_the_relation_of_the_travel_direction(self):
        lines, report = self.trace("south", "north")
        self.assertEqual(report["p"][0], "21")
        self.assertEqual(lines["p"][0][0], [-76.99, -12.02])

    def test_fails_without_a_route(self):
        with self.assertRaises(ValueError):
            self.trace("north", "south", service="expreso-2")

    def test_names_and_simplification(self):
        self.assertEqual([reference(s) for s in ("expreso-12", "regular-a", "superexpreso-norte")],
                         ["EX12", "A", "SXN"])
        line = [(-77.0, -12.0), (-77.000001, -12.005), (-77.0, -12.01), (-76.99, -12.01)]
        self.assertEqual(simplify(line), [line[0], line[2], line[3]])


if __name__ == "__main__":
    unittest.main()
