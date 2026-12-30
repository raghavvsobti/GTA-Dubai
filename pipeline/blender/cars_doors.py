"""Outline of the left front door of every car, for the doors that open in the game (src/render/models/doors.ts).

    python cars_doors.py            writes data/doors.json

A car is one closed skin in its file. The game cuts the door out along these lines only when somebody opens it, so a shut door costs nothing. A door is a list of rows from the sill to the roof:
[height, rear edge, front edge, distance of the skin from the middle of the car at the rear edge, at the front edge], metres in the frame of the car. The right door is its mirror picture.
"""
import importlib, json, os, sys
from cars_kit import *
from shapely.geometry import LineString

IDS = 'sunny mini corolla civic camry tucson sportage hilux pajero fortuner jetour f150 mustang modely yukon patrol lc300 x5 lx600 sclass p911 rangerover gclass'.split()
SAME = dict(taxi_camry='camry', police_camry='camry', police_lc='lc300', defence_pickup='hilux', school_car='corolla', police_fast='mustang')


def trace(sh, poly, n=220):
    """Points of an outline of the sheet, on the car."""
    p = max(getattr(poly, 'geoms', [poly]), key=lambda g: g.area); e = p.exterior; return A([sh.at(*e.interpolate(i / n, normalized=True).coords[0])[0] for i in range(n)])


def rows(low, high, belt):
    """Both outlines as rows. belt: height where the pane begins."""
    out = []; P = Polygon([(p[0], p[1]) for p in low]).buffer(0); Q = Polygon([(p[0], p[1]) for p in high]).buffer(0); U = P.union(Q).buffer(.03, join_style='mitre').buffer(-.03, join_style='mitre'); U = max(getattr(U, 'geoms', [U]), key=lambda g: g.area)
    y0, y1 = U.bounds[1], U.bounds[3]; a = low[:, 1]; b = high[:, 1]
    ys = sorted({round(float(y), 4) for y in (y0 + .001, y0 + .012, y0 + .03, y0 + .06, *np.linspace(y0 + .14, belt - .03, 6), belt, *np.linspace(belt + .03, y1 - .07, 6), y1 - .045, y1 - .03, y1 - .018, y1 - .008, y1 - .002)})
    for y in ys:
        c = U.intersection(LineString([(-9, y), (9, y)])); x0, _, x1, _ = c.bounds; S = low if y < belt else high
        z = [abs(float(S[np.argmin((S[:, 0] - x) ** 2 + (S[:, 1] - y) ** 2 * 4), 2])) for x in (x0, x1)]; out.append([round(float(v), 4) for v in (y, x0, x1, *z)])
    return out


def door(id):
    m = importlib.import_module('cars_' + id); C = m.build(m.CAR, 0) if hasattr(m, 'CAR') and not hasattr(m, 'recolour') else m.build(0); d = C.front_door
    return dict(rows=rows(trace(d['B'], d['low']), trace(d['G'], d['high']), d['belt']), handle=[round(float(v), 4) for v in d['handle']], seat=[round(float(v), 4) for v in d['seat']], mirror=[round(abs(float(v)), 4) for v in C.moves['mirrorLeft']])


# vehicles of pipeline/blender/transit_*.py: outline from the side as x behind the front bumper and height, sec = half width at heights
CAB = lambda w, h, z0, zb, zt: [(w / 2 - .07, z0), (w / 2 - .02, z0 + .12), (w / 2, z0 + .5), (w / 2 - .02, zb), (w / 2 - .07, zt), (w / 2 - .12, h - .16)]
BUS = lambda w, h, tuck=.05, sill=.30: [(w / 2 - .05, sill), (w / 2 - .005, sill + .14), (w / 2, 1.05), (w / 2 - tuck * .3, h * .62), (w / 2 - tuck, h - .42)]
def cab(f, lc, w, h, z0=.42, zb=1.42, zt=2.34, seat=1.0): a = lc - .09; return dict(f=f, out=[(a, z0 + .2), (.24, z0 + .2), (.24, zb - .1), (.40, zt + .04), (a, zt + .04)], sec=CAB(w, h, z0, zb, zt), handle=(a - .20, zb - .135), seat=(seat, zb + .02, .52), belt=zb - .06)
def bus(f, x, wd, w, h, z0, z1, n=2, tuck=.05): c = f - x; return dict(f=f, out=[(c + wd / 2, z0), (c - wd / 2, z0), (c - wd / 2, z1), (c + wd / 2, z1)], sec=BUS(w, h, tuck), handle=(c + (wd / 2 - .025 if n == 1 else .02), 1.15), seat=(1.2, 1.2, -.62), belt=z0 + .5, leaves=n, side=-1)
VAN = [(.93, .24), (.99, .38), (1.01, .62), (.99, 1.05), (.944, 1.875), (.89, 2.31)]
HEAVY = dict(
    truck_container=cab(2.23, 2.28, 2.5, 3.18, zb=1.62, zt=2.56), truck_tipper=cab(4.45, 1.95, 2.46, 2.98), truck_mixer=cab(4.6, 1.95, 2.46, 2.98), truck_water=cab(4.4, 1.95, 2.46, 2.90), truck_fuel=cab(4.8, 1.95, 2.46, 2.92), truck_refuse=cab(4.75, 1.95, 2.46, 2.95), truck_flatbed=cab(4.75, 1.95, 2.46, 2.90),
    truck_recovery=cab(3.8, 1.72, 2.1, 2.42, .36, 1.26, 2.02), truck_box=cab(3.1, 1.60, 1.98, 2.12, .34, 1.16, 1.84), road_service=cab(3.45, 1.60, 2.1, 2.2, .34, 1.16, 1.84), fire_engine=cab(4.15, 1.62, 2.46, 2.95),
    van_panel=dict(f=2.965, out=[(2.27, .42), (1.24, .42), (1.24, 1.21), (1.80, 2.00), (2.27, 2.00)], sec=VAN, handle=(2.10, 1.08), seat=(2.05, .92, .5), belt=1.18), van_hiace=dict(f=2.69, out=[(1.88, .40), (.88, .40), (.88, 1.12), (1.40, 1.755), (1.88, 1.755)], sec=[(.86, .24), (.92, .38), (.94, .62), (.92, 1.05), (.88, 1.71), (.83, 1.995)], handle=(1.76, 1.02), seat=(1.58, .86, .45), belt=1.10),
    taxi_van=dict(f=2.3875, out=[(2.02, .30), (1.22, .30), (1.22, .97), (1.66, 1.475), (1.92, 1.505), (2.02, 1.505)], sec=[(.83, .20), (.88, .32), (.90, .62), (.88, 1.0), (.77, 1.36), (.71, 1.56)], handle=(1.88, .88), seat=(1.94, .62, .42), belt=.97), pickup_goods=dict(f=2.665, out=[(2.62, .40), (1.40, .40), (1.40, 1.09), (1.775, 1.575), (2.62, 1.59)], sec=[(.84, .30), (.89, .42), (.90, .78), (.88, 1.06), (.80, 1.40), (.74, 1.62)], handle=(2.43, .98), seat=(1.98, .72, .4), belt=1.08),
    bus_city=bus(6.0925, 4.72, 1.15, 2.55, 2.86, .36, 2.36), bus_artic=bus(5.2, 4.38, 1.05, 2.55, 2.9, .36, 2.40), bus_double=bus(6.5, 5.22, 1.1, 2.55, 4.2, .36, 2.04, tuck=.06), bus_open=bus(5.5, 4.22, 1.1, 2.55, 3.53, .36, 2.04, tuck=.06), bus_feeder=bus(4.25, 3.05, 1.05, 2.4, 2.84, .36, 2.32), bus_school=bus(5.63, 4.48, .95, 2.5, 3.04, .46, 2.36, tuck=.04), bus_coach=bus(6.15, 4.73, .98, 2.55, 3.69, .42, 2.45, 1, tuck=.06),
    bus_staff=dict(f=3.495, out=[(1.70, .50), (.50, .50), (.50, 1.20), (.86, 2.03), (1.70, 2.03)], sec=BUS(2.08, 2.605, .07, .34), handle=(1.55, 1.0), seat=(1.6, .86, .5), belt=1.18))
HEAVY['ambulance'] = HEAVY['van_panel']


def heavy(id):
    k = HEAVY[id]; f = k['f']; hw = lambda y: float(np.interp(y, [q[1] for q in k['sec']], [q[0] for q in k['sec']])); P = Polygon([(f - x, y) for x, y in k['out']]); _, y0, _, y1 = P.bounds; ys = sorted({y0 + .001, *(q[1] for q in k['out'][:-1] if y0 < q[1] < y1), *(q[1] for q in k['sec'] if y0 + .01 < q[1] < y1 - .01), k['belt'], (k['belt'] + y1) / 2, y1 - .001}); R = []
    for y in ys: x0, _, x1, _ = P.intersection(LineString([(-99, y), (99, y)])).bounds; R.append([round(float(v), 4) for v in (y, x0, x1, hw(y), hw(y))])
    s = k.get('side', 1); x, y = k['handle']; a, b, c = k['seat']; out = dict(rows=R, handle=[round(f - x, 4), y, round(hw(y) + .015, 4)], seat=[round(f - a, 4), b, c])
    if s < 0: out.update(side=-1, leaves=k['leaves'])
    return out


if __name__ == '__main__':
    out = {}
    for i in sys.argv[1:] or [*IDS, *HEAVY]: out[i] = heavy(i) if i in HEAVY else door(i); print(i, len(out[i]['rows']), out[i]['rows'][3], out[i]['rows'][-3], flush=True)
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../data/doors.json'); old = json.load(open(p)) if os.path.exists(p) else {}; old.update(out)
    open(p, 'w').write('{\n' + ',\n'.join(f'"{k}":{json.dumps(v, separators=(",", ":"))}' for k, v in old.items()) + '\n}\n')
