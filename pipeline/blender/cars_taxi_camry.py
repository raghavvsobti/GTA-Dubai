"""Dubai taxi: the Camry in cream, the roof in the colour of the operator (it comes from the vehicle), sign on the roof."""
from cars_livery import *
from cars_camry import CAR


def build(q=0):
    C = base({**CAR, 'id': 'taxi_camry', 'lean': True, 'gap': .0046}, q); recolour(C, CREAM, 1.36); x = -.12; y = roof_y(C, x); h = .15
    box_(C, 'trim', .12, .03, .50, .006, (x, y + .012, 0), BASE); box_(C, 'lit', .17, h, .62, .025, (x, y + .03 + h / 2, 0), LIT)
    for d in (1, -1): board(C, 'TAXI', .066, (x + d * .0875, y + .072, d * .165), d, INK); board(C, 'تاكسي', .066, (x + d * .0875, y + .078, -d * .145), d, INK)
    word(C, 'TAXI', .115, -.62, .60, INK); word(C, 'تاكسي', .12, .42, .605, INK); rear_word(C, 'TAXI', .044, .950, INK); return C
