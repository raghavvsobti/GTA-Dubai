"""Police off-roader for traffic: the Land Cruiser in white with a green band."""
from cars_livery import *
from cars_lc300 import CAR


def build(q=0):
    C = base({**CAR, 'id': 'police_lc'}, q); recolour(C, WHITE); r = lambda x: .10 * max(0, -x - .2); band(C, lambda x: .66 + r(x) * .6, lambda x: .88 + r(x), .98, -.90, GREEN); band(C, lambda x: .904 + r(x), lambda x: .926 + r(x), .98, -.90, LIME)
    light_bar(C, -.10, 1.30); word(C, 'POLICE', .105, .50, .965, GREEN); word(C, 'شرطة', .13, -.42, .735, WHITE); rear_word(C, 'POLICE', .07, .86, GREEN); return C
