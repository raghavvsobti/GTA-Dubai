"""Which roads the map build keeps, and which towers get a body. Run: python -m unittest tests.test_network"""
import importlib, sys, unittest
from pathlib import Path
from shapely import box

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "pipeline"))
net = importlib.import_module("04_build_network"); tiles = importlib.import_module("05_build_tiles")

def closed(flags, **tags): return net.closed_at({"road_flags": [{"values": flags, "between": None}]}, (0, 1, "w1@1", "2026-01-01", tags), .5)

class Closed(unittest.TestCase):
    def test_small_works_stay_open(self):
        self.assertFalse(closed(["is_under_construction"], highway="residential", construction="minor"))
        self.assertFalse(closed(["is_under_construction", "is_link"], highway="primary_link", construction="minor"))
    def test_shut_roads_stay_out(self):
        self.assertTrue(closed(["is_under_construction"], highway="construction", construction="residential"))
        self.assertTrue(closed(["is_under_construction"], highway="construction", construction="minor"))
        self.assertTrue(closed(["is_under_construction"]))
        self.assertTrue(closed(["is_abandoned"], highway="residential", construction="minor"))
        self.assertTrue(closed(["is_indoor"], highway="service"))
    def test_open_roads(self): self.assertFalse(closed(["is_bridge"], highway="primary"))

class Bodies(unittest.TestCase):
    whole = box(0, 0, 30, 30)
    def test_crown_gets_its_tower(self):
        (g, h, m, *_), = tiles.missing_body(self.whole, 198, [(box(5, 5, 25, 25), 250, 198, None, 0)]); self.assertEqual((h, m, g.area), (198, 0, 900))
    def test_tower_on_a_podium(self):
        (_, h, *_), = tiles.missing_body(self.whole, 25, [(box(5, 5, 25, 25), 210, 25, None, 0)]); self.assertEqual(h, 25)
    def test_bridge_between_towers_stays_in_the_air(self):
        self.assertEqual(tiles.missing_body(self.whole, 200, [(box(0, 0, 10, 30), 200, 0, None, 0), (box(20, 0, 30, 30), 200, 0, None, 0), (box(10, 0, 20, 30), 110, 100, None, 0)]), [])
    def test_complete_building(self): self.assertEqual(tiles.missing_body(self.whole, 90, [(self.whole, 60, 0, None, 0), (box(5, 5, 25, 25), 90, 60, None, 0)]), [])

if __name__ == "__main__": unittest.main()
