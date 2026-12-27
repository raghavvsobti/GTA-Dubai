"""The player on foot: five gaits from a stroll to a fast run and a look around, written to public/assets/models/foot_clips.bin in the form of outings_anim.py.
Recordings of the Rocketbox library (MIT). On top of them own work: both halves of a step are the same step, the body is upright, shoulders turn against the hips, the elbows bend as they do in life and the head stays calm.
Every gait begins where the left heel comes down and has the right one at the half, so the game can mix them at any speed. `rest` = the skeleton for the tests, `off` = the share of the cycle at which that foot leaves the ground, `way` = metres of a whole cycle.
python foot_clips.py <out.bin> <root of the library>"""
import json, struct, sys
import numpy as np
import people_anim as pa, people_mocap as pm
from people_clips import loose, turned
from people_rig import bones

KEYS = 32
# recording, arms nearer (deg), fingers, then: lean of the trunk (deg), swing of the arms (times), mean bend and swing of the elbow (deg), turn of the pelvis and of the chest against it (deg to each side)
GAITS = dict(
    a=dict(slow=('m_walk_slow_02', 3, 22, 1.5, 1.05, 25, 11, 4, 4), walk=('m_walk_neutral', 3, 24, 2.5, 1.1, 30, 18, 6, 6), fast=('m_walk_fast_02', 3, 27, 4, 1.15, 40, 21, 8, 8), jog=('m_run_neutral', 6, 34, 6, 1.15, 88, 9, 6, 11), run=('m_run_fast_01', 5, 38, 7, 1.1, 90, 15, 9, 13)),
    b=dict(slow=('f_walk_slow_02', 1, 20, 1, 1.2, 24, 10, 5, 4), walk=('f_walk_neutral', 1, 22, 2, .95, 30, 17, 8, 6), fast=('f_walk_fast_02', 1, 25, 3.5, 1.1, 38, 19, 9, 7), jog=('f_run_neutral', 3, 32, 6, .8, 92, 9, 6, 11), run=('f_run_fast_01', 3, 36, 7, .85, 94, 14, 9, 14)))
LOOK = dict(a=('m_idle_look_around_01', 0, None), b=('f_idle_look_around_01', 0, None))
X, Y = np.array([1., 0, 0]), np.array([0, 1., 0])


def even(q):
    for t in range(1, len(q)): f = (q[t] * q[t - 1]).sum(1) < 0; q[t, f] *= -1
    return q


def spin(ax, deg): a = np.radians(np.asarray(deg, float)) / 2; return np.concatenate([np.sin(a)[..., None] * ax, np.cos(a)[..., None]], -1)
def inv(q): return q * [-1, -1, -1, 1]
def mats(q): x, y, z, w = np.moveaxis(q, -1, 0); return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1).reshape(*q.shape[:-1], 3, 3)


def world(q, m, body):
    """Turns and places of all bones in centimetres. m = shift of the hips."""
    J = bones(body); D, P = {}, {}
    for i, n in enumerate(J): p, at = J[n]; D[n] = q[:, i] if p is None else turned(D[p], q[:, i]); P[n] = at + m if p is None else P[p] + np.einsum('tij,j->ti', mats(D[p]), at - J[p][1])
    return D, P


def soles(D, P, body):
    """Heel and ball of both feet, points of the sole."""
    J = bones(body); out = {}
    for s in 'LR': a, t = J['foot' + s][1], J['toe' + s][1]; R = mats(D['foot' + s]); out[s] = [P['foot' + s] + np.einsum('tij,j->ti', R, np.array(o) - a) for o in ((a[0], .4, a[2] - 5.5), (t[0], .4, t[2] + 1.5))]
    return out


def at(q, m, u):
    """The pose at a place between two keys."""
    i = np.minimum(np.floor(u).astype(int), len(q) - 2); k = (u - i)[:, None]; return pm.slerp(q[i], q[i + 1], k[:, None]), m[i] * (1 - k) + m[i + 1] * k


def quats(D, body): return even(np.array([[pa.quat(r) for r in f] for f in pm.local(D, body)]))


def cycle(root, name, body):
    """One double step in place, from the left heel strike on, both halves alike. Seconds, turns, shift of the hips, metres, share of the ground contact."""
    ts, D, h = pm.clip(root, name, body, 60); J = bones(body); N = list(J); way = h[-1] - h[0]; n = len(ts) - 1; q = quats(D, body); m = h - J['hips'][1]
    m[:, [0, 2]] -= way[[0, 2]] * (ts / ts[-1])[:, None]; m[:, [0, 2]] -= m[:-1, [0, 2]].mean(0); q[-1] = q[0]; m[-1] = m[0]; even(q); D, P = world(q, m, body); S = soles(D, P, body); v = way[2] / n
    def stance(s):
        lo = np.minimum(*[p[:-1, 1] for p in S[s]]); k = np.where(S[s][0][:-1, 1] < S[s][1][:-1, 1], 0, 1); z = np.stack([p[:, 2] for p in S[s]]); vz = np.diff(z, axis=1); slide = np.abs(vz[k, np.arange(n)] + v) / v
        g = np.percentile(lo, 4); on = (lo < g + 2.2) & (slide < .45); r = np.concatenate([on, on, on]); best = (0, 0); i = 0
        while i < len(r):
            j = i
            while j < len(r) and (r[j] or (j + 2 < len(r) and r[j + 1:j + 3].any())): j += 1
            if j - i > best[1] - best[0] and i >= n // 2: best = (i, j)
            i = max(j, i) + 1
        return best[0] % n, (best[1] - best[0]) / n
    (l, a), (r, b) = stance('L'), stance('R'); T = np.linspace(0, n, KEYS + 1); two = lambda k: (np.concatenate([k[:-1], k]))
    ql, ml = at(two(q), two(m), l + T); qr, mr = at(two(q), two(m), r + T)
    # The step that begins on the right, seen in a mirror, is the same step again.
    side = lambda k: k[:-1] + dict(L='R', R='L')[k[-1]] if k[-1] in 'LR' else k; F = [N.index(side(k)) for k in N]; qm = qr[:, F] * [1, -1, -1, 1]; mm = mr * [-1, 1, 1]; return ts[-1], pm.slerp(ql, qm, .5), (ml + mm) / 2, float(np.hypot(way[0], way[2]) / 100), (a + b) / 2


def yaw(D): f = mats(D)[..., 2]; return np.degrees(np.unwrap(np.arctan2(f[:, 0], f[:, 2])))


def shape(q, m, body, lean, swing, bend, flex, hip, breast, calm=.25):
    """The bearing: what a walk has in common in all people who walk well."""
    N = list(bones(body)); I = N.index; q = even(q.copy()); K = len(q); w = np.arange(K) / KEYS * 2 * np.pi
    def add(n, d): q[:, I(n)] = turned(d, q[:, I(n)])
    def aim(n, r): D, _ = world(q, m, body); p = bones(body)[n][0]; q[:, I(n)] = turned(inv(D[p]), r) if p else r
    # Pelvis: the hip of the leg in front goes with it. The legs keep their place in the world.
    D, P = world(q, m, body); y = yaw(D['hips']); y -= y[:-1].mean(); keep = {n: D[n] for n in ('legL', 'legR', 'spine')}; s = -1 if (y[:-1] * np.cos(w[:-1])).sum() < 0 else 1; want = s * hip * np.cos(w - np.radians(8)); add('hips', spin(Y, want - y))
    for n, r in keep.items(): aim(n, r)
    # Trunk: upright with a lean, the shoulders against the hips.
    D, P = world(q, m, body); t = P['neck'] - P['hips']; tilt = np.degrees(np.arctan2(t[:, 2], t[:, 1])); more = lean - tilt[:-1].mean() - (tilt - tilt[:-1].mean()) * .4; arms = {n: D[n] for n in ('armL', 'armR')}
    for n, k in (('spine', .4), ('mid', .35), ('chest', .25)): add(n, spin(X, more * k))
    D, _ = world(q, m, body); c = yaw(D['chest']); c -= c[:-1].mean(); d = -s * breast * np.cos(w - np.radians(8)) - c
    for n, k in (('mid', .5), ('chest', .5)): add(n, spin(Y, d * k))
    side = np.degrees(np.arctan2(*(np.moveaxis((lambda D, P: (P['neck'] - P['hips'])[:, [0, 1]])(*world(q, m, body)), 1, 0)))); add('mid', spin(np.array([0, 0, 1.]), side * .5))
    # Arms: against the legs, from the shoulder, with the elbow bent. The elbow closes when the arm comes forward.
    for g, z in (('L', 1), ('R', -1)):
        D, P = world(q, m, body); u = P['fore' + g] - P['arm' + g]; a = np.degrees(np.arctan2(u[:, 2], -u[:, 1])); mid = a[:-1].mean(); add('arm' + g, inv(D['clav' + g]) * 0 + spin(X, 0)); r = turned(spin(X, -(a - mid) * (swing - 1)), D['arm' + g]); aim('arm' + g, r)
        D, P = world(q, m, body); u, f = P['fore' + g] - P['arm' + g], P['hand' + g] - P['fore' + g]; e = np.degrees(np.arccos(np.clip((u * f).sum(1) / np.linalg.norm(u, axis=1) / np.linalg.norm(f, axis=1), -1, 1))); a = np.degrees(np.arctan2(u[:, 2], -u[:, 1])); k = (a - a[:-1].mean()) / max(np.abs(a - a[:-1].mean()).max(), 1e-3); to = bend + flex * k; ax = np.cross(u, f); ax /= np.linalg.norm(ax, axis=1, keepdims=True)
        fix = np.tile(np.array([-1., 0, 0]), (K, 1)); fix -= u * ((fix * u).sum(1) / (u * u).sum(1))[:, None]; fix /= np.linalg.norm(fix, axis=1, keepdims=True); mix = np.clip((e - 8) / 20, 0, 1)[:, None]; ax = ax * mix + fix * (1 - mix); ax /= np.linalg.norm(ax, axis=1, keepdims=True); h = np.radians(to - e) / 2; aim('fore' + g, turned(np.column_stack([ax * np.sin(h)[:, None], np.cos(h)]), D['fore' + g]))
    # Head: it looks ahead and rides calmly over the steps.
    D, _ = world(q, m, body); mean = np.array([0, 0, 0, 1.]); aim('neck', pm.slerp(np.tile(mean, (K, 1)), pm.slerp(D['neck'], D['chest'], .3), .45)); D, _ = world(q, m, body); aim('head', pm.slerp(np.tile(mean, (K, 1)), D['head'], calm)); q[-1] = q[0]; return even(q)


def tracks(q, m, body, off, wide):
    """The feet keep apart: no foot that carries comes nearer to the middle line than wide, in centimetres from its ankle. The whole leg opens a little at the hip, the sole keeps its place."""
    I = list(bones(body)).index; q = q.copy(); c = np.arange(len(q)) / KEYS % 1
    for s, g, late in (('L', 1, 0), ('R', -1, .5)):
        for _ in range(3):
            D, P = world(q, m, body); on = (c + late) % 1 < off; x = P['foot' + s][:, 0] * g; need = wide - x[on].min()
            if need < .05: break
            a = np.degrees(np.arctan2(need, (P['leg' + s] - P['foot' + s])[on, 1].mean())); q[:, I('leg' + s)] = turned(inv(D['hips']), turned(spin(np.array([0, 0, 1.]), a * g), D['leg' + s])); E, _ = world(q, m, body); q[:, I('foot' + s)] = turned(inv(E['shin' + s]), D['foot' + s])
    return even(q)


def gait(root, name, body, arm, curl, *bearing):
    T, q, m, way, off = cycle(root, name, body); q = loose(shape(q, m, body, *bearing), body, arm, curl); m = m.copy(); q = tracks(q, m, body, off, 8.5 if body == 'a' else 7.5)
    # The lower sole of the foot that carries stands on the ground, on the mean of the cycle.
    S = soles(*world(q, m, body), body); c = np.arange(KEYS) / KEYS; low = np.where(c < off, np.minimum(S['L'][0], S['L'][1])[:-1, 1], 9e9); m[:, 1] -= np.median(low[low < 9e8]); return T, even(q), m, way, off


def main(out, root):
    head = dict(clips=[]); raw = bytearray()
    for body in 'ab':
        J = bones(body); N = list(J); head.setdefault('rest', {})[body] = [[n, J[n][0], *np.round((J[n][1] - (J[J[n][0]][1] if J[n][0] else 0)) / 100, 4).tolist()] for n in N]; C = {k: gait(root, v[0], body, *v[1:]) for k, v in GAITS[body].items()}; n, t0, t1 = LOOK[body]; ts, q, m = pm.way(root, n, body, t0, t1, 8, 1.); C['around'] = ts[-1], loose(q, body, *((5, 13) if body == 'a' else (0, 12))), m, 0, 1
        for c, (T, q, m, way, off) in C.items():
            tr = []; m = (m + J['hips'][1]) / 100; assert np.isfinite(q).all() and np.isfinite(m).all(), c
            for k, n in enumerate(N):
                if np.abs(np.abs(q[:, k, 3]) - 1).max() < 1e-6: continue
                a = q[:, k] if np.abs(q[:, k] - q[0, k]).max() > 2e-3 else q[:1, k]; tr.append([n, len(a), len(raw) // 2]); raw += np.round(a * 32767).astype('<i2').tobytes()
            head['clips'].append(dict(name=c, body=body, sec=round(float(T), 4), keys=len(q), bones=tr, move=len(raw) // 2, way=round(way, 4), off=round(float(off), 3))); raw += np.round(m * 10000).astype('<i2').tobytes(); print(body, c, round(float(T), 3), 's', round(way, 3), 'm', round(way / T, 2), 'm/s', 'off', round(float(off), 2))
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(out, 'wb').write(struct.pack('<I', len(h)) + h + raw); print(len(raw) + len(h), 'bytes')


if __name__ == '__main__': main(*sys.argv[1:3])
