import unittest

from scripts.walking import pedestrian_edges, reverse_edges, routes


class WalkingTest(unittest.TestCase):
    def setUp(self):
        # The nearer entrance requires a long detour around a block.
        self.nodes = {i: (p, {}) for i, p in enumerate([
            (0, 0), (0, 0.002), (0.0001, 0), (0.001, 0), (0.002, 0)
        ])}
        self.ways = {1: ([0, 1, 2], {"highway": "footway"}),
                     2: ([0, 3], {"highway": "steps"}),
                     3: ([4, 3], {"highway": "path", "oneway:foot": "-1"})}
        self.targets = [dict(node=i, position=list(self.nodes[i][0])) for i in [2, 3]]

    def graph(self, limit=2000):
        return routes(self.nodes, pedestrian_edges(self.nodes, self.ways), self.targets, limit)

    def test_multi_source_and_direction(self):
        tree = self.graph()["tree"]
        self.assertEqual(len(tree), 4)
        start = next(row for row in tree if row[:2] == [0, 0])
        self.assertEqual(tree[start[2]][2], -2)
        self.assertEqual(len(self.graph(50)["tree"]), 2)

    def test_blocked_or_private_edges(self):
        for field, value in [("access", "private"), ("foot", "no"),
                             ("highway", "bus_stop"), ("highway", "residential")]:
            self.ways[2] = ([0, 3], {"highway": "footway", field: value})
            self.assertNotIn([0, 0], [row[:2] for row in self.graph(150)["tree"]])
        self.nodes[1][1]["barrier"] = "turnstile"
        self.assertEqual(self.graph()["edges"], [])

    def test_expanded_links_require_explicit_evidence(self):
        for tags, expected in [
            ({"highway": "secondary", "sidewalk": "both"}, True),
            ({"highway": "secondary", "sidewalk": "left"}, False),
            ({"highway": "service", "sidewalk": "both", "access": "private"}, False),
            ({"highway": "tertiary", "sidewalk:left": "yes", "sidewalk:right": "yes"}, True),
            ({"highway": "primary", "sidewalk": "both", "sidewalk:left": "separate"}, False),
            ({"highway": "cycleway"}, False),
            ({"highway": "cycleway", "foot": "designated"}, True),
        ]:
            with self.subTest(tags=tags):
                edges = pedestrian_edges(self.nodes, {1: ([0, 1], tags)})
                self.assertEqual(bool(edges), expected)

    def test_one_way_exit(self):
        incoming = pedestrian_edges(self.nodes, self.ways)
        exit_graph = routes(self.nodes, reverse_edges(incoming), self.targets)
        point = list(self.nodes[4][0])
        self.assertNotIn(point, [row[:2] for row in self.graph()["tree"]])
        node = next(r for r in exit_graph["tree"] if r[:2] == point)
        self.assertEqual(exit_graph["tree"][node[2]][2], -2)

    def test_stale_access(self):
        self.targets[0]["position"] = [1, 0]
        with self.assertRaises(ValueError):
            self.graph()
