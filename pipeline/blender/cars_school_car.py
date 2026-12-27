"""Small white saloon of the driving school: the Corolla with L cards and a yellow line. The full model gets its roof box in the game (src/game/learner.ts), so only the traffic levels carry one here."""
from cars_livery import *
from cars_corolla import CAR


def build(q=0):
    C = base({**CAR, 'id': 'school_car', 'lean': True}, q); recolour(C, WHITE); band(C, .455, .515, .86, -.93, YELLOW); word(C, 'L', .2, .42, .60, RED)
    c = C.c # upright boards beside the plates, clear of the paint at all four corners
    for d, z, y, at in ((1, .42, .44, c.Fb), (-1, -.42, .765, c.Rr)):
        x = d * max(d * at(z + i * .09, y + j * .09)[0] for i in (-1, 0, 1) for j in (-1, 0, 1)); card(C, (x + d * .014, y, z), (0, 0, -d), (0, 1, 0), .20)
    if q == 0: return C
    x = -.10; y = roof_y(C, x); h = .2; box_(C, 'lit', .24, h, .92, .02, (x, y + .02 + h / 2, 0), LIT); [board(C, 'LEARNER', .1, (x + d * .123, y + .075, 0), d, INK) for d in (1, -1)]; return C
