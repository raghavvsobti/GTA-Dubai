"""Police saloon for traffic: the Camry in white with a green band that rises to the back."""
from cars_livery import *
from cars_camry import CAR


def build(q=0):
    C = base({**CAR, 'id': 'police_camry'}, q); recolour(C, WHITE); r = lambda x: .13 * max(0, -x - .2); band(C, lambda x: .42 + r(x) * .6, lambda x: .62 + r(x), 1.02, -.92, GREEN); band(C, lambda x: .644 + r(x), lambda x: .666 + r(x), 1.02, -.92, LIME)
    light_bar(C, -.15, 1.12); word(C, 'POLICE', .115, .38, .69, GREEN); word(C, 'شرطة', .115, -.42, .485, WHITE); return C
