import unittest

from scripts.places import build, describe, weight


def node(lon, lat, **tags):
    return {"type": "node", "lon": lon, "lat": lat, "tags": tags}


def way(points, **tags):
    return {"type": "way", "tags": tags,
            "geometry": [{"lon": lon, "lat": lat} for lon, lat in points]}


def relation(points, **tags):
    line = way(points)["geometry"]
    return {"type": "relation", "tags": tags,
            "members": [{"type": "way", "role": "outer", "geometry": line},
                        {"type": "node", "role": "label"}]}


def box(west, south, east, north, **tags):
    corners = [(west, south), (east, south), (east, north), (west, north), (west, south)]
    return relation(corners, boundary="administrative", **tags)


BOUNDARIES = [
    box(-77.2, -12.2, -76.9, -11.9, name="Lima", admin_level="6"),
    box(-77.2, -12.1, -76.9, -11.9, name="Lima", admin_level="8"),
    box(-77.2, -12.2, -76.9, -12.1, name="Sur", admin_level="8"),
    box(-76.9, -12.2, -76.8, -11.9, name="Lejos", admin_level="8"),
]
WALKING = {"nodes": [[-77, -12.0001], [-77, -12.02]]}
STATIONS = {"a": [-77, -12], "b": [-77, -12.02]}


def rows(named=(), ways=()):
    return build(named, ways, BOUNDARIES, WALKING, STATIONS)


class PlacesTest(unittest.TestCase):
    def test_names_the_district_and_drops_what_is_outside(self):
        shop = {"name": "Tienda", "shop": "yes"}
        self.assertEqual(rows([node(-77, -12.05, **shop), node(-77, -12.15, **shop),
                               node(-76.85, -12, **shop)]), [
            ["Tienda", "", "Cercado de Lima", (-77, -12.05), 0],
            ["Tienda", "", "Sur", (-77, -12.15), 0],
        ])

    def test_an_outline_uses_its_side_near_a_path_or_else_its_middle(self):
        near = [(-77, -12.0001), (-77.001, -12.0001), (-77.001, -12.001), (-77, -12.0001)]
        away = [(-77.1, -12.05), (-77.09, -12.05), (-77.09, -12.04), (-77.1, -12.05)]
        mall = {"name": "Centro", "shop": "mall"}
        self.assertEqual(rows([way(near, **mall), relation(away, **mall),
                               node(-77, -12.0002, name="Céntro", shop="yes")]), [
            ["Centro", "", "Cercado de Lima", (-77.095, -12.045), 2],
            ["Centro", "", "Cercado de Lima", (-77, -12.0001), 2],
        ])

    def test_a_street_has_one_entry_per_district_or_nearby_station(self):
        street = {"highway": "residential", "name": "Jirón Uno"}
        found = rows(ways=[
            way([(-77, -12), (-77, -12.02)], **street),
            way([(-77, -12.15), (-77, -12.16), (-77, -12.17)], **street),
            way([(-77, -12), (-77, -12.02)], highway="service", name="Interior"),
        ])
        self.assertEqual(found, [
            ["Jirón Uno", "", "Cercado de Lima", (-77, -12.02), 0],
            ["Jirón Uno", "", "Cercado de Lima", (-77, -12), 0],
            ["Jirón Uno", "", "Sur", (-77, -12.16), 0],
        ])

    def test_an_airport_points_to_its_open_terminal(self):
        def terminal(x, **tags):
            return way([(x, -12.05)] * 3, aeroway="terminal", **tags)
        field = [(-77.11, -12.06), (-77.09, -12.06), (-77.09, -12.04), (-77.11, -12.06)]
        found = rows([way(field, name="Aeropuerto", iata="LIM", aeroway="aerodrome",
                          access="private"),
                      terminal(-77.1, name="Closed to passengers"), terminal(-77.105)])
        self.assertEqual(found, [
            ["Aeropuerto", "", "Cercado de Lima", (-77.105, -12.05), 2]])

    def test_describes_public_places_and_hides_the_rest(self):
        tags = {"name": "Universidad Larga", "short_name": "ul", "amenity": "university"}
        self.assertEqual(describe(tags), ("Universidad Larga (UL)", ""))
        self.assertEqual(weight(tags), 2)
        self.assertEqual(weight({"wikidata": "Q1"}), 1)
        self.assertIsNone(describe({**tags, "access": "private"}))
        self.assertIsNone(describe({"name": "Casa", "building": "yes"}))
        self.assertIsNone(describe({"name": "Barrio", "place": "neighbourhood"}, True))
        address = {"addr:street": "Jirón Uno", "addr:housenumber": "12"}
        self.assertEqual(describe(address), ("Jirón Uno 12", ""))
        self.assertIsNone(describe({**address, "addr:street": "+51 900000000"}))
        self.assertIsNone(describe({"name": "01", "shop": "yes"}))


if __name__ == "__main__":
    unittest.main()
