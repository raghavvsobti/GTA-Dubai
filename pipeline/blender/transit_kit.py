"""Helpers of the transit scripts: letters as geometry, outlines, and small shapes. Blender space: x forward, y left, z up, metres."""
import os, sys
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(os.path.join(HERE, '../..')); sys.path[:0] = [os.path.join(ROOT, 'art/blender'), HERE]
from landmarks import *
import shapely, shapely.geometry as sg
from transit_letters import letters


def flat(g, at, tol=0):
    """Triangles of a flat shape, put into space by at(u, v). Faces look along du x dv."""
    V, F = [], []
    if tol: g = g.simplify(tol)
    for t in shapely.get_parts(shapely.constrained_delaunay_triangles(g)):
        c = list(t.exterior.coords)[:3]; a = (c[1][0] - c[0][0]) * (c[2][1] - c[0][1]) - (c[2][0] - c[0][0]) * (c[1][1] - c[0][1]); c = c if a > 0 else c[::-1]; o = len(V); V += [tuple(at(*p)) for p in c]; F.append((o, o + 1, o + 2))
    return V, F


def text(m, s, h, at, style, bold=True, steps=2, tol=None):
    """A line of text on a surface: at(u, v) with u to the reader's right and v up."""
    g = letters(s, h, bold, steps); m.add(flat(g, at, h * .012 if tol is None else tol), style, solid=False); return g.bounds[2] - g.bounds[0]
def side(y, z, x=0.0):
    """Wall of a vehicle or a hall, seen from outside. y > 0 is the left side."""
    return (lambda u, v: (x - u, y, z + v)) if y > 0 else (lambda u, v: (x + u, y, z + v))
def front(x, z, y=0.0): return lambda u, v: (x, y + u, z + v)
def back(x, z, y=0.0): return lambda u, v: (x, y - u, z + v)
