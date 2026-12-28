"""Builds the people of the game from the avatars of Microsoft Rocketbox (MIT, Copyright (c) 2020 Microsoft).
usage: people_make.py TMP ROCKETBOX [rig] [heads] [bodies] [pictures] [name ...]      see people.sh"""
import json, os, sys, time
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from people_avatar import Avatar, sky, smooth, weld
from people_glb import Glb
from people_rig import SEAT, bones
import people_guest as guest, people_pictures as pic

HERE = os.path.dirname(os.path.abspath(__file__)); TMP, RB, *ARGS = sys.argv[1:]; os.makedirs(TMP, exist_ok=True); STEPS = [a for a in ARGS if a in ('rig', 'tiles', 'heads', 'bodies', 'pictures', 'crowd', 'fine')]; NAMES = [a for a in ARGS if a not in STEPS]
CAST = json.load(open(HERE + '/people_cast.json')); t0 = time.time(); say = lambda *a: print(f'[{time.time() - t0:6.1f}]', *a, flush=True)
TIERS = ('high', 'medium', 'low'); S = 2.; REGION = ('skin', 'top', 'bottom', 'shoes', 'inner', 'fixed')
short = lambda n: n.lower().replace('_child_', '_c').replace('_male_', '_m').replace('_female_', '_f').replace('female_', 'f_').replace('male_', 'm_').replace('adult_', 'a')


def islands(T, n):
    """Number of the connected piece per triangle."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    e = np.vstack([T[:, [0, 1]], T[:, [1, 2]]]); return connected_components(coo_matrix((np.ones(len(e)), e.T), (n, n)))[1][T[:, 0]]


def by_uv(m):
    """Corners with the same uv and place are one, so that a piece of the picture is one island."""
    k = np.column_stack([np.round(m.uv * 8192), np.round(m.V * 50)]).astype(np.int64); _, i = np.unique(k, axis=0, return_inverse=True); i = i.ravel(); return islands(i[m.T], i.max() + 1)


def look_up(img, uv): h, w = img.shape[:2]; return img[np.clip(((1 - uv[:, 1]) * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)]


def tone(a, m, img):
    """Colour of the cheeks and the forehead, linear 0..1."""
    e = SEAT[a.body]; c = m.V[m.T].mean(1) - e; ok = (np.abs(np.abs(c[:, 0]) - 4.6) < 1.3) & (np.abs(c[:, 1] + 3.0) < 1.6) & (c[:, 2] > -4) | (np.abs(c[:, 0]) < 3) & (np.abs(c[:, 1] - 4.2) < .9) & (c[:, 2] > -1); q = look_up(img, m.uv[m.T[ok]].mean(1)); return np.median(q, 0)


def neck_of(a, m, img, t):
    """Colour at the foot of the neck. The game brings it to the colour of the cheeks, because the skin of every body has that colour."""
    c = m.V[m.T].mean(1) - SEAT[a.body]; q = look_up(img, m.uv[m.T[(c[:, 1] < (max(-14.5, np.percentile(c[:, 1], 4) + 2.5) if a.body == 'b' else c[(np.abs(c[:, 0]) < 5) & (c[:, 2] > -7), 1].min() + 1.6)) & (np.abs(c[:, 0]) < 5) & (c[:, 2] > -7)]].mean(1)); q = q[q @ pic.LUM > .35 * float(t @ pic.LUM)]; q = np.median(q, 0) if len(q) > 3 else t; return [round(float(v), 4) for v in np.where(q <= .04045, q / 12.92, ((q + .055) / 1.055) ** 2.4)]


def hair_of(a, m, img, t):
    """Linear brightness of the hair above and behind the face."""
    c = m.V[m.T].mean(1) - SEAT[a.body]; q = look_up(img, m.uv[m.T[(c[:, 1] > 5) & (c[:, 1] < 13)]].mean(1)) @ pic.LUM; q = q[q < .55 * float(t @ pic.LUM)]; return round(float(np.median(((q + .055) / 1.055) ** 2.4)) if len(q) > 20 else .02, 4)


def head(a):
    """Zones per vertex of the head: open sky, where hair may be, thin parts, inside of the mouth."""
    m, _ = a.split(); return m


BUST = {}
def pale(a, m):
    """Triangles of the head that show skin, not hair."""
    img = pic.read(a.pic['head_color'], 1024, True)[..., :3]; t = tone(a, m, img) @ pic.LUM; return look_up(img, m.uv[m.T].mean(1)) @ pic.LUM > .5 * t


def bust(a, m):
    """Skin of the neck, the chest and the shoulders under the clothes, so that a head fits every neckline. It lies just inside the neck of the head and takes its colour from there: the picture of the throat is used a second time."""
    src = dict(a='Male_Adult_04', b='Female_Adult_03')[a.body]; e = SEAT[a.body][1]
    if src not in BUST: o = Avatar(RB, src); q = o.split()[0]; q = q.part(np.array([o.mats[i] == 'head' for i in q.m])); q = q.part((q.V[q.T][..., 1] < e - 6.2).all(1) & pale(o, q)); k = islands(weld(q.V)[q.T], len(q.V)); q = q.part(k == np.bincount(k).argmax()); BUST[src] = q
    q = BUST[src]; q = q.part(np.ones(len(q.T), bool)); V = q.V.copy(); q.V = V - q.N * (.22 + .5 * smooth(e - 16, e - 9, V[:, 1]) + .7 * smooth(6, 9, np.abs(V[:, 0])))[:, None]
    c = m.V[m.T].mean(1) - SEAT[a.body]; img = pic.read(a.pic['head_color'], 1024, True)[..., :3]; i = np.flatnonzero((c[:, 1] < (max(-14.5, np.percentile(c[:, 1], 4) + 2.5) if a.body == 'b' else c[(np.abs(c[:, 0]) < 5) & (c[:, 2] > -7), 1].min() + 1.6)) & (np.abs(c[:, 0]) < 5) & (c[:, 2] > -7)); g = i[pale(a, m)[i]]; i = g if len(g) else i; C = look_up(img, m.uv[m.T[i]].mean(1)); mid = np.median(C, 0); A = np.abs(np.linalg.det(np.dstack([m.uv[m.T[i]], np.ones((len(i), 3))]))); g = m.uv[m.T[i[np.argmin(np.abs(C - mid).sum(1) - 2e3 * np.minimum(A, 3e-5))]]].mean(0); u = V - V.mean(0); uv = g + u[:, :2] * .0004  # a plain spot of the throat with the usual colour
    q.uv = np.array(uv); q.D = {k: np.zeros_like(q.V) for k in m.D}; return q


def joined(m, q): from people_avatar import Mesh; n = len(m.V); return Mesh(np.vstack([m.V, q.V]), np.vstack([m.N, q.N]), np.vstack([m.uv, q.uv]), np.vstack([m.W, q.W]), np.vstack([m.T, q.T + n]), np.concatenate([m.m, np.full(len(q.T), m.m[0])]), {k: np.vstack([d, q.D[k]]) for k, d in m.D.items()})


def head_zones(a, m):
    e = SEAT[a.body]; P = m.V - e; ax = np.abs(P[:, 0]); isl = by_uv(m); V = np.zeros((len(m.V), 3)); n = np.bincount(isl); inner = np.zeros(len(m.V), bool)
    for i in np.flatnonzero(n):
        t = m.T[isl == i]; c = P[t].mean((0, 1)); w = np.ptp(m.uv[t].reshape(-1, 2), axis=0)
        if m.uv[t][..., 0].max() < .24 and m.uv[t][..., 1].max() < .42: inner[t.ravel()] = True  # teeth, tongue, gums
    ear = smooth(5.6, 6.6, ax) * smooth(-6.5, -4, P[:, 1]) * smooth(4.5, 2.5, P[:, 1]) * smooth(-14, -11, P[:, 2]) * smooth(-5, -7, P[:, 2]); nose = np.exp(-((P[:, 0] / 1.5) ** 2 + ((P[:, 1] + 3.6) / 1.3) ** 2 + ((P[:, 2] - 3.2) / 2.) ** 2)); V[:, 0] = ~inner * smooth(-15, -11, P[:, 1]); V[:, 1] = np.maximum(ear, nose * .8); V[:, 2] = inner; return V


def regions(a, m, info):
    """What each island of the picture shows: skin, top, bottom, shoes, inner, or fixed colour."""
    J = list(bones(a.body)); isl = by_uv(m); W = m.W[m.T].mean(1); img = np.concatenate([pic.read(a.pic['body_color'], 512, True)[..., :3]]); hand = W[:, [i for i, n in enumerate(J) if n[:4] in ('hand', 'thum', 'inde', 'rest')]].sum(1); foot = W[:, [i for i, n in enumerate(J) if n[:3] in ('foo', 'toe')]].sum(1); leg = W[:, [i for i, n in enumerate(J) if n[:3] in ('leg', 'shi')]].sum(1); area = np.linalg.norm(np.cross(m.V[m.T[:, 1]] - m.V[m.T[:, 0]], m.V[m.T[:, 2]] - m.V[m.T[:, 0]]), axis=1); C = look_up(img, m.uv[m.T].mean(1)); y = m.V[m.T].mean(1)[:, 1]; R = np.zeros(len(m.T), int); rows = []; arm = W[:, [i for i, n in enumerate(J) if n[:3] in ('arm', 'for', 'twi')]].sum(1); sk = np.average(C[hand > .5], axis=0) if (hand > .5).any() else np.ones(3)
    over = {int(k): REGION.index(v) for k, v in info.get('islands', {}).items()}; order = np.argsort(-np.bincount(isl, area)); mean = lambda i, q: (q[isl == i] * area[isl == i]).sum() / area[isl == i].sum()
    for r, i in enumerate(order):
        s = isl == i
        if not s.any(): continue
        c = np.average(C[s], axis=0, weights=area[s] + 1e-6); same = np.abs(np.log(np.maximum(c / c.sum(), 1e-3) / np.maximum(sk / sk.sum(), 1e-3))).max() < .16 and .7 < c.sum() / sk.sum() < 1.4; k = 0 if mean(i, hand) > .5 or same and mean(i, arm) + mean(i, leg) > .4 else 3 if mean(i, foot) > .5 and mean(i, y) < 16 else 2 if mean(i, leg) > .5 else 1; k = over.get(r, k); R[s] = k; rows.append((r, REGION[k], int(s.sum()), round(float(area[s].sum()) / 2), round(float(mean(i, y))), '#%02x%02x%02x' % tuple((c * 255).astype(int))))
    lin = np.where(C <= .04045, C / 12.92, ((C + .055) / 1.055) ** 2.4); return R, rows, [[round(float(v), 4) for v in np.average(lin[R == k], axis=0, weights=area[R == k] + 1e-6)] if (R == k).any() else [.5, .5, .5] for k in range(len(REGION))]


def chest_of(a, m, R, mean):
    """Skin at the neckline: an own piece, or painted beside the cloth."""
    img = pic.read(a.pic['body_color'], 1024, True)[..., :3]; lin = lambda q: np.where(q <= .04045, q / 12.92, ((q + .055) / 1.055) ** 2.4); T = m.T[(m.V[m.T].mean(1)[:, 1] > SEAT[a.body][1] - 36) & (np.abs(m.V[m.T].mean(1)[:, 0]) < 13)]; r = R[(m.V[m.T].mean(1)[:, 1] > SEAT[a.body][1] - 36) & (np.abs(m.V[m.T].mean(1)[:, 0]) < 13)]
    if not len(T): return None
    w = np.random.default_rng(1).dirichlet((1, 1, 1), 40); q = lin(look_up(img, np.einsum('kc,tcd->tkd', w, m.uv[T]).reshape(-1, 2))).reshape(len(T), 40, 3); A = np.linalg.norm(np.cross(m.V[T[:, 1]] - m.V[T[:, 0]], m.V[T[:, 2]] - m.V[T[:, 0]]), axis=1)[:, None] * np.ones(40); l = q @ pic.LUM
    ok = (r == 0)[:, None] & (l > .02) | (r == 1)[:, None] & (q[..., 0] / (q[..., 1] + .001) > 1.3) & (l / max(float(np.float32(mean[1]) @ pic.LUM), .008) > 4.5); return [round(float(v), 4) for v in np.average(q[ok], axis=0, weights=A[ok])] if ok.sum() > 60 else None


def cm_per_uv(m, sel): V, T = m.V, m.T[sel]; A = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1).sum(); u = m.uv; B = np.abs((u[T[:, 1], 0] - u[T[:, 0], 0]) * (u[T[:, 2], 1] - u[T[:, 0], 1]) - (u[T[:, 2], 0] - u[T[:, 0], 0]) * (u[T[:, 1], 1] - u[T[:, 0], 1])).sum(); return float(np.sqrt(A / max(B, 1e-12)))


def put(g, name, mat, m, x, shapes=()):
    D = {k: m.D[k] / 100 for k in shapes}; i = g.mesh(name, mat, m.V / 100, m.T, m.N, np.clip(m.uv, 0, 1), S, None, x, m.W, D or None); g.j['scenes'][0]['nodes'].append(g.node(name=name, mesh=i)); return len(m.T)


def extra(a, m, R, info):
    """A cloak over the clothes, or a long skirt in place of the trousers, see people_guest.py."""
    if 'legs' in info: o = Avatar(RB, info['legs']); om = o.split()[1]; keep, m.legs = guest.legs(a, m, R, om, regions(o, om, CAST[info['legs']])[0]); p = m.part(keep); p.reg = m.reg[np.unique(m.T[keep])]; p.legs = m.legs; m, R = p, R[keep]
    if 'coat' in info: return guest.cloak(a, m, R), m
    if 'skirt' in info: o = Avatar(RB, info['skirt']); om = o.split()[1]; keep, q = guest.skirt(a, m, R, o, om, regions(o, om, CAST[info['skirt']])[0]); p = m.part(keep); p.reg = m.reg[np.unique(m.T[keep])]; p.legs = getattr(m, 'legs', None); return q, p
    return None, m


def make(name, kind):
    """One file per quality level: h_<name> has skin and hair, b_<name> has the clothes with the hands. The pack step adds the far figure."""
    import bpy  # noqa: F401  gives mathutils
    info = CAST.get(name, {}); a = Avatar(RB, info.get('base', name)); parts = a.split(); m = parts[kind == 'b']; sn = short(name); solid = (m.V, m.T) if kind == 'h' else (a.mesh.V, a.mesh.T);  # a head goes on any body, so the collar of its own body must not darken the neck
    out = {}; tab = {}; shapes = list(m.D)
    if kind == 'h':
        img = pic.read(a.pic['head_color'], 1024, True)[..., :3]; skin = m.part(np.array([a.mats[i] == 'head' for i in m.m])); t = np.asarray(tone(a, skin, img)); tab['tone'] = [round(float(v), 4) for v in np.where(t <= .04045, t / 12.92, ((t + .055) / 1.055) ** 2.4)]; tab['hair'] = hair_of(a, m, img, t); tab['neck'] = neck_of(a, skin, img, t)
    else: R, rows, tab['mean'] = regions(a, m, info); tab['regions'] = rows; tab['chest'] = chest_of(a, m, R, tab['mean']) if a.body == 'b' else None; tab['cm'] = round(cm_per_uv(m, (R > 0) & (R != 3)), 1); e = np.zeros(len(m.V)); e[m.T] = R[:, None]; m.D = {}; m.reg = e; wear, m = extra(a, m, R, info); legs = getattr(m, 'legs', None); tab['legs'] = short(info['legs']) if legs is not None else None
    for ti, tier in enumerate(TIERS):
        g = Glb(TMP); n = 0; mats = sorted(set(m.m))
        for i in mats:
            q = m.part(m.m == i); mn = a.mats[i]; q = q.part(~((np.abs(q.V[q.T][..., 0]).max(1) > 7) & (q.V[q.T][..., 1].mean(1) < SEAT[a.body][1] - 11) & pale(a, q))) if kind == 'h' and mn == 'head' and info.get('bust', True) and info.get('cut', True) else q
            if kind == 'b': u = np.unique(m.T[m.m == i]); q.D = {'reg': np.repeat(m.reg[u][:, None], 3, 1)}
            fine = tier == 'high' and mn not in ('opacity', 'stetoskop') or tier == 'medium' and mn == 'head'; q = q.finer() if fine else q; q = q.finer(q.V[q.T].mean(1)[:, 1] > SEAT[a.body][1] - 48) if fine and kind == 'b' else q; ao = sky(q.V, q.T, q.N, solid, 40 if tier == 'high' else 24)
            if kind == 'h' and mn == 'head': z = head_zones(a, q); ao = ao + (.95 - ao) * smooth(10, 14, SEAT[a.body][1] - q.V[:, 1]) * (np.abs(q.V[:, 0]) < 9); x = np.column_stack([ao, z]); k = bust(a, q) if info.get('bust', True) else None; x = x if k is None else np.vstack([x, np.column_stack([.95 - .2 * smooth(13, 9, SEAT[a.body][1] - k.V[:, 1]), np.zeros((len(k.V), 3))])]); q = q if k is None else joined(q, k); n += put(g, 'skin_0', f'h_{sn}', q, x, shapes)
            elif kind == 'h': x = np.column_stack([ao, np.ones(len(ao))]); mv = [k for k in shapes if np.abs(q.D[k]).max() > .08]; n += put(g, 'hair_0' if mn == 'opacity' else 'cloth_0', f'o_{sn}', q, x, mv if mn == 'opacity' else ())
            else: r = np.round(q.D['reg'][:, 0]); q.D = {}; x = np.column_stack([ao, r / 8]); n += put(g, 'body_0' if mn == 'body' else 'extra_0', f'b_{sn}' if mn == 'body' else f'e_{sn}', q, x)
        if kind == 'b' and legs is not None: q = legs.finer() if tier == 'high' else legs; r = np.round(q.D['reg'][:, 0]) / 8; q = q.part(np.ones(len(q.T), bool)); q.D = {}; n += put(g, 'legs_0', 'b_' + short(info['legs']), q, np.column_stack([sky(q.V, q.T, q.N, solid, 24), r]))
        if kind == 'b' and wear is not None: q = wear.finer() if tier == 'high' else wear; q.D = {}; n += put(g, 'extra_0', f'e_{sn}', q, np.column_stack([sky(q.V, q.T, q.N, solid, 40 if tier == 'high' else 24), np.full(len(q.V), 1 / 8)]))
        g.write(f'{TMP}/{kind}_{sn}_{tier}_raw.glb'); out[tier] = n
    tab['tris'] = out; tab['mats'] = [a.mats[i] for i in sorted(set(m.m))]; json.dump(tab, open(f'{TMP}/{kind}_{sn}.json', 'w')); say(kind, name, out, {k: v for k, v in tab.items() if k != 'regions'}); [print('   ', *r) for r in tab.get('regions', [])[:16]]


def grown(m, img, size=2048):
    """Colour runs over the edges of the pieces, so that no dark line shows at a collar or a seam."""
    from PIL import Image, ImageDraw
    import scipy.ndimage as nd
    im = Image.new('1', (size, size), 0); d = ImageDraw.Draw(im); uv = m.uv * [size, -size] + [0, size]
    for t in m.T: d.polygon([tuple(q) for q in uv[t]], fill=1)
    k = np.asarray(im); e = nd.binary_erosion(k, iterations=2); L, n = nd.label(k); have = np.zeros(n + 1, bool); have[np.unique(L[e])] = True; e |= ~have[L] & k; f = img[0].shape[0] / size
    if f != 1: e = nd.zoom(e, f, order=0)
    i = nd.distance_transform_edt(~e, return_distances=False, return_indices=True); return [q[i[0], i[1]] for q in img]


def where(m, sel, size=2048):
    """Place on the body in centimetres for every pixel of the chosen triangles, nan elsewhere."""
    out = np.full((size, size, 3), np.nan, np.float32); uv = m.uv * [size, -size] + [0, size] - .5
    for t in m.T[sel]:
        a, b, c = uv[t]; lo = np.floor(np.minimum(np.minimum(a, b), c)).astype(int); hi = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 1; lo = np.maximum(lo, 0); hi = np.minimum(hi, size); D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if (hi <= lo).any() or abs(D) < 1e-6: continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1])); v = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / D; w = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / D; k = (v > -.05) & (w > -.05) & (v + w < 1.05); P = m.V[t]; q = (P[0] + v[..., None] * (P[1] - P[0]) + w[..., None] * (P[2] - P[0])); out[lo[1]:hi[1], lo[0]:hi[0]][k] = q[k]
    return out


def trimmed(a, m, R, c, info):
    """Fine border of thread at the hem and the cuffs of a dress. info = colour and the places."""
    P = where(m, (R == 1) | (R == 2)); J = bones(a.body); d = np.full(P.shape[:2], 99., np.float32); u = P[..., 0].copy()
    if 'hem' in info: d = np.minimum(d, np.abs(np.nan_to_num(P[..., 1] - np.nanmin(P[..., 1]), nan=99.)))
    if 'cuff' in info:
        for s in 'LR': ax = J['hand' + s][1] - J['fore' + s][1]; ax = ax / np.linalg.norm(ax); t = (P - J['fore' + s][1]) @ ax; r = np.linalg.norm(P - J['fore' + s][1] - t[..., None] * ax, axis=-1); t = np.where((r < 14) & (np.abs(P[..., 0]) > 18), t, np.nan); e = np.nanmax(t) - t; d = np.minimum(d, np.nan_to_num(e, nan=99.)); u = np.where(np.nan_to_num(e, nan=99.) < 6, P[..., 2] + P[..., 1], u)
    u = np.nan_to_num(u); band = lambda a, b: np.clip((d - a) / .08, 0, 1) * np.clip((b - d) / .08, 0, 1); leaf = np.clip((np.sin(u * 2 * np.pi / 1.1) * .32 + 1.75 - np.abs(d - 1.9) * 2.0 - 1.1) * 4, 0, 1); k = np.clip(band(.5, .75) + band(3.0, 3.25) + leaf * band(1.0, 2.8), 0, 1) * (.80 + .20 * np.sin(u * 2 * np.pi / .16))
    c = c.copy(); c[..., :3] = c[..., :3] * (1 - k[..., None]) + np.array(info['rgb']) / 255 * k[..., None]; c[..., 3] = c[..., 3] * (1 - k) + .5 * k; return c


def white(c):
    """A head cloth without its red threads. The black cord stays."""
    import scipy.ndimage as nd
    r = c[..., 0]; k = smooth(.28, .42, nd.gaussian_filter(r, 3)); g = .30 + .62 * smooth(.35, .95, nd.gaussian_filter(r, 6)) + .22 * (r - nd.gaussian_filter(r, 6)); c = c.copy(); c[..., :3] = c[..., :3] * (1 - k[..., None]) + np.stack([g, g * .99, g * .965], -1) * k[..., None]; return c


def zone_picture(a, m, size=1024):
    """Where hair may be, as a picture: head and beard yes, cap, mouth and eyes no."""
    from PIL import Image, ImageDraw
    im = Image.new('L', (size, size), 0); d = ImageDraw.Draw(im); z = head_zones(a, m); P = m.V - SEAT[a.body]; uv = m.uv * [size, -size] + [0, size]
    for t in m.T[np.argsort(-z[m.T, 2].max(1))]: v = z[t, 0].mean() * (np.linalg.norm(np.abs(P[t].mean(0)) - [3.1, 0, 0]) > 2.0); d.polygon([tuple(q) for q in uv[t]], fill=int(255 * v))
    return np.asarray(im, np.float32) / 255


def faced(m, e, c):
    """Full detail for the face and the ears only. The rest of the picture is as sharp as the next smaller one, which makes the file a third smaller."""
    from PIL import Image
    import scipy.ndimage as nd
    P = where(m, np.ones(len(m.T), bool), 1024) - e; S = c.shape[0]; k = np.nan_to_num((P[..., 2] > -9.5) & (P[..., 1] > -13) & (P[..., 1] < 8.5)).astype(np.float32); k = np.asarray(Image.fromarray(nd.gaussian_filter(nd.binary_dilation(k > .5, iterations=6).astype(np.float32), 5)).resize((S, S), Image.BILINEAR)); o = np.empty_like(c)
    for i in range(c.shape[2]): q = Image.fromarray(c[..., i].astype(np.float32)); s = np.asarray(q.resize((S // 4,) * 2, Image.BOX).resize((S, S), Image.BICUBIC)); o[..., i] = s + (c[..., i] - s) * k
    return np.clip(o, 0, 1)


def pictures(name, kind):
    info = CAST.get(name, {}); a = Avatar(RB, info.get('base', name)); m = a.split()[kind == 'b']; sn = short(name); mats = {a.mats[i] for i in m.m}
    def save(n, c, r, sizes):
        from PIL import Image
        for s in sizes:
            d = f'{TMP}/{s}'; os.makedirs(d, exist_ok=True)
            for suf, q in (('_c', c), ('_n', r)):
                if q is None: continue
                if s != q.shape[0]: q = np.stack([np.asarray(Image.fromarray(q[..., k].astype(np.float32)).resize((s, s), Image.BOX)) for k in range(q.shape[2])], -1)
                if suf == '_n': v = q[..., :3] * 2 - 1; v /= np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-6); q = v * .5 + .5
                pic.write(q, f'{d}/{n}{suf}.png')
    if kind == 'h':
        big = 4096 if 'h' in info.get('near', '') else 2048; skin = m.part(np.array([a.mats[i] == 'head' for i in m.m])); t = tone(a, skin, pic.read(a.pic['head_color'], 1024, True)[..., :3]); z = zone_picture(a, skin); import scipy.ndimage as nd; z = nd.zoom(nd.gaussian_filter(z, 2), 2, order=1); c, n = pic.head(clean(a, name, 'head_color'), t, z, big, info.get('flat', .3)); c, n = grown(skin, (c, n)); c, n = (faced(skin, SEAT[a.body], q) for q in (c, n)) if big == 4096 else (c, n); save(f'h_{sn}', c, n, [s for s in (4096, 2048, 1024, 512) if s <= big])
        if 'opacity' in mats: c, n = pic.locks(a.pic); save(f'o_{sn}', c, n, (2048, 1024, 512))
        for k in mats - {'head', 'opacity'}: c, n, _ = pic.body(clean(a, name, k + '_color'), 2048, k); c = white(c) if info.get('white') else c; c, n = grown(m.part(np.array([a.mats[i] == k for i in m.m])), (c, n)); save(f'o_{sn}', c, n, (2048, 1024, 512))
    else:
        c, n, _ = pic.body(clean(a, name, 'body_color')); c = trimmed(a, m, regions(a, m, info)[0], c, info['trim']) if 'trim' in info else c; c, n = grown(m.part(np.array([a.mats[i] == 'body' for i in m.m])), (c, n)); save(f'b_{sn}', c, n, (2048, 1024, 512))
        if 'coat' in info: R = regions(a, m, info)[0]; c, n = guest.cloak_picture(where(m, (R == 1) | (R == 2)), c, n, bones(a.body), a.body); save(f'e_{sn}', c, n, (2048, 1024, 512))
        if 'skirt' in info:  # the brightness of the top, so that one dye fits both
            o = Avatar(RB, info['skirt']); om = o.split()[1]; oR, _, om_mean = regions(o, om, CAST[info['skirt']]); top = np.float32(regions(a, m, info)[2][1]); q, n, _ = pic.body(o.pic); q, n = grown(om.part(oR == 2), (q, n)); lin = np.where(q[..., :3] <= .04045, q[..., :3] / 12.92, ((q[..., :3] + .055) / 1.055) ** 2.4) @ pic.LUM; w = np.clip(lin / float(np.float32(om_mean[2]) @ pic.LUM), .35, 2.2)[..., None] ** .8 * top; q[..., :3] = np.where(w <= .0031308, w * 12.92, 1.055 * np.maximum(w, 1e-9) ** (1 / 2.4) - .055); save(f'e_{sn}', q, n, (2048, 1024, 512))
        for k in mats - {'body'}: c, n, _ = pic.body(a.pic, 1024, k); save(f'e_{sn}', c, n, (1024, 512))
    say('pictures', kind, name)


def clean(a, name, part):
    """Badges, brands and word marks go away: the place takes the cloth beside it. people_cast.json lists the boxes as x, y, w, h and the shift to the clean cloth, a plain colour, a colour and the brightness of letters, or "fill" and the shift to clean threads, in 2048 texels."""
    from PIL import Image
    d = dict(a.pic); W = CAST.get(name, {}).get('clean', {}).get(part.split('_')[0])
    if not W: return d
    for suf in ('color', 'normal', 'specular'):
        f = d.get(part.split('_')[0] + '_' + suf)
        if not f: continue
        im = Image.open(f); q = np.array(im)
        for x, y, w, h, *z in W:
            import scipy.ndimage as nd
            if len(z) == 3 and z[0] == 'fill':  # a large print: light and folds run in from all sides, only the threads come from the cloth beside it
                b = 24; A = q[y - b:y + h + b, x - b:x + w + b].astype(np.float32); B = q[y + z[2]:y + z[2] + h, x + z[1]:x + z[1] + w].astype(np.float32); F = nd.gaussian_filter(A, (5, 5, 0)); g = F[::8, ::8].copy(); f = np.zeros(g.shape[:2], bool); f[3:-3, 3:-3] = True; g[f] = g[~f].mean(0)
                for _ in range(4000): g = np.where(f[..., None], (np.roll(g, 1, 0) + np.roll(g, -1, 0) + np.roll(g, 1, 1) + np.roll(g, -1, 1)) / 4, g)
                yy, xx = np.mgrid[b:b + h, b:b + w] / 8; L = np.stack([nd.map_coordinates(g[..., c], [yy, xx], order=1, mode='nearest') for c in range(g.shape[2])], -1); k = np.zeros((h, w), np.float32); k[8:-8, 8:-8] = 1; k = nd.gaussian_filter(k, 4)[..., None]; q[y:y + h, x:x + w] = np.clip(A[b:-b, b:-b] * (1 - k) + (L + B - nd.gaussian_filter(B, (3, 3, 0))) * k, 0, 255); continue
            if len(z) == 3:
                if suf == 'color': q[y:y + h, x:x + w, :3] = z
                continue
            if len(z) == 4:  # white letters on a dark ground: only the letters go
                if suf == 'color': A = q[y:y + h, x:x + w, :3]; b = nd.binary_dilation(A.min(2) > z[3], iterations=2); A[b] = z[:3]
                continue
            dx, dy = z
            A = q[y:y + h, x:x + w].astype(np.float32); B = q[y + dy:y + dy + h, x + dx:x + dx + w].astype(np.float32); D = A - B; b = 6  # the new cloth keeps its threads, light and colour run in from the edge of the place
            D = nd.uniform_filter(D, (5, 5, 0), mode='nearest'); D[b:-b, b:-b] = D[[0, -1]].mean((0, 1)); z4 = max(1, min(h, w) // 40); g = D[::z4, ::z4].copy(); f = np.zeros(g.shape[:2], bool); e = max(1, b // z4); f[e:-e, e:-e] = True
            for _ in range(3000): g = np.where(f[..., None], (np.roll(g, 1, 0) + np.roll(g, -1, 0) + np.roll(g, 1, 1) + np.roll(g, -1, 1)) / 4, g)
            yy, xx = np.mgrid[:h, :w] / z4; L = np.stack([nd.map_coordinates(g[..., c], [yy, xx], order=1, mode='nearest') for c in range(g.shape[2])], -1); k = np.zeros((h, w), np.float32); k[4:-4, 4:-4] = 1; k = nd.gaussian_filter(k, 2.5)[..., None]; q[y:y + h, x:x + w] = np.clip(A * (1 - k) + (B + L) * k, 0, 255)
        o = f'{TMP}/clean_{name}_{part.split("_")[0]}_{suf}.png'; Image.fromarray(q).save(o); d[part.split('_')[0] + '_' + suf] = o
    return d


def tiles():
    """Iris and threads of cloth: made in code, see people_tiles.py."""
    import people_tiles; people_tiles.write(TMP, RB)


def run():
    want = [n for n in CAST if not NAMES or n in NAMES]
    if 'tiles' in STEPS: tiles()
    if 'rig' in STEPS: import people_clips; people_clips.write(TMP, RB, CAST, say)
    if 'crowd' in STEPS: import people_crowd; people_crowd.write(TMP, RB, CAST, dict(regions=regions, head_zones=head_zones, bust=bust, joined=joined, short=short), say)
    if 'fine' in STEPS: import people_fine; people_fine.write(TMP, RB, CAST, dict(regions=regions, head_zones=head_zones, bust=bust, joined=joined, short=short), say)
    for n in want:
        for k, st in (('h', 'heads'), ('b', 'bodies')):
            if k not in CAST[n].get('use', 'hb') + CAST[n].get('crowd', ''): continue
            if st in STEPS: make(n, k)
            if 'pictures' in STEPS: pictures(n, k)


if __name__ == '__main__': run()
