"""Which roads the map build keeps. Run: python -m unittest tests.test_network"""
import importlib, sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "pipeline"))
net = importlib.import_module("04_build_network")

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

if __name__ == "__main__": unittest.main()
