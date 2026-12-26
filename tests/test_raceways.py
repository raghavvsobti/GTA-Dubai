"""Race tracks sit behind all roads and carry the flags that keep routes and traffic away. Run: python -m unittest tests.test_raceways"""
import importlib, sys, unittest
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "pipeline"))
R = importlib.import_module("04d_raceways"); F = importlib.import_module("02b_fetch_raceways")
ring = [1, 2, 3, 4, 5, 6, 1]; at = {1: (55.23, 25.05), 2: (55.234, 25.052), 3: (55.238, 25.05), 4: (55.238, 25.046), 5: (55.234, 25.044), 6: (55.23, 25.046), 7: (55.234, 25.048)}
way = lambda i, nodes, **t: dict(id=i, ver=3, date="2024-04-26", tags=dict(highway="raceway", **t), nodes=nodes, P=[at[n] for n in nodes])
def net(): return dict(E=[dict(id=0, a=0, b=1, f=0)], node_xy=np.array([[0., 0], [9, 0]]), names=[("Road", "", "")])

class Raceways(unittest.TestCase):
    def test_flags_and_numbers(self):
        n = net(); rows = R.add(n, [way(10, ring, name="Ring", oneway="yes"), way(11, [2, 7, 5], oneway="yes", width="9"), way(12, [1, 6], name="Pit Lane")]); new = n["E"][1:]
        self.assertEqual([e["id"] for e in n["E"]], list(range(len(n["E"])))); self.assertGreaterEqual(min(min(e["a"], e["b"]) for e in new), 2)
        for e in new: self.assertEqual(e["f"] & (R.RACEWAY | R.PRIVATE | R.CLOSED), R.RACEWAY | R.PRIVATE | R.CLOSED); self.assertTrue(e["closed"]); self.assertTrue(np.allclose(n["node_xy"][e["a"]], e["P"][0])); self.assertTrue(np.allclose(n["node_xy"][e["b"]], e["P"][-1]))
        self.assertEqual([r["width_estimated"] for r in rows], [True, False, True]); self.assertEqual(rows[1]["width"], 9); self.assertTrue(rows[2]["pit"]); self.assertFalse(rows[2]["oneway"])
        loop = [n["E"][i] for i in rows[0]["edges"]]; self.assertTrue(rows[0]["ring"]); self.assertTrue(all(p["b"] == q["a"] for p, q in zip(loop, loop[1:] + loop[:1])))
        link = [n["E"][i] for i in rows[1]["edges"]]; on = {e["a"] for e in loop}; self.assertIn(link[0]["a"], on); self.assertIn(link[-1]["b"], on)

    def test_a_second_run_replaces_the_first(self):
        n = net(); R.strip(n); a = R.add(n, [way(10, ring)]); R.strip(n); self.assertEqual((len(n["E"]), len(n["node_xy"])), (1, 2)); self.assertEqual(R.add(n, [way(10, ring)]), a)

    def test_packed_numbers(self):
        pack = lambda v: b"".join(bytes([*(128 | z >> 7 * i & 127 for i in range((max(z.bit_length(), 1) - 1) // 7)), z >> 7 * ((max(z.bit_length(), 1) - 1) // 7)]) for z in ((d << 1) ^ (d >> 63) for d in v))
        self.assertEqual(F.deltas(pack([5_000_000_000, 1, -300, 0, 70])).tolist(), [5_000_000_000, 5_000_000_001, 4_999_999_701, 4_999_999_701, 4_999_999_771])

if __name__ == "__main__": unittest.main()
