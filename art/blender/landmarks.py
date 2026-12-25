"""Kit for landmarks in true size, on top of the kit in props.py. The models are in pipeline/blender/sights_icons.py, landmarks_city.py and the other sights_*.py files.

Plans follow the OpenStreetMap footprints: x runs along the footprint's long axis, y is to its left, z is up.
`part` is the facade kind that the shader in landmarks.ts draws: 0 plain, 1 Burj curtain wall, 2 metal bands, 3 deep grid,
4 hotel windows, 5 balconies, 6 sail tower wall, 7 clear glass, 8 sail fabric, 9 gold rings, 10 steel with script, 11 light, 12 panels.
"""
import json, os, sys, time
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from props import *

STEELF, ROOF = st(0xc3cace, .32, .75), st(0xa9a59b, .9)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))
def lerpt(tab, x):
    """Piecewise linear table [(x, y)...]."""
    return float(np.interp(x, [t[0] for t in tab], [t[1] for t in tab]))


def skin(m, rings, style, u=None, v=None, closed=True, angle=35, cap0=None, cap1=None):
    """Surface through rings (anticlockwise seen from above, bottom to top) with wall coordinates in metres. Caps take their own style."""
    n = len(rings[0]); R = np.array(rings, float); k = n if closed else n - 1
    if u is None: q = np.concatenate([R, R[:, :1]], 1); u = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=1), axis=2).mean(0))]); u -= u[k] / 2
    if v is None: v = [float(r[:, 2].mean()) for r in R]
    V, F = loft(rings, False, False, closed); uv = []
    for i in range(len(rings) - 1):
        for j in range(k): uv.append([(u[j], v[i]), (u[j + 1], v[i]), (u[j + 1], v[i + 1]), (u[j], v[i + 1])])
    m.add((V, F), style, angle=angle, solid=False, uv=uv)
    if cap1: m.add(([tuple(p) for p in rings[-1]], [tuple(range(n))]), cap1, solid=False)
    if cap0: m.add(([tuple(p) for p in rings[0]], [tuple(range(n - 1, -1, -1))]), cap0, solid=False)


def prism(m, plan, z0, z1, style, roof=ROOF, **k): skin(m, [[(x, y, z) for x, y in plan] for z in (z0, z1)], style, cap1=roof, **k)
def rot(p, a): return (p[0] * cos(a) - p[1] * sin(a), p[0] * sin(a) + p[1] * cos(a))
def oblong(c, a, l, w, z0, z1, m, style, roof=ROOF): prism(m, [(c[0] + q[0], c[1] + q[1]) for q in (rot(p, a) for p in ((-l / 2, -w / 2), (l / 2, -w / 2), (l / 2, w / 2), (-l / 2, w / 2)))], z0, z1, style, roof)
def bar(m, a, b, r, style, n=6, r1=None, cap=False): m.add(cyl(a, b, r, r1, n, cap, cap), style, angle=100 if n < 6 else 65, solid=False)
def ell(a, b, n, c=(0, 0)): return [(c[0] + a * cos(2 * pi * i / n), c[1] + b * sin(2 * pi * i / n)) for i in range(n)]
