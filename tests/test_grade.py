"""No road changes its height faster than a real ramp allows. Run: python -m unittest tests.test_grade"""
import importlib, sys, unittest
from pathlib import Path
import numpy as np, scipy.sparse as sp

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "pipeline"))
import update
from grade import LIMIT, RAMP, ease, fit, steepest
net = importlib.import_module("04_build_network")
clear = importlib.import_module("04e_clear_crossings")

def line(n, step):
    """A road of n points, each `step` metres from the next, as a graph."""
    i = np.arange(n - 1); d = np.full(n - 1, float(step)); return sp.csr_matrix((np.r_[d, d], (np.r_[i, i + 1], np.r_[i + 1, i])), (n, n))
grade = lambda s, z: (np.abs(np.diff(z)) / np.diff(s)).max()

class Grade(unittest.TestCase):
    def test_ease_spreads_a_step_and_leaves_a_ramp(self):
        s = np.arange(80) * 6.; z = np.where(s < 240, -5.94, -.32); e = ease(z, line(80, 6))
        self.assertLessEqual(grade(s, e), LIMIT + 1e-6); self.assertAlmostEqual(e[0], -5.94); self.assertAlmostEqual(e[-1], -.32)
        ramp = np.clip(s * .06, 0, 6); self.assertTrue(np.allclose(ease(ramp, line(80, 6)), ramp))

    def test_the_end_of_a_tunnel_stays_down(self):
        # The road beside the ramp lies on the ground, the tunnel under it keeps its depth and the ramp climbs behind it.
        s = np.arange(0, 201, 5.); z = np.where(s < 60, -6., np.minimum(-6 + (s - 60) * .06, 0)); want = np.zeros(len(s)); hold = s < 60; hold[-1] = True
        n = fit(s, want, hold, z)
        self.assertTrue(np.allclose(n[s < 60], -6)); self.assertLessEqual(grade(s, n), RAMP + 1e-6); self.assertAlmostEqual(n[-1], z[-1])

    def test_no_room_for_a_ramp(self):
        s = np.arange(0, 21, 5.); z = np.array([-6., -6, -6, -3, 0]); hold = np.array([1, 0, 0, 0, 1], bool)
        self.assertIsNone(fit(s, np.zeros(5), hold, z))

    def test_steepest(self): self.assertAlmostEqual(steepest(np.array([[0, 0], [10, 0], [16, 0.]]), np.array([0, 1, 6.62])), 5.62 / 6)

    def test_a_deck_over_a_motorway_stands_higher(self):
        # A bridge crosses at x = 400. Over a motorway the deck leaves 5.5 m free under a girder of 2 m, over a street the usual height.
        def deck(c, f):
            xy = np.array([[0, 0], [800, 0], [400, -400], [400, 400.]]); road = lambda i, a, b, c, f, lev: dict(id=i, a=a, b=b, P=xy[[a, b]], c=c, f=f, lev=lev, l=(2, 0), lw=3.6, cf=0)
            E = [road(0, 0, 1, 4, 4, 1), road(1, 2, 3, c, f, 0)]; net.solve_elevation(E, xy, None, None)
            return max(E[0]["o"]), max(abs(E[1]["o"])), max(steepest(e["P"], e["o"]) for e in E)
        for c, f, want in ((0, 1, 7.7), (1, 1, 7.7), (0, 3, 6.6), (5, 0, 6.6)):
            top, low, g = deck(c, f); self.assertAlmostEqual(top, want, 1); self.assertEqual(low, 0); self.assertLessEqual(g, LIMIT + 1e-6)

    def test_a_low_crossing_gets_room_from_all_roads_around_it(self):
        # Road 0 passes 2 m over road 1, and road 1 passes over road 2. Road 3 runs beside road 1 and belongs to the same level.
        def road(i, a, b, p, q, o, lev, k=81): return dict(id=i, a=a, b=b, P=np.linspace(p, q, k), o=np.interp(np.linspace(0, 1, k), np.linspace(0, 1, len(o)), o).astype(float), lev=lev, l=(1, 0), lw=3.6, c=2, f=1, cf=0)
        def roads(): return [road(0, 0, 1, (0, -400), (0, 400), [0, 8, 0], 2), road(1, 2, 3, (-400, 0), (400, 0), [0, 6, 0], 1), road(2, 4, 5, (90, -400), (90, 400), [0, 0], 0), road(3, 6, 7, (-400, 3.7), (400, 3.7), [0, 6, 0], 1)]
        E = roads(); changed, done = clear.repair(E); z = lambda i, x, y: clear.height(E[i], x, y)
        self.assertGreater(z(0, 0, 0) - z(1, 0, 0), clear.WANT); self.assertGreater(z(1, 90, 0) - z(2, 90, 0), 4.5);
        self.assertGreaterEqual({r[:2] for r in done}, {(0, 1), (0, 3)}); self.assertTrue(all(r[5] >= clear.LOW for r in done)); self.assertLessEqual(max(steepest(e["P"], e["o"]) for e in E), LIMIT); self.assertLessEqual(np.abs(E[1]["o"] - E[3]["o"]).max(), clear.LEVEL + .01)
        self.assertEqual(clear.repair(E)[1], [])   # a second run finds nothing

    def test_the_map_in_the_game(self):
        n, top = update.steep(update.LIVE); self.assertEqual(n, 0, f"{n} roads are steeper than {LIMIT:.0%}, the worst has {top:.0%}")
        self.assertEqual(update.low(update.LIVE), [])

if __name__ == "__main__": unittest.main()
