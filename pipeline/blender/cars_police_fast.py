"""Fast patrol car: the Mustang in white with a green band that climbs over the rear wing, green bonnet stripes and a flat light bar."""
from cars_livery import *
from cars_mustang import CAR


def bonnet(C, z, w, sty):
    """Stripe along the bonnet, its middle z metres beside the middle of the car, on both sides."""
    c = C.c
    if C.q > 3: return
    rows = [[c.O.at(u, c.O.find(u, 2, v))[0] + A([0, .0016 if C.q < 2 else .006, 0]) for v in (z - w / 2, z, z + w / 2)] for u in (c.s_hood(x) for x in np.linspace(2.06, .86, (18, 12, 8, 5)[C.q]))]
    m = loft(rows, closed=False, deg=60); m = m if m.N[:, 1].sum() > 0 else m.flip(); put(C, 'trim', m, sty); put(C, 'trim', m.flipz(), sty)


def build(q=0):
    C = base({**CAR, 'id': 'police_fast'}, q); recolour(C, WHITE); r = lambda x: .17 * max(0, -x + .1)
    up = (.0012, .007, .009, .009, .009)[C.q]; say = (.0022, .013, .017, .017, .017)[C.q] # the thinner bodies stand up to a centimetre off the full one
    band(C, lambda x: .37 + r(x) * .55, lambda x: .55 + r(x), 1.02, -1.04, GREEN, up); band(C, lambda x: .574 + r(x), lambda x: .596 + r(x), 1.02, -1.04, LIME, up)
    bonnet(C, .30, .12, GREEN); bonnet(C, .395, .022, LIME)
    light_bar(C, -.36, 1.02); word(C, 'POLICE', .125, .16, .735, GREEN, say); word(C, 'شرطة', .115, -.30, .45, WHITE, say); return C
