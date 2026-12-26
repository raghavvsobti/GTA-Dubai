"""Motion made in code: poses from targets for hands and feet. All bones rest parallel to the world, so a clip works in the axes of the body. Recorded motion: people_mocap.py."""
import numpy as np
from people_rig import bones, hand

FPS = 15
unit = lambda v: np.asarray(v, float) / max(np.linalg.norm(v), 1e-9)


def ax(a, deg):
    """Turn about an axis."""
    a = unit(a); t = np.radians(deg); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K


X, Y, Z = np.eye(3); MX = np.diag([-1., 1, 1])
def frame(a, b): a = unit(a); b = np.asarray(b, float); b = unit(b - a * (b @ a)); return np.column_stack([a, b, np.cross(a, b)])
def turn(a0, b0, a1, b1): return frame(a1, b1) @ frame(a0, b0).T


def quat(R):
    w = np.sqrt(max(0, 1 + R[0, 0] + R[1, 1] + R[2, 2])) / 2; x = np.sqrt(max(0, 1 + R[0, 0] - R[1, 1] - R[2, 2])) / 2; y = np.sqrt(max(0, 1 - R[0, 0] + R[1, 1] - R[2, 2])) / 2; z = np.sqrt(max(0, 1 - R[0, 0] - R[1, 1] + R[2, 2])) / 2; q = np.array([np.copysign(x, R[2, 1] - R[1, 2]), np.copysign(y, R[0, 2] - R[2, 0]), np.copysign(z, R[1, 0] - R[0, 1]), w]); return q / np.linalg.norm(q)


EXTRA = (8., 14., 9.)  # the hands of the avatars rest with straight fingers
class Body:
    """One moment of a clip. Turns are kept in world axes and written out per bone."""
    def __init__(self, body):
        J = self.J = bones(body); self.b = body; self.k = 1. if body == 'a' else .932; self.L = {}; self.move = np.zeros(3); j = lambda a, b: unit(J[b][1] - J[a][1]); self.ARM, self.FORE, self.HAND, self.H = j('armL', 'foreL'), j('foreL', 'handL'), hand(body), J['hips'][1][1]; self.hinge = unit(np.cross(self.ARM, self.FORE)); t = J['toeL'][1] - J['footL'][1]; self.out = np.degrees(np.arctan2(t[0], t[2]))
    def rest(self, n): return self.J[n][1]
    def set(self, n, R): self.L[n] = R; return self
    def world(self, n):
        p, at = self.J[n]
        if p is None: return self.L.get(n, np.eye(3)), at + self.move
        R, P = self.world(p); return R @ self.L.get(n, np.eye(3)), P + R @ (at - self.J[p][1])

    def limb(self, n, names, at, pole, u0, f0, h0, reach=.997):
        """Two bones so that the end of the second reaches a place. pole = side to which the middle joint points."""
        a, b, c = (x + n for x in names); M = MX if n == 'R' else np.eye(3); Rp, S = self.world(a) if a not in self.L else (None, None); par = self.J[a][0]; Rp, Pp = self.world(par); S = Pp + Rp @ (self.rest(a) - self.rest(par)); L1, L2 = np.linalg.norm(self.rest(b) - self.rest(a)), np.linalg.norm(self.rest(c) - self.rest(b)); d = np.asarray(at, float) - S; D = min(np.linalg.norm(d), (L1 + L2) * reach); d = unit(d); ca = (L1 ** 2 + D ** 2 - L2 ** 2) / (2 * L1 * D); h = np.sqrt(max(0, 1 - ca * ca)); p = np.asarray(pole, float); p = unit(p - d * (p @ d)); E = S + d * L1 * ca + p * L1 * h; W = S + d * D; u1, f1 = unit(E - S), unit(W - E); q = np.cross(p, d); q = unit(q) * (1 if np.dot(np.cross(u1, f1), np.cross(p, d)) >= 0 else 1); sg = np.cross(u1, f1); q = unit(sg) if np.linalg.norm(sg) > 1e-3 else unit(np.cross(d, p) * -1)
        A0, F0, H0 = M @ u0, M @ f0, (M @ h0) * (-1 if n == 'R' else 1); Ra = turn(A0, H0, u1, q); Rf = turn(F0, H0, f1, q); self.L[a] = Rp.T @ Ra; self.L[b] = Ra.T @ Rf; return Rf

    def arm(self, n, wrist, pole, fingers, palm, curl=(12, 14), index=None, thumb=(0, 0), spread=0):
        """wrist = place, fingers = where they point, palm = where the palm looks, all in the world."""
        Rf = self.limb(n, ('arm', 'fore', 'hand'), wrist, pole, self.ARM, self.FORE, self.hinge); HAND, FORE = self.HAND, self.FORE; M = MX if n == 'R' else np.eye(3); Rh = turn(M @ HAND @ -Y, M @ HAND @ -X, fingers, palm); rel = Rf.T @ Rh; f = M @ FORE; v = np.array([rel[2, 1] - rel[1, 2], rel[0, 2] - rel[2, 0], rel[1, 0] - rel[0, 1]]); tw = 2 * np.arctan2(quat(rel)[:3] @ f, quat(rel)[3]); tw = (tw + np.pi) % (2 * np.pi) - np.pi; T = ax(f, np.degrees(tw) * .7); self.L['twist' + n] = T; self.L['hand' + n] = T.T @ rel; self.fingers(n, curl, index, thumb, spread); del v; return self

    def fingers(self, n, curl, index=None, thumb=(0, 0), spread=0):
        HAND = self.HAND; c = HAND @ -Z; M = MX if n == 'R' else np.eye(3); t = lambda a, d: M @ ax(a, d) @ M; index = index or curl; E = EXTRA; self.L['rest1' + n] = t(c, curl[0] + E[0]); self.L['rest2' + n] = t(c, curl[1] + E[1]); self.L['rest3' + n] = t(c, curl[1] * .6 + E[2]); self.L['index1' + n] = t(c, index[0] + E[0] - 3) @ t(HAND @ X, spread); self.L['index2' + n] = t(c, index[1] + E[1] - 3); self.L['index3' + n] = t(c, index[1] * .6 + E[2] - 2); self.L['thumb1' + n] = t(HAND @ unit([-.2, -.9, .2]), thumb[0]) @ t(HAND @ unit([.75, .1, -.6]), -thumb[1] * .3) ; self.L['thumb2' + n] = t(HAND @ unit([.7, .25, -.65]), -thumb[1]); self.L['thumb3' + n] = t(HAND @ unit([.7, .25, -.65]), -thumb[1] * .6)

    def leg(self, n, ankle, toe_out=6, pitch=0., toe=0., pole=None):
        """ankle = place, pitch = heel up in degrees."""
        s = 1 if n == 'L' else -1; o = np.radians(toe_out) * s; fwd = np.array([np.sin(o), 0, np.cos(o)]); u = unit(self.rest('shinL') - self.rest('legL')); f = unit(self.rest('footL') - self.rest('shinL')); Rf = self.limb(n, ('leg', 'shin', 'foot'), ankle, fwd if pole is None else pole, u, f, X); Rw = ax(Y, np.degrees(o) - self.out * s) @ ax(X, pitch); self.L['foot' + n] = Rf.T @ Rw; self.L['toe' + n] = ax(X, -toe); return self


def wave(t, T, k=1, ph=0.): return np.sin(2 * np.pi * (k * t / T + ph))
def keys(t, T, K):
    """Smooth way through (time, value) pairs that repeats after T."""
    K = sorted(K, key=lambda q: q[0]); a = [q[0] for q in K]; v = [np.asarray(q[1], float) for q in K]; i = (np.searchsorted(a, t, 'right') - 1) % len(K); j = (i + 1) % len(K); d = (a[j] - a[i]) % T or T; u = np.clip(((t - a[i]) % T) / d, 0, 1); u = u * u * u * (u * (6 * u - 15) + 10); return v[i] * (1 - u) + v[j] * u


def base(b, t, T, sway=1., lean=0., rest=0.):
    """Breath, weight from one leg to the other, feet on the ground. rest = 1: the weight stays on the right leg, the hip there is high, the shoulder low, the left knee loose."""
    k = b.k; c = rest; s = wave(t, T) * sway * (1 - .45 * c); br = wave(t, T, 2, .1); b.move = np.array([1.5 * s - 3.0 * c, -.9 - .35 * abs(s) - .5 * c, .25 * wave(t, T, 1, .3)]) * k; b.set('hips', ax(Z, 1.5 * s - 3.6 * c) @ ax(Y, 3.0 * c) @ ax(Y, 1.6 * wave(t, T, 1, .2)) @ ax(X, lean * .3)); b.set('spine', ax(Z, -1.0 * s + 3.0 * c) @ ax(X, .9 + .35 * br + lean * .35)); b.set('chest', ax(Z, -.8 * s + 2.6 * c) @ ax(Y, -2.0 * c) @ ax(X, -1.2 - .9 * br + lean * .35) @ ax(Y, -1.2 * wave(t, T, 1, .25))); b.set('neck', ax(X, 2.0 + .4 * br)); b.set('head', ax(Z, .5 * s - 2.6 * c) @ ax(X, -1.2 + .5 * wave(t, T, 1, .4)) @ ax(Y, 2.0 * wave(t, T, 1, .55)))
    for n, g in (('L', 1), ('R', -1)): b.set('clav' + n, ax(Z, g * (.9 * br - 4.5))); f = b.rest('foot' + n); L = c * (g > 0); b.leg(n, f + np.array([g * (0. if b.b == 'a' else -2.) + 2.2 * L + 2.2 * c * (g < 0) , 0, 1.6 * g * .7 + 5.5 * L]), 9 + 11 * L)


def hang(b, n, t, T, out=0., fwd=0.):
    s = 1 if n == 'L' else -1; R, P = b.world('arm' + n); k = b.k; w = P + np.array([s * (3.2 + out + .3 * wave(t, T, 1, .2)), -51.0, 6.0 + fwd + .5 * wave(t, T, 1, .1 * s + .3)]) * k; b.arm(n, w, [s * .35, 0, -1], [s * -.06, -1, .16], [-s, -.1, -.12], (10, 12), (6, 8), (0, 6))


def pose(name, body, t, T):
    """The whole body at the time t of a clip."""
    b = Body(body); k = b.k; w = .90 if body == 'b' else 1.; Q = lambda x, y, z: np.array([x * w, y * k, z * k])
    if name in ('stand', 'listen', 'luggage'):
        base(b, t, T, 1. if name != 'luggage' else .7, 0., dict(stand=1., listen=.55, luggage=.4)[name])
        if name == 'listen': n = keys(t, T, [(0, [0]), (1.2, [0]), (1.5, [6]), (1.8, [1]), (2.1, [5]), (2.5, [0]), (5.0, [0]), (5.4, [7]), (5.9, [0])])[0]; b.set('head', b.L['head'] @ ax(X, n + 1) @ ax(Z, 3 + 1.5 * wave(t, T, 1, .3))); g = wave(t, T, 2, .1) * .3; b.arm('R', Q(-1.5, 98 + g, 16.5), [-1, -.15, -.45], [.72, -.42, .30], [.25, -.1, -1], (34, 30), (28, 26), (10, 10)); b.arm('L', Q(3.5, 96.5 + g, 18.2), [1, -.15, -.45], [-.74, -.42, .16], [-.25, -.1, -1], (30, 28), (26, 24), (10, 10)); return b
        hang(b, 'L', t, T)
        if name == 'luggage': b.arm('R', Q(-29, 91.5 + .3 * wave(t, T, 2), -3), [-.4, 0, -1], [-.06, -1, .12], [1, 0, -.1], (66, 72), (62, 70), (30, 30))
        else: hang(b, 'R', t, T)
    if name == 'talk':
        base(b, t, T, .8, 1.5, .45); o = keys(t, T, [(0, [0, 0]), (1.0, [3, 5]), (2.2, [-1, -6]), (3.6, [4, 3]), (5.2, [0, -4]), (6.6, [3, 6])]); b.set('head', b.L['head'] @ ax(X, o[0]) @ ax(Y, o[1]) @ ax(Z, o[1] * .3))
        r = keys(t, T, [(0, [-15, 106, 27, .30, .20, 1, .55, .75, .1]), (.7, [-18, 112, 31, .10, .45, 1, .5, .85, -.1]), (1.2, [-17, 108, 31, .15, .15, 1, .5, .8, 0]), (1.7, [-20, 113, 30, -.05, .4, 1, .45, .9, 0]), (2.5, [-13, 105, 26, .45, .05, 1, .7, .55, .1]), (3.5, [-13, 114, 28, .35, .7, .8, .9, .1, -.4]), (4.1, [-14, 110, 30, .3, .4, 1, .9, .2, -.3]), (4.8, [-22, 110, 27, -.25, .3, 1, .35, .95, .1]), (5.8, [-18, 100, 22, .1, -.2, 1, .8, .35, .1]), (6.8, [-14, 103, 25, .3, 0, 1, .7, .6, .1])]); b.arm('R', Q(*r[:3]), [-.75, -.55, -.5], r[3:6], r[6:9], (20 + 10 * wave(t, T, 3), 22), (10, 12), (0, 6))
        l = keys(t, T, [(0, [17, 97, 20, -.3, -.25, 1, -.8, .35, .1]), (1.4, [16, 100, 24, -.3, .0, 1, -.75, .5, .1]), (2.6, [18, 107, 28, -.1, .3, 1, -.45, .85, 0]), (3.3, [17, 104, 27, -.2, .1, 1, -.5, .8, 0]), (4.6, [21, 109, 26, .2, .3, 1, -.35, .95, .1]), (5.6, [17, 98, 21, -.25, -.2, 1, -.8, .4, .1])]); b.arm('L', Q(*l[:3]), [.75, -.55, -.5], l[3:6], l[6:9], (24, 24), (14, 14), (0, 6))
    if name == 'phone':
        base(b, t, T, .9, 0., .8); b.set('neck', b.L['neck'] @ ax(Z, 3.0)); b.set('head', b.L['head'] @ ax(Z, 5) @ ax(X, 2 + 2 * wave(t, T, 2, .3))); R, P = b.world('head'); e = P + R @ (np.array([-10.6, 154.0, 5.8]) * [1, 1, 1] - np.array([0, 157, .2]) if body == 'a' else np.array([-10.4, -3.2, 5.5])); b.arm('R', e, [-.80, -.65, .25], R @ unit([.16, .93, -.42]), R @ unit([1, -.12, .12]), (46, 44), (30, 34), (12, 18)); hang(b, 'L', t, T)
    if name == 'text':
        base(b, t, T, .6, 0., .7); b.set('neck', ax(X, 13)); b.set('head', ax(X, 15 + 1.2 * wave(t, T, 1, .2)) @ ax(Y, 2 * wave(t, T))); tap = max(0, wave(t, .6)) * (wave(t, T, 1, .1) > -.5); b.arm('R', Q(-7.5, 113 + .3 * wave(t, T, 2), 25), [-.75, -.75, -.2], [.42, .72, .42], [.45, .30, -.85], (46, 40), (40, 38), (6, 8 + 16 * tap)); b.arm('L', Q(7.0, 111.5 + .3 * wave(t, T, 2), 25.5), [.75, -.75, -.2], [-.50, .66, .42], [-.40, .38, -.85], (40, 38), (34, 34), (6, 10 + 12 * max(0, wave(t, .6, 1, .5))))
    if name == 'wave':
        base(b, t, T, .8); a = 16 * wave(t, T, 4); b.set('chest', b.L['chest'] @ ax(Z, 2.5)); el = np.array([-38, 141, 9]); d = ax(Z, a) @ np.array([-.10, 1, .12]); b.arm('R', Q(*(el + d * 25)), [-.35, -1, .1], ax(Z, a * 1.25) @ np.array([-.03, 1, .1]), [.05, -.08, 1], (4, 6), (2, 4), (0, 0), 3); hang(b, 'L', t, T)
    if name == 'cheer':
        base(b, t, T, .4); j = abs(wave(t, T, 2)); b.move += [0, -1.8 + 2.2 * j, 0]; [b.leg(n, b.rest('foot' + n) + np.array([g * 1.6, 0, 0]), 9) for n, g in (('L', 1), ('R', -1))]; b.set('head', ax(X, -9)); b.set('chest', ax(X, -5))
        for n, s in (('L', 1), ('R', -1)): b.arm(n, Q(s * (25 - 2 * j), 163 + 11 * j, 10 + 2 * j), [s, -.55, .35], [s * -.10, 1, -.02], [-s * .5, 0, 1], (88, 95), (86, 95), (34, 40))
    if name == 'handshake':
        base(b, t, T, .5, 5); sh = 2.6 * wave(t, 1.0) * np.interp(t, [0, .3, 2.6, 3.2, T], [0, 1, 1, 0, 0]); b.set('head', b.L['head'] @ ax(X, 1 + 1.5 * wave(t, T, 2))); b.arm('R', Q(-9, 101 + sh, 42), [-.6, -.8, -.3], [.16, .08, 1], [1, .05, -.1], (34, 34), (28, 30), (8, 14)); hang(b, 'L', t, T)
    if name == 'clipboard':
        base(b, t, T, .6); u = keys(t, T, [(0, [16, 0]), (2.6, [16, 0]), (3.3, [0, 1]), (4.9, [0, 1]), (5.6, [16, 0])]); b.set('neck', ax(X, 2 + u[0] * .6)); b.set('head', ax(X, u[0]) @ ax(Y, 3 * wave(t, T, 1, .2) - 4)); b.arm('L', Q(9.5, 103, 23.5), [.85, -.7, -.35], [-.72, .10, .62], [-.42, .72, -.50], (36, 40), (30, 34), (-6, 6)); m = np.array([1.6 * wave(t, .9), .5 * wave(t, .45), .4 * wave(t, 1.3)]) * (1 - u[1]); b.arm('R', Q(*(np.array([-10.5, 109, 28]) + m - np.array([1, 5, 2]) * u[1])), [-.85, -.6, -.3], [.62, -.10, .55], [.45, -.75, -.25], (42, 48), (34, 44), (14, 22))
    if name == 'sit':
        s = wave(t, T); br = wave(t, T, 2, .1); f = 47.5; b.move = np.array([0, (f + 8.5) - b.H, 0]); b.set('hips', ax(X, -7)); b.set('spine', ax(X, 4 + .4 * br)); b.set('chest', ax(X, 4 - .9 * br) @ ax(Y, 1.5 * s)); b.set('neck', ax(X, 1.5)); b.set('head', ax(X, -3 + .8 * s) @ ax(Y, 3 * wave(t, T, 1, .3)))
        for n, g in (('L', 1), ('R', -1)): b.leg(n, np.array([g * (13.5 if body == 'a' else 8.0), b.rest('footL')[1], 40 * k + (g < 0) * 2.5]), 8); b.set('clav' + n, ax(Z, g * (.9 * br - 3))); K = b.world('shin' + n)[1]; b.arm(n, K + np.array([g * -1.5, 8.0, -15]), [g * .9, -.4, -.8], [-g * .22, -.24, 1], [-g * .15, -1, -.2], (20, 24), (14, 18), (0, 4))
    if name in ('drive', 'ride'):  # 0 = the seat under the hips, for people in and on vehicles
        car = name == 'drive'; b.move = np.array([0, 9 - b.H, 0]); lean = -21 if car else 9; b.set('hips', ax(X, lean * .7)); b.set('spine', ax(X, lean * .3 + 3)); b.set('chest', ax(X, 6)); b.set('neck', ax(X, -lean * .5)); b.set('head', ax(X, -lean * .5 - 5))
        for n, g in (('L', 1), ('R', -1)): b.leg(n, np.array([g * (12 if car else 15), -17 if car else -43, 66 * k if car else 33 * k + (g < 0) * 3]), 6, -28 if car else 0, 0, [g * .28, 1, .3] if car else [g * .3, .5, 1]); b.set('clav' + n, ax(Z, -g * 3)); b.arm(n, np.array([g * (15 if car else 31), 37 if car else 30, 41 if car else 45]) * [1, k, k], [g * .7, -1, -.2], [-g * .25, .55, .8] if car else [-g * .25, -.1, 1], [-g * .75, -.45, .1] if car else [0, -1, -.1], (56, 62), (52, 58), (18, 22))
    if name == 'walk': gait(b, t / T)
    return b


CYC = np.arange(0, 101, 10)
HIP = [29, 25, 16, 6, -4, -11, -5, 11, 24, 30, 29]
KNEE = ([0, 7, 15, 25, 35, 44, 52, 60, 67, 73, 80, 88, 95, 100], [5, 14, 18, 12, 6, 6, 16, 38, 57, 62, 50, 24, 6, 5])
ANK = ([0, 7, 20, 35, 47, 55, 62, 70, 80, 90, 100], [1, -5, 3, 8, 9, -6, -18, -8, 1, 3, 1])
TOE = ([0, 38, 50, 60, 66, 75, 100], [0, 0, 16, 26, 10, 0, 0])


def curve(x, y, u):
    from scipy.interpolate import PchipInterpolator
    x = np.asarray(x, float) / 100; return float(PchipInterpolator(np.concatenate([x[-3:-1] - 1, x, x[1:3] + 1]), np.concatenate([y[-3:-1], y, y[1:3]]))(u % 1))


STRIDE = 142.8  # cm for two steps, matches the phase of the street simulation: 4.4 per metre
def gait(b, u, amp=1., armamp=1.):
    """One cycle of two steps, left heel down at 0. Curves follow textbook gait data."""
    c = 2 * np.pi * u; b.set('hips', ax(Y, 5 * np.cos(c) * -1) @ ax(Z, 2.6 * np.sin(c + .35)) @ ax(X, 2)); b.set('spine', ax(Y, 3 * np.cos(c)) @ ax(Z, -1.4 * np.sin(c + .35)) @ ax(X, 1.5)); b.set('chest', ax(Y, 6.5 * np.cos(c)) @ ax(Z, -1.2 * np.sin(c + .35))); b.set('neck', ax(Y, -2.5 * np.cos(c)) @ ax(X, 1)); b.set('head', ax(Y, -2 * np.cos(c)) @ ax(X, -2 + 1.0 * np.cos(2 * c))); b.move = np.array([1.7 * np.sin(c + .1), 0, 0])
    for n, o, s in (('L', 0, 1), ('R', .5, -1)):
        v = u + o; h, k, a, t = curve(CYC, HIP, v) * amp, curve(*KNEE, v), curve(*ANK, v), curve(*TOE, v); R = b.world('hips')[0]; b.set('leg' + n, R.T @ ax(Z, s * .8) @ ax(Y, s * 1) @ ax(X, -h)); b.set('shin' + n, ax(X, k)); b.set('foot' + n, ax(X, -a)); b.set('toe' + n, ax(X, -t)); sw = -np.cos(2 * np.pi * v - .25); fl = 24 + 14 * sw; M = MX if n == 'R' else np.eye(3); hinge = b.hinge; FORE = b.FORE; dn = np.degrees(np.arctan2(b.ARM[0], -b.ARM[1])) - 9.5; el = np.degrees(np.arccos(b.ARM @ b.FORE)) - 11; b.set('clav' + n, ax(Y, -s * 2 * sw) @ ax(Z, -s * 4)); b.set('arm' + n, ax(X, -(17 * sw + 1) * armamp) @ (M @ ax(Z, -dn) @ M)); b.set('fore' + n, M @ ax(hinge, fl - el) @ M); b.set('twist' + n, M @ ax(FORE, 12) @ M); b.set('hand' + n, M @ ax(hinge, 6 + 6 * sw) @ M); b.fingers(n, (22, 26), (14, 18), (0, 8))
    low = min(b.world('foot' + n)[1][1] + (b.world('foot' + n)[0] @ (np.array(p) * b.k))[1] for n in 'LR' for p in ([0, -8.5, -6], [1.2, -8.5, 13.5])); b.move[1] -= low


CLIPS = dict(stand=6., talk=8., listen=7., phone=6., text=6., wave=3.2, walk=1.1, sit=6., clipboard=7., handshake=5., luggage=6., cheer=2.4)


def bake(body):
    """clip -> times, turn per bone as (keys, bones, 4), way of the hips as (keys, 3)."""
    N = list(bones(body)); out = {}
    for c, T in CLIPS.items():
        n = int(round(T * (FPS if c not in ('walk', 'wave', 'cheer') else 24))); ts = np.arange(n + 1) / n * T; q = np.zeros((n + 1, len(N), 4)); m = np.zeros((n + 1, 3))
        for i, t in enumerate(ts): b = pose(c, body, t % T, T); q[i] = [quat(b.L.get(k, np.eye(3))) for k in N]; m[i] = b.move
        for i in range(1, n + 1): f = (q[i] * q[i - 1]).sum(1) < 0; q[i, f] *= -1
        out[c] = ts, q, m
    return out
