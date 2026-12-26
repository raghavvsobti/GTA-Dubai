"""Civil Defence pickup for traffic: the Hilux in red with a yellow band, a light bar and a locker in the bed."""
from cars_livery import *
from cars_hilux import CAR


def build(q=0):
    C = base({**CAR, 'id': 'defence_pickup'}, q); recolour(C, st(0xb3141a, .26)); band(C, .74, .82, 1.06, -.84, YELLOW); band(C, .835, .850, 1.06, -.84, WHITE); band(C, .74, .82, -.86, -.98, YELLOW)
    light_bar(C, -.10, 1.20); word(C, 'CIVIL DEFENCE', .064, .60, .905, WHITE); word(C, 'الدفاع المدني', .085, -.34, .900, WHITE); word(C, '997', .13, -2.02, .980, WHITE)
    box_(C, 'trim', .95, .40, 1.24, .02, (-1.62, .905, 0), st(0xb3141a, .3)); box_(C, 'trim', .97, .03, 1.27, .008, (-1.62, 1.12, 0), st(0xb9bdc0, .3, .8))
    C.q < 2 and [put(C, 'trim', rbox(.02, .05, .16, .004, (-2.105, 1.01, z)), BLK) for z in (-.3, .3)]; return C
