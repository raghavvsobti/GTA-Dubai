"""Clips for the outings: four dances, a DJ, the driver, sitting on a carpet, coffee, the saddle. Same bones and same tools as people_anim.py.
   python outings_anim.py public/assets/models/outings_clips.bin
File: 4 bytes length of the head, the head as JSON, then whole numbers of 16 bits. The dances run at 120 beats a minute, sixteen beats long, and come from the recordings of Microsoft Rocketbox. src/render/outings/clips.ts reads the file."""
import json, struct, sys
import numpy as np
from people_anim import Body, X, Y, Z, ax, base, gait, quat, wave
from people_rig import bones

BEAT = .5
ease = lambda u: u * u * (3 - 2 * u)
def hit(t, T=BEAT, ph=0.): return .5 - .5 * np.cos(2 * np.pi * (t / T + ph))  # 0 on the beat, 1 between two beats
def turnabout(t, T, lag=0., move=.42):
    """Goes from side to side: 1 for one half of T, -1 for the other. move = share of the half that the way takes."""
    u = ((t - lag) / T) % 1; h = (u * 2) % 1; s = 1 if u < .5 else -1; return s * (2 * ease(min(1, h / move)) - 1), (np.sin(np.pi * min(1, h / move)) if h < move else 0.)


def trunk(b, t, sway=0., twist=0., bounce=3., nod=5., lean=2.):
    k = b.k; d = 1 - hit(t); b.move = np.array([0, -2.2 - bounce * d, 0]) * k; b.set('hips', ax(Z, -sway * .6) @ ax(Y, -twist * .35)); b.set('spine', ax(Z, sway * .5) @ ax(Y, twist * .5) @ ax(X, lean * .5 + 1.5 * d)); b.set('chest', ax(Z, sway * .35) @ ax(Y, twist * .7) @ ax(X, lean * .5 + 2 * d)); b.set('neck', ax(X, 1 + nod * .4 * d) @ ax(Y, -twist * .4)); b.set('head', ax(X, -2 + nod * d) @ ax(Z, -sway * .5) @ ax(Y, -twist * .3)); return d


def feet(b, places, lift=(0, 0), heel=(0, 0), out=12):
    for i, n in enumerate('LR'): f = b.rest('foot' + n); p = places[i]; b.leg(n, f + np.array([p[0], lift[i] + heel[i] * .11, p[1]]), out, heel[i], heel[i] * .8)


def pose(name, body, t, T):
    b = Body(body); k = b.k; w = .90 if body == 'b' else 1.; Q = lambda x, y, z: np.array([x * w, y * k, z * k]); s = wave(t, T); br = wave(t, T, 2, .1); first = ((t / 2) % 1) < .5
    if name == 'dance1':  # step and touch, arms swing with bent elbows
        c, _ = turnabout(t, 2.0, .10, .6); l, ll = turnabout(t, 2.0, 0. if first else .28, .42); r, lr = turnabout(t, 2.0, .28 if first else 0., .42); d = trunk(b, t, 5 * c, 9 * c, 2.6); b.move[0] += 11 * c * k
        feet(b, ((11 * l + 1, 1), (11 * r - 1, 0)), (ll * 5, lr * 5)); s = wave(t, 1.0, 1, .1)
        for n, g in (('L', 1), ('R', -1)): u = g * s; h = b.move[0] / k / w; b.arm(n, Q(h + g * (17 - 4 * max(0, u)), 108 + 9 * u + 2 * d, 21 + 9 * u), [g * .9, -.5, -.6], [-g * .25, .55 + .3 * u, .8], [-g * .9, .1, .1], (52, 58), (44, 52), (16, 24))
    if name == 'dance2':  # one hand up, the knees keep the beat
        s = wave(t, 2.0); d = trunk(b, t, 6 * s, 5 * s, 4.2, 7, 3); b.move[0] += 5 * s * k; feet(b, ((4, 3), (-4, -3)), heel=(7 * max(0, -s) * (1 - d), 7 * max(0, s) * (1 - d)))
        p = 5.5 * (1 - d); q = ease(min(1, max(0, (np.sin(2 * np.pi * t / T) + .3) / .5))); h = b.move[0] / k / w
        b.arm('R', Q(h - 21, 150 + 22 * q + p, 17 + 4 * d), [-1, -.25, .15], [.08, 1, .10 - .25 * d], [.25, 0, 1], (10, 14), (4, 6), (4, 8), 3); b.arm('L', Q(h + 18, 104 + 3 * d, 24), [.9, -.5, -.5], [-.35, .35, .9], [-.75, .5, .1], (46, 50), (40, 46), (14, 22))
    if name == 'dance3':  # the shoulders turn, the heels change
        s = wave(t, 1.0); m = wave(t, 4.0); d = trunk(b, t, 2 * m, 17 * s, 2.4, 4, 4); b.move[0] += 3 * m * k; b.set('hips', ax(Y, -11 * s) @ ax(Z, 3 * s)); feet(b, ((3, 4), (-3, -2)), heel=(16 * max(0, s), 16 * max(0, -s))); h = b.move[0] / k / w
        for n, g in (('L', 1), ('R', -1)): u = g * s; b.arm(n, Q(h + g * 15 + 7 * s, 117 + 5 * u, 25 - 8 * u), [g * 1, -.35, -.3], [-g * .75, .25, .6], [-g * .2, -.95, .2], (58, 62), (52, 58), (18, 26))
    if name == 'dance4':  # small steps to the side and a clap on two and four
        c, _ = turnabout(t, 2.0, .05, .7); l, ll = turnabout(t, 2.0, 0. if first else .3, .4); r, lr = turnabout(t, 2.0, .3 if first else 0., .4); trunk(b, t, 4 * c, -7 * c, 2.2, 5); b.move[0] += 8 * c * k; feet(b, ((8 * l + 1, 0), (8 * r - 1, 1)), (ll * 4, lr * 4))
        a = 1 - (.5 + .5 * np.cos(2 * np.pi * (t - .5) / 1.0)) ** 3; y = 124 + 10 * wave(t, T); h = b.move[0] / k / w
        for n, g in (('L', 1), ('R', -1)): b.arm(n, Q(h + g * (1.6 + 15 * a), y - 3 * a, 32 - 6 * a), [g * .9, -.65, -.3], [-g * .18 * a, .8, .55], [-g, 0, -.02 + .2 * a], (8, 10), (4, 6), (2, 6))
    if name == 'dj':  # hands on the desk, one of them goes up in the second half
        s = wave(t, 2.0); d = trunk(b, t, 3 * s, 4 * s, 2.6, 9, 9); feet(b, ((3, 5), (-3, -3)), heel=(9 * d, 0)); q = ease(min(1, max(0, (np.sin(2 * np.pi * (t / T - .5)) + .1) / .45)))
        b.arm('L', Q(21 + 2 * wave(t, 1.0), 101.5, 43), [.9, -.2, -.5], [-.15, -.28, .95], [-.1, -.95, -.25], (28, 30), (18, 22), (4, 10)); lo = np.array([-19 + 5 * wave(t, 1.0, 1, .2), 101.5, 42]); hi = np.array([-24, 158 + 5 * d, 20]); p = lo + (hi - lo) * q; b.arm('R', Q(*p), [-.95, -.3 + .1 * q, -.4 + .5 * q], [.1, -.28 + 1.28 * q, .95 - .85 * q], [.1, -.95 + .95 * q, -.25 + 1.2 * q], (24 - 14 * q, 26 - 14 * q), (16, 18), (4, 10))
    if name == 'drive':  # eyes 70 cm over the seat, hands at ten and two. The turn of the wheel comes from the code
        b.move = np.array([0, 30. - b.H, 0]); b.set('hips', ax(X, -16)); b.set('spine', ax(X, 3 + .5 * br)); b.set('chest', ax(X, 4) @ ax(Y, 1.5 * s)); b.set('neck', ax(X, 5)); b.set('head', ax(X, 3 + 1.2 * s) @ ax(Y, 5 * wave(t, T, 1, .3)))
        for n, g in (('L', 1), ('R', -1)): b.leg(n, np.array([g * 11., 14., 62. * k]), 6, -8); S = b.world('arm' + n)[1]; b.arm(n, S + np.array([g * -.5, -10.5 + g * 1.2 * s, 44.]) * k, [g * .8, -.9, -.3], [-g * .30, .62, .72], [-g * .85, -.25, .45], (56, 62), (50, 58), (26, 26))
    if name == 'ride':  # beside or behind the driver on the dunes: one hand at the grip over the door
        b.move = np.array([.5 * s, 30. - b.H + .5 * wave(t, T, 2), 0]); b.set('hips', ax(X, -14)); b.set('spine', ax(X, 3 + .5 * br) @ ax(Z, 1.6 * s)); b.set('chest', ax(X, 3) @ ax(Z, 1.2 * s)); b.set('neck', ax(X, 4)); b.set('head', ax(X, 2 + 1.5 * s) @ ax(Y, 8 * wave(t, T, 1, .3)))
        for n, g in (('L', 1), ('R', -1)): b.leg(n, np.array([g * 11., 14., 60. * k]), 6, -8)
        S = b.world('armR')[1]; b.arm('R', S + np.array([-15. + s, 27., 17.]) * k, [-.8, -.3, .5], [.1, .75, .65], [.1, -.65, .75], (62, 68), (56, 62), (24, 28)); b.arm('L', Q(12, 37, 34), [.8, -.5, -.4], [-.2, -.1, .97], [0, -1, .05], (14, 20), (10, 16), (4, 10))
    if name == 'saddle':  # sways with the camel, both hands on the bow of the saddle
        b.move = np.array([1.4 * s, 34. - b.H + .8 * wave(t, T, 2), 2.2 * wave(t, T, 1, .25)]); b.set('hips', ax(X, -4 + 4.5 * wave(t, T, 1, .25)) @ ax(Z, 2.5 * s)); b.set('spine', ax(X, 3 - 3 * wave(t, T, 1, .2)) @ ax(Z, -1.6 * s)); b.set('chest', ax(X, 2 - 2 * wave(t, T, 1, .2)) @ ax(Z, -1.2 * s)); b.set('neck', ax(X, 2)); b.set('head', ax(X, -2 + 1.5 * wave(t, T, 1, .4)))
        for n, g in (('L', 1), ('R', -1)): b.leg(n, np.array([g * 33., -14., 20. * k]), 14, -4, pole=[g * .75, .35, .8]); b.arm(n, Q(g * 5 + 1.4 * s, 47 + (0 if g < 0 else 1.5), 33), [g * .8, -.6, -.4], [-g * .35, -.1, .95], [-g * .2, -.95, .1], (52, 58), (46, 54), (18, 24))
    if name == 'crouch':  # one knee down beside a wheel, the hands at the valve
        b.move = np.array([0, 47. * k - b.H, 0]); b.set('hips', ax(X, 12)); b.set('spine', ax(X, 13 + .6 * br)); b.set('chest', ax(X, 11)); b.set('neck', ax(X, 8)); b.set('head', ax(X, 4 + 2 * s) @ ax(Y, 4 * s)); b.leg('L', np.array([13., 9.0, 27.]) * k, 10); b.leg('R', np.array([-11., 12.5, -30.]) * k, 4, 62, 52, pole=[-.1, -.6, .8]); u = wave(t, T, 3)
        b.arm('R', Q(-3 + .7 * u, 42 + .5 * u, 56), [-.9, -.3, -.3], [.35, -.05, .95], [.75, -.55, .2], (40, 46), (24, 30), (10, 18)); b.arm('L', Q(9, 44, 53), [.9, -.4, -.2], [-.45, .1, .9], [-.8, -.4, .2], (38, 42), (28, 34), (8, 14))
    if name in ('floor', 'floortalk', 'cup'):  # legs crossed on a carpet
        b.move = np.array([1.2 * s, 15. * k - b.H, 0]); b.set('hips', ax(X, -9)); b.set('spine', ax(X, 9 + .6 * br) @ ax(Z, -.8 * s)); b.set('chest', ax(X, 6 - br) @ ax(Y, 3 * s)); b.set('neck', ax(X, 3)); b.set('head', ax(X, -4 + s) @ ax(Y, 5 * wave(t, T, 1, .3)))
        b.leg('L', np.array([-9., 8.5, 25.]) * k, 40, 14, pole=[1, .20, .35]); b.leg('R', np.array([13., 8.0, 37.]) * k, 40, 14, pole=[-1, .20, .35])
        for n, g in (('L', 1), ('R', -1)): K = b.world('shin' + n)[1]; b.arm(n, K + np.array([g * -7., 9., -7.]) * k, [g * .9, .1, -.5], [g * .1, -.35, .9], [-g * .2, -.95, -.1], (24, 28), (18, 22), (2, 6))
        if name == 'floortalk': o = wave(t, T, 2); b.arm('R', Q(-20 + 4 * o, 62 + 6 * wave(t, T, 3, .1), 30 + 3 * o), [-.8, -.6, -.3], [.1, .35, 1], [.5, .8, .1], (20, 22), (10, 12), (0, 6)); b.set('head', ax(X, -2 + 3 * wave(t, T, 3)) @ ax(Y, 9 * wave(t, T, 1, .2)))
        if name == 'cup': q = ease(np.clip(1.6 * np.sin(2 * np.pi * t / T) - .35, 0, 1)); R, P = b.world('head'); m = P + R @ (np.array([-2.5, -3.5, 14.]) * k); lo = Q(-12, 47, 31); b.arm('R', lo + (m - lo) * q, [-.8, -.6, -.2], [.55, .25, .8], [.75, .1, -.65], (40, 46), (30, 36), (20, 24)); b.set('head', ax(X, -4 - 5 * q))
    if name == 'lounge':  # on a sunbed, the back leans at 40 degrees
        b.move = np.array([0, 44. - b.H, -18.]); b.set('hips', ax(X, -52)); b.set('spine', ax(X, 6 + .8 * br)); b.set('chest', ax(X, 5)); b.set('neck', ax(X, 14)); b.set('head', ax(X, 14 + 2 * s) @ ax(Y, 14 * s)); b.leg('L', np.array([12., 42., 74. * k]), 22, -50); b.leg('R', np.array([-10., 42., 56. * k]), 8, 0, pole=[-.1, 1, .2])
        C, P = b.world('chest'); b.arm('R', P + C @ (np.array([-31., -34, 12.]) * k), [-.9, -.3, -.4], [.1, -.6, .8], [.3, -.9, -.2], (22, 26), (16, 20), (2, 8)); b.arm('L', P + C @ (np.array([15., -30, 21.]) * k), [.9, -.2, -.4], [-.75, -.4, .5], [-.1, -.8, -.6], (24, 28), (18, 22), (2, 8))
    if name == 'pour':  # bends over the tray: the pot in the left hand, the cup in the right, as it is done in the Gulf
        base(b, t, T, .4, 0); q = ease(np.clip(1.4 * np.sin(2 * np.pi * t / T) + .3, 0, 1)); b.set('hips', ax(X, 14)); b.set('spine', ax(X, 10)); b.set('chest', ax(X, 8)); b.set('neck', ax(X, 6)); b.set('head', ax(X, 6 + s)); b.move += [0, -3, -6]
        for n, g in (('L', 1), ('R', -1)): b.leg(n, b.rest('foot' + n) + np.array([g * 2, 0, 5. * g]), 9)
        b.arm('R', Q(-9, 86, 42), [-.9, -.5, -.3], [.4, .1, .9], [.7, .6, .2], (34, 40), (26, 32), (14, 18)); b.arm('L', Q(9, 104 + 8 * q, 40), [.9, -.1, -.3], [-.55, -.1, .8], [-.8, -.1, -.5], (54, 60), (48, 56), (20, 26))
    if name == 'photo':  # both hands hold a phone up
        base(b, t, T, .5); b.set('head', ax(X, -4 + s))
        for n, g in (('L', 1), ('R', -1)): b.arm(n, Q(g * 8.5, 149 + .6 * s, 37), [g * .8, -.9, -.1], [-g * .45, .85, .25], [-g * .8, -.1, -.45], (40, 44), (24, 30), (4, 12))
    if name == 'bar':  # leans with one arm on a counter of 1.08 m, a glass in the other hand
        base(b, t, T, .7, 5); q = ease(np.clip(2 * np.sin(2 * np.pi * t / T) - 1.1, 0, 1)); b.arm('L', Q(15, 112, 30), [.9, .0, -.3], [-.85, -.12, .35], [0, -1, .1], (18, 20), (12, 14), (2, 6)); R, P = b.world('head'); m = P + R @ (np.array([-2.5, -4.5, 15.]) * k); lo = Q(-15, 113, 33); b.arm('R', lo + (m - lo) * q, [-.9, -.6, -.2], [.5, .15, .85], [.8, .1, -.6], (42, 48), (34, 40), (22, 26))
    if name == 'lead': gait(b, t / T, .92, .6); S = b.world('armR')[1]; b.arm('R', S + np.array([-12, -34, -24.]) * k, [-.8, .1, -.8], [-.1, -.5, -.85], [.9, -.1, -.1], (60, 66), (56, 62), (24, 28))  # walks in front of a camel, one hand holds the rope behind
    return b


CLIPS = dict(dance1=8., dance2=8., dance3=8., dance4=8., dj=8., drive=6., saddle=2.4, crouch=4., floor=6., floortalk=6., cup=9., pour=6., photo=5., bar=9., lead=1.24, lounge=7., ride=5.)

# Recorded dances: name, beats a minute of the recording, seconds from where to look for the start. They are stretched to 120 beats a minute, sixteen beats long.
DANCES = dict(dance1=(('m_dancing_neutral', 135, 0, 11), ('f_dancing_neutral', 134, 0, 14)), dance2=(('m_dancing_cool', 140, 0, 12), ('f_dancing_cool', 148, 0, 9)),
              dance3=(('m_dancing_cool', 140, 12, 23), ('f_dancing_affective', 118, 2, 20)), dance4=(('m_dancing_neutral', 135, 11, 14.3), ('f_dancing_cool', 148, 9, 17)))


def recorded(root, c, body, T, n):
    """n + 1 poses of a recorded dance on the beat: the hips are low at the first beat, and the end is close to the start."""
    import people_mocap as pm
    f, bpm, a, b = DANCES[c][body == 'b']; F = 60; ts, D, h = pm.clip(root, f, body, F); L = pm.local(D, body); q = np.array([[quat(r) for r in k] for k in L]); y = h[:, 1]; w = 2 * T * 60 / bpm; t = np.arange(len(y)) / F; P = 120 / bpm
    for i in range(1, len(q)): k = (q[i] * q[i - 1]).sum(1) < 0; q[i, k] *= -1
    z = np.array([(y[(t >= s) & (t < s + w)] * np.exp(-2j * np.pi * t[(t >= s) & (t < s + w)] / P)).sum() for s in (a,)])[0]; low = ((np.pi - np.angle(z)) / (2 * np.pi) * -P) % P; best = None
    for s in np.arange(low, len(y) / F, P):
        if not a <= s <= b or s + w > t[-1]: continue
        i, j = int(round(s * F)), int(round((s + w) * F)); e = np.linalg.norm(q[i] - q[j], axis=1).sum() + np.linalg.norm(h[i] - h[j]) * .05
        if best is None or e < best[0]: best = e, s
    s = best[1]; u = (s + np.arange(n + 1) / n * w) * F; i = np.clip(np.floor(u).astype(int), 0, len(q) - 2); k = (u - i)[:, None, None]; Q = q[i] * (1 - k) + q[i + 1] * k; Q /= np.linalg.norm(Q, axis=2, keepdims=True); m = h[i] * (1 - k[:, 0]) + h[i + 1] * k[:, 0]; Q, m = pm.loop(Q, m - m.mean(0) * [1, 0, 1], int(n / T * .9)); print(c, body, f, round(s, 2), round(best[0], 2)); return Q, m


def main(out, root):
    head = dict(clips=[]); raw = bytearray()
    for body in 'ab':
        J = bones(body); N = list(J)
        for c, T in CLIPS.items():
            n = int(round(T * (16 if c.startswith('dance') or c in ('dj', 'lead', 'saddle') else 10))); q = np.zeros((n + 1, len(N), 4)); m = np.zeros((n + 1, 3))
            if c in DANCES: q, m = recorded(root, c, body, T, n); m = m / 100
            for i in range(0 if c in DANCES else n + 1): b = pose(c, body, i / n * T % T, T); q[i] = [quat(b.L.get(k, np.eye(3))) for k in N]; m[i] = (b.move + J['hips'][1]) / 100
            for i in range(1, n + 1): f = (q[i] * q[i - 1]).sum(1) < 0; q[i, f] *= -1
            assert np.isfinite(q).all() and np.isfinite(m).all(), c
            tr = []
            for i, k in enumerate(N):
                if np.abs(np.abs(q[:, i, 3]) - 1).max() < 1e-6: continue
                a = q[:, i] if np.abs(q[:, i] - q[0, i]).max() > 1e-4 else q[:1, i]; tr.append([k, len(a), len(raw) // 2]); raw += np.round(a * 32767).astype('<i2').tobytes()
            head['clips'].append(dict(name=c, body=body, sec=T, keys=n + 1, bones=tr, move=len(raw) // 2)); raw += np.round(m * 10000).astype('<i2').tobytes()
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(out, 'wb').write(struct.pack('<I', len(h)) + h + raw); print(len(raw) + len(h), 'bytes', len(head['clips']), 'clips')


if __name__ == '__main__': main(*sys.argv[1:3])
