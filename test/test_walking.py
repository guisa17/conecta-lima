import unittest

from scripts.walking import build, links, walkable


class WalkingTest(unittest.TestCase):
    def setUp(self):
        self.nodes = {i: (p, {}) for i, p in enumerate([
            (0, 0), (0, 0.002), (0.0001, 0), (0.001, 0), (0.002, 0), (0.05, 0), (0.051, 0)
        ])}
        self.ways = {1: ([0, 1, 2], {"highway": "footway"}),
                     2: ([0, 3], {"highway": "steps"}),
                     3: ([4, 3], {"highway": "residential"}),
                     4: ([5, 6], {"highway": "footway"})}
        self.access = {"a": [self.at(2), self.at(3)]}

    def at(self, node):
        return dict(node=node, position=list(self.nodes[node][0]))

    def build(self, limit=2000):
        return build(self.nodes, self.ways, self.access, limit)

    def test_one_network_keeps_candidates_in_order_and_drops_islands(self):
        network = self.build()
        self.assertEqual(network["nodes"],
                         [[0, 0], [0, 0.002], [0.0001, 0], [0.001, 0], [0.002, 0]])
        self.assertEqual(network["access"], {"a": [2, 3]})
        self.assertEqual(network["edges"], [[0, 1, 3], [0, 3, 3], [1, 2, 3], [3, 4, 7]])
        self.assertEqual(len(self.build(50)["nodes"]), 2)

    def test_blocked_or_private_links(self):
        for field, value in [("access", "private"), ("foot", "no"), ("highway", "bus_stop"),
                             ("highway", "trunk"), ("construction", "yes"), ("area", "yes")]:
            self.assertIsNone(walkable({"highway": "footway", field: value}), field)
        self.nodes[1][1]["barrier"] = "turnstile"
        self.assertEqual(len(links(self.nodes, {1: self.ways[1]})), 0)

    def test_streets_without_a_mapped_sidewalk_are_marked(self):
        for tags, expected in [
            ({"highway": "secondary", "sidewalk": "both"}, 0),
            ({"highway": "tertiary", "sidewalk:left": "yes", "sidewalk:right": "yes"}, 0),
            ({"highway": "secondary", "sidewalk": "left"}, 4),
            ({"highway": "residential"}, 4),
            ({"highway": "service", "service": "alley"}, 4),
            ({"highway": "service", "service": "parking_aisle"}, None),
            ({"highway": "service", "bus": "designated"}, None),
            ({"highway": "service", "sidewalk": "both", "access": "private"}, None),
            ({"highway": "primary", "sidewalk": "both", "sidewalk:left": "separate"}, None),
            ({"highway": "primary", "sidewalk": "no"}, None),
            ({"highway": "secondary", "tunnel": "yes"}, None),
            ({"highway": "cycleway"}, None),
            ({"highway": "cycleway", "foot": "designated"}, 0),
        ]:
            with self.subTest(tags=tags):
                self.assertEqual(walkable(tags), expected)

    def test_direction_and_repeated_links(self):
        one_way = {"highway": "path", "oneway:foot": "yes"}
        self.assertEqual(links(self.nodes, {1: ([4, 3], one_way)})[3, 4][1], 2)
        self.assertEqual(links(self.nodes, {1: ([4, 3], {**one_way, "oneway:foot": "-1"})})[3, 4][1], 1)
        # A mapped path wins over the street between the same nodes.
        for order in [(2, 5), (5, 2)]:
            ways = {2: ([0, 3], {"highway": "steps"}), 5: ([0, 3], {"highway": "residential"})}
            self.assertEqual(links(self.nodes, {k: ways[k] for k in order})[0, 3][1], 3)

    def test_a_link_without_return_is_not_kept(self):
        self.ways[3][1]["oneway:foot"] = "yes"
        self.assertNotIn([0.002, 0], self.build()["nodes"])

    def test_stale_access(self):
        self.access["a"][0]["position"] = [1, 0]
        with self.assertRaises(ValueError):
            self.build()


if __name__ == "__main__":
    unittest.main()
