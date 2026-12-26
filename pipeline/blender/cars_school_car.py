"""Small white saloon of the driving school: the Corolla with L cards and a yellow line. The full model gets its roof box in the game (src/game/learner.ts), so only the traffic levels carry one here."""
from cars_livery import *
from cars_corolla import CAR


def build(q=0):
    C = base({**CAR, 'id': 'school_car'}, q); recolour(C, WHITE); band(C, .455, .515, .86, -.93, YELLOW); word(C, 'L', .2, .42, .60, RED)
    c = C.c; hp = Prof(*CAR['bonnet']['mid']); u = hp.at(0, 1.62); a, b = hp(u - .1), hp(u + .1); v = A([b[0] - a[0], b[1] - a[1], 0]); card(C, (1.62, hp(u)[1] + .012, 0), (0, 0, -1), v, .24)
    tp = Prof(*CAR['boot']['mid']); u = tp.at(0, -1.95, tp.key[2]); a, b = tp(u - .1), tp(u + .1); card(C, (-1.95, tp(u)[1] + .012, 0), (0, 0, 1), (b[0] - a[0], b[1] - a[1], 0), .22)
    if q == 0: return C
    x = -.10; y = roof_y(C, x); h = .2; box_(C, 'lit', .24, h, .92, .02, (x, y + .02 + h / 2, 0), LIT); [board(C, 'LEARNER', .1, (x + d * .123, y + .075, 0), d, INK) for d in (1, -1)]; return C
