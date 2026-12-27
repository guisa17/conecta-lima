import tempfile
import unittest
from pathlib import Path

from scripts.places import build, describe, read

MAP = """<osm>
<node id="1" lat="-12" lon="-77"/><node id="2" lat="-12.0001" lon="-77"/>
<node id="3" lat="-12.0001" lon="-77.0001"/><node id="4" lat="-12.02" lon="-77"/>
<node id="5" lat="-12.0002" lon="-77"><tag k="name" v="Museo Ánfora"/><tag k="tourism" v="museum"/></node>
<node id="6" lat="-12.0001" lon="-77"><tag k="addr:street" v="Jirón Uno"/><tag k="addr:housenumber" v="123"/></node>
<node id="7" lat="-12" lon="-77"><tag k="name" v="Persona"/></node>
<node id="8" lat="-12" lon="-77"><tag k="name" v="Club"/><tag k="leisure" v="park"/><tag k="access" v="private"/></node>
<way id="10"><nd ref="1"/><nd ref="2"/><nd ref="3"/><nd ref="1"/><tag k="name" v="Museo Anfora"/><tag k="tourism" v="museum"/><tag k="addr:street" v="Jirón Uno"/></way>
<way id="11"><nd ref="1"/><nd ref="4"/><tag k="highway" v="residential"/><tag k="name" v="Jirón Uno"/></way>
<way id="12"><nd ref="4"/><nd ref="9"/><nd ref="4"/></way>
<relation id="20"><member type="way" ref="12" role="outer"/><member type="way" ref="99" role="outer"/><tag k="name" v="Plaza"/><tag k="shop" v="mall"/></relation>
<relation id="21"><member type="way" ref="12" role="outer"/><tag k="name" v="Barrio"/><tag k="place" v="neighbourhood"/></relation>
</osm>"""


class PlacesTest(unittest.TestCase):
    def test_keeps_public_places_addresses_and_one_street_entry_per_station(self):
        with tempfile.TemporaryDirectory() as folder:
            file = Path(folder) / "map.osm"
            file.write_text(MAP, encoding="utf8")
            walking = {"a": {"tree": [[-77, -12.0001, -1], [-77, -12.02, -1]]}}
            stations = {"a": [-77, -12], "b": [-77, -12.02]}
            self.assertEqual(build([read(file)], walking, stations), [
                ["Jirón Uno", "", (-77.0, -12.02)],
                ["Jirón Uno", "", (-77.0, -12.0)],
                ["Jirón Uno 123", "", (-77.0, -12.0001)],
                ["Museo Anfora", "Jirón Uno", (-77.0, -12.0001)],
                ["Plaza", "", (-77.0, -12.02)],
            ])

    def test_uses_the_short_name_and_hides_restricted_places(self):
        tags = {"name": "Universidad Larga", "short_name": "UL", "amenity": "university"}
        self.assertEqual(describe(tags), ("UL", "Universidad Larga"))
        self.assertIsNone(describe({**tags, "access": "private"}))
        self.assertIsNone(describe({"name": "Casa", "building": "yes"}))


if __name__ == "__main__":
    unittest.main()
