import tempfile
import unittest
from pathlib import Path

from scripts.streets import extract

MAP = """<osm>
<node id="1" lat="-12.00000049" lon="-77"/><node id="2" lat="-12.1" lon="-77.1"/>
<way id="10"><nd ref="1"/><nd ref="2"/><tag k="highway" v="primary"/><tag k="name" v="Avenida"/></way>
<way id="11"><nd ref="1"/><nd ref="2"/><tag k="highway" v="residential"/><tag k="name" v="Calle"/></way>
<way id="12"><nd ref="1"/><nd ref="9"/><tag k="highway" v="primary"/></way>
<way id="13"><nd ref="1"/><nd ref="2"/><tag k="highway" v="footway"/></way>
</osm>"""


class StreetsTest(unittest.TestCase):
    def test_keeps_complete_streets_and_only_major_names(self):
        with tempfile.TemporaryDirectory() as folder:
            file = Path(folder) / "map.osm"
            file.write_text(MAP, encoding="utf8")
            points = [[-77.0, -12.0], [-77.1, -12.1]]
            self.assertEqual(extract([file]), [[3, "Avenida", points], [1, "", points]])


if __name__ == "__main__":
    unittest.main()
