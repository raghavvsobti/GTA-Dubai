"""The camel that walks: one small model with colours in its corners, no light map. The legs move in src/render/outings/camel.ts.
   python outings_camel.py public/assets/models/outing_camel.glb
Units in the file: metres, x forward, y up, z right. Colours are linear, their alpha is the shade between legs and body."""
import json, os, struct, subprocess, sys, tempfile
import numpy as np
from people_sculpt import grad, sample
import outings_animals as A
F = np.float32
lin = lambda h: np.array([(lambda c: c / 12.92 if c < .04045 else ((c + .055) / 1.055) ** 2.4)((h >> s & 255) / 255) for s in (16, 8, 0)])

def shade(clay, V, N, far=True):
    """Open sky at a point: how much room the clay leaves along its normal and up."""
    d, o = clay.full(); o = np.array(o); s = np.ones(len(V))
    for h, w in ((3, .35), (8, .45), (18, .5)) if far else ((3, .5),):
        for D in (N, (N + (0, .8, 0)) / np.linalg.norm(N + (0, .8, 0), axis=1)[:, None]): s *= 1 - w * np.clip(1 - sample(d, o, clay.h, V + D * h) / h, 0, 1) * .5
    return s
def normals(V, T):
    n = np.zeros_like(V); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); [np.add.at(n, T[:, i], f) for i in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1)[:, None], 1e-9)
TRIS = dict(body=17000, rug=2600, pad=1800, halter=1200)
def fewer(V, T, n):
    """Fewer triangles with the simplifier of meshoptimizer. It keeps points of the first mesh, so colours stay."""
    if len(T) <= n: return np.arange(len(V)), T
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); js = "import{MeshoptSimplifier as S}from'%s/node_modules/meshoptimizer/meshopt_simplifier.js';import fs from'fs';await S.ready;const d=process.argv[1],r=f=>{const b=fs.readFileSync(d+f);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};const[i]=S.simplify(new Uint32Array(r('/i')),new Float32Array(r('/v')),3,+process.argv[2]*3,1);fs.writeFileSync(d+'/o',Buffer.from(i.buffer,i.byteOffset,i.byteLength))" % os.path.abspath(root)
    with tempfile.TemporaryDirectory() as d: V.astype(F).tofile(d + '/v'); T.astype(np.uint32).tofile(d + '/i'); subprocess.run(['node', '--input-type=module', '-e', js, d, str(n)], check=True); I = np.fromfile(d + '/o', np.uint32).reshape(-1, 3)
    k, J = np.unique(I, return_inverse=True); return k, J.reshape(-1, 3)
def main(path, step=1.9):
    b = A.camel(A.STAND, step); c = b['clay']; c.h = getattr(c, 'h', step); parts = []
    for k in ('body', 'eyes', 'rug', 'pad', 'halter'):
        V, T = b[k]; N = normals(V, T)
        if k == 'body':
            y, z = V[:, 1], V[:, 2]; n = A.fbm(V * .05) * .5 + A.fbm(V * .31 + 5) * .5; w = np.clip((y - 150) / 45, 0, 1) * (z < 60); neck = np.clip((z - 60) / 30, 0, 1) * np.clip((165 - y) / 40, 0, 1); leg = np.clip((95 - y) / 50, 0, 1); foot = np.clip((9 - y) / 6, 0, 1); lips = np.clip((z - 185) / 8, 0, 1) * (y > 180)
            col = lin(0xb98c5c) * (1 + n[:, None] * .55); mix = lambda a, w: col * (1 - w[:, None]) + a * w[:, None]; col = mix(lin(0x7a5230) * (1 + n[:, None] * .7), np.clip(w * .8 + neck * .45 + n * .3, 0, .85)); col = mix(lin(0xc7a577), leg * .55); col = mix(lin(0x5f4a38), foot * .75); col = mix(lin(0x6b5140), lips * .5); s = shade(c, V, N)
        elif k == 'eyes': col = np.tile(lin(0x120b07), (len(V), 1)); s = np.ones(len(V))
        elif k == 'halter': col = np.where((np.arange(len(V)) // 8 % 3 == 0)[:, None], lin(0xd9c7a2), lin(0x7d1720)); s = np.ones(len(V))
        else:
            # woven stripes across the back, a dark hem at the lower edge
            u = np.abs(V[:, 2] + 5) if k == 'rug' else np.abs(V[:, 0]); q = (np.floor(u / 2.6).astype(int)) % 7; P = np.array([lin(h) for h in (0x7b1420, 0x7b1420, 0x141018, 0xd8c39a, 0x7b1420, 0x9a5a1d, 0x141018)] if k == 'rug' else [lin(h) for h in (0x1b2440, 0x1b2440, 0xb98a3a, 0x7b1420, 0x1b2440, 0x1b2440, 0xd8c39a)]); col = P[q] * (1 + .25 * A.fbm(V * .6)[:, None]); s = .55 + .45 * np.clip((V[:, 1] - 118) / 14, 0, 1)
        c4 = np.clip(np.column_stack([col, s]), 0, 1)
        if k in TRIS: i, T = fewer(V, T, TRIS[k]); V, N, c4 = V[i], N[i], c4[i]
        parts.append((k, V, N, c4, T))
    # wooden bow of the saddle and the tassels along the blanket
    X = []; top = 204
    for s in (-1, 1): X.append(('wood', A._tube([(x, top + d, z0) for x, d, z0 in [(-17, -20, -2 + s * 23), (-9, -2, -2 + s * 20), (0, 6, -2 + s * 19), (9, -2, -2 + s * 20), (17, -20, -2 + s * 23)]], 1.7, 10)))
    X.append(('wood', A._tube([(0, top + 5, -21), (0, top + 5, 17)], 1.4, 10)))
    for s in (-1, 1):
        for i in range(13): z = -43 + i * 6.2; X.append((('gold', 'red', 'cream')[i % 3], A._tube([(s * 29.5, 125, z), (s * 31, 120, z), (s * 31.5, 113, z)], 1.15, 6)))
    C = dict(wood=lin(0x4a2c17), gold=lin(0xb9812b), red=lin(0x8c1a24), cream=lin(0xd8c8a4)); parts += [('trim', V, normals(V, T), np.tile(np.r_[C[k], .85], (len(V), 1)), T) for k, (V, T) in X]
    J = dict(front=A.STAND['F'], back=A.STAND['H']); P, Nn, Co, I, n = [], [], [], [], 0
    for k, V, N, c4, T in parts: P.append(V); Nn.append(N); Co.append(c4); I.append(T + n); n += len(V)
    P = np.vstack(P) * .01; Nn = np.vstack(Nn); Co = np.vstack(Co); I = np.vstack(I); Q = np.column_stack([P[:, 2], P[:, 1], P[:, 0]]).astype(F); M = np.column_stack([Nn[:, 2], Nn[:, 1], Nn[:, 0]]); I = I[:, ::-1]
    # left of the camel is x of the clay, here z points right
    Q[:, 2] *= -1; M[:, 2] *= -1; I = I[:, ::-1]; a = Q[I[:, 0]]; f = np.cross(Q[I[:, 1]] - a, Q[I[:, 2]] - a); flip = np.sum(f * M[I[:, 0]]) < 0; I = I[:, ::-1] if flip else I
    lo, hi = Q.min(0), Q.max(0); nb = np.column_stack([np.round(M * 127), np.zeros(len(M))]).astype(np.int8); cb = np.round(np.sqrt(Co) * 255).astype(np.uint8); cb[:, 3] = np.round(Co[:, 3] * 255); it = I.astype(np.uint16 if len(Q) < 65536 else np.uint32)
    blob, views = b'', []
    for d, tgt in ((np.column_stack([np.round((Q - lo) / (hi - lo) * 65535), np.zeros(len(Q))]).astype(np.uint16), 34962), (nb, 34962), (cb, 34962), (it, 34963)): raw = d.tobytes(); v = dict(buffer=0, byteOffset=len(blob), byteLength=len(raw), target=tgt); v.update(dict(byteStride=d.shape[1] * d.itemsize) if tgt == 34962 else {}); views.append(v); blob += raw + b'\0' * (-len(raw) % 4)
    acc = [dict(bufferView=0, componentType=5123, normalized=True, count=len(Q), type='VEC3', min=[0, 0, 0], max=[65535] * 3), dict(bufferView=1, componentType=5120, normalized=True, count=len(Q), type='VEC3'), dict(bufferView=2, componentType=5121, normalized=True, count=len(Q), type='VEC4'), dict(bufferView=3, componentType=5123 if it.itemsize == 2 else 5125, count=it.size, type='SCALAR')]
    js = dict(asset=dict(version='2.0'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], scene=0, scenes=[dict(nodes=[0])], nodes=[dict(mesh=0, name='camel', translation=lo.tolist(), scale=(hi - lo).tolist(), extras=dict(joints={k: [[z * .01, y * .01, x * .01] for x, y, z in v] for k, v in J.items()}, seat=[-.02, (top - 2) * .01, 0], mouth=[float(b['mouth'][2]) * .01, float(b['mouth'][1]) * .01, 0]))], meshes=[dict(primitives=[dict(attributes=dict(POSITION=0, NORMAL=1, COLOR_0=2), indices=3)])], accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))])
    j = json.dumps(js, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(path, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(j) + len(blob), len(j), 0x4E4F534A) + j + struct.pack('<II', len(blob), 0x004E4942) + blob); print(len(Q), 'points', len(I), 'triangles', round((len(blob) + len(j)) / 1024), 'KB', 'flip', flip)
if __name__ == '__main__': main(sys.argv[1])
