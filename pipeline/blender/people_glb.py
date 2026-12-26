"""Writes the models of the people."""
import base64
import numpy as np

PIXEL = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNoaGgAAAMEAYFL09IQAAAAAElFTkSuQmCC')  # the pack step puts the real pictures in


class Glb:
    """Small writer for binary glTF: whole numbers for every value, one skeleton per body, clips and face shapes."""
    def __init__(self, tmp): self.tmp = tmp; self.j = dict(asset=dict(version='2.0', generator='pipeline/blender/people_make.py'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[], skins=[], animations=[], materials=[], textures=[], images=[], extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization']); self.b = bytearray(); self.seen = {}
    def view(self, raw, stride=None, target=None):
        while len(self.b) % 4: self.b.append(0)
        v = dict(buffer=0, byteOffset=len(self.b), byteLength=len(raw)); v.update({'byteStride': stride} if stride else {}); v.update({'target': target} if target else {}); self.b += raw; self.j['bufferViews'].append(v); return len(self.j['bufferViews']) - 1
    def acc(self, a, kind, norm=False, target=34962, mm=False):
        a = np.ascontiguousarray(a); k = (a.tobytes(), a.shape, a.dtype.str, kind, norm)
        if k in self.seen: return self.seen[k]
        n = a.shape[1] if a.ndim == 2 else 1; size = a.dtype.itemsize * n; pad = -size % 4 if target == 34962 else 0; raw = a.tobytes() if not pad else np.pad(a, ((0, 0), (0, pad // a.dtype.itemsize))).tobytes(); d = dict(bufferView=self.view(raw, size + pad if target == 34962 else None, target), componentType={'i1': 5120, 'u1': 5121, 'i2': 5122, 'u2': 5123, 'u4': 5125, 'f4': 5126}[a.dtype.str[1:]], count=len(a), type=kind)
        if norm: d['normalized'] = True
        if mm: d['min'] = np.atleast_1d(a.min(0)).tolist(); d['max'] = np.atleast_1d(a.max(0)).tolist()
        self.j['accessors'].append(d); self.seen[k] = len(self.j['accessors']) - 1; return self.seen[k]
    def node(self, **k): self.j['nodes'].append(k); return len(self.j['nodes']) - 1
    def picture(self, name):
        for i, m in enumerate(self.j['images']):
            if m['name'] == name: return i
        self.j['images'].append(dict(name=name, mimeType='image/png', bufferView=self.view(PIXEL))); self.j['textures'].append(dict(source=len(self.j['images']) - 1, name=name)); return len(self.j['textures']) - 1
    def material(self, name):
        for i, m in enumerate(self.j['materials']):
            if m['name'] == name: return i
        d = dict(name=name); ex = lambda s: bool(name) and name != 'none' and not (s == '_n' and name in ('iris', 'beard'))
        if ex('_c'): d['pbrMetallicRoughness'] = dict(baseColorTexture=dict(index=self.picture(name + '_c')))
        if ex('_n'): d['normalTexture'] = dict(index=self.picture(name + '_n'))
        self.j['materials'].append(d); return len(self.j['materials']) - 1
    def mesh(self, name, mat, V, T, N, uv, scale, col=None, x=None, W=None, morph=None, uvk=1.):
        """V in metres. scale = metres for a full number. x = up to four own values per vertex, 0..1."""
        a = dict(POSITION=self.acc(np.round(np.clip(V / scale, -1, 1) * 32767).astype(np.int16), 'VEC3', True, mm=True), NORMAL=self.acc(np.round(N * 127).astype(np.int8), 'VEC3', True), TEXCOORD_0=self.acc(np.round(np.clip(np.column_stack([uv[:, 0], uvk - uv[:, 1]]) / uvk, 0, 1) * 65535).astype(np.uint16), 'VEC2', True)); u8 = lambda q: np.round(np.clip(q, 0, 1) * 255).astype(np.uint8)
        if col is not None: a['COLOR_0'] = self.acc(u8(col), 'VEC4', True)
        if x is not None: a['_X'] = self.acc(u8(np.column_stack([x, np.zeros((len(V), 4 - x.shape[1]))])), 'VEC4', True)
        if W is not None:
            i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w = w / w.sum(1, keepdims=True); q = np.floor(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); i = np.where(q > 0, i, 0); a['JOINTS_0'] = self.acc(i.astype(np.uint8), 'VEC4'); a['WEIGHTS_0'] = self.acc(q.astype(np.uint8), 'VEC4', True)
        p = dict(attributes=a, indices=self.acc(T.astype(np.uint16 if len(V) < 65536 else np.uint32).ravel(), 'SCALAR', target=34963), material=self.material(mat)); m = dict(name=name, primitives=[p])
        if morph: p['targets'] = [dict(POSITION=self.acc(np.round(np.clip(d / scale, -1, 1) * 32767).astype(np.int16), 'VEC3', True, mm=True)) for d in morph.values()]; m['extras'] = dict(targetNames=list(morph)); m['weights'] = [0] * len(morph)
        self.j['meshes'].append(m); return len(self.j['meshes']) - 1
    def write(self, path):
        import json, struct
        j = {k: v for k, v in self.j.items() if v != []}; j['buffers'] = [dict(byteLength=len(self.b))]; t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); self.b += b'\0' * (-len(self.b) % 4); open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(self.b)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(self.b), 0x004E4942) + self.b)
