import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Herd } from '../src/render/herd';

/** The same cars and plants, in the same order, as three's own batch draws, for the picture, a shadow and the reflection. */
const N = 900, dice = (a: number) => () => { a = Math.imul(a ^ a >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((a ^ a >>> 13) >>> 0) / 4294967296; };
type Inside = { _multiDrawCount: number; _multiDrawStarts: Int32Array; _multiDrawCounts: Int32Array; _indirectTexture: THREE.DataTexture; _matricesTexture: THREE.DataTexture; _colorsTexture: THREE.DataTexture };
const inside = (o: object) => o as unknown as Inside, drawn = (o: object) => { const q = inside(o), n = q._multiDrawCount; return { n, s: [...q._multiDrawStarts.subarray(0, n)], c: [...q._multiDrawCounts.subarray(0, n)], i: [...(q._indirectTexture.image.data as Uint32Array).subarray(0, n)] }; };
/** Stands for the graphics card: a picture arrives when it is asked for and has changed. */
function card() {
  type Kept = { __webglTexture?: object; v: number; copy: Float32Array | Uint32Array }; const had = new Map<object, Kept>(); let bytes = 0, bound: object | null = null;
  const gl = { TEXTURE_2D: 1, RGBA: 4, RED_INTEGER: 1, texSubImage2D(_t: number, _l: number, x: number, y: number, w: number, h: number, ch: number, _k: number, d: Float32Array, from: number) { const e = [...had.values()].find(q => q.__webglTexture === bound)!, part = d.subarray(from, from + w * h * ch); expect(x).toBe(0); expect(part.length).toBe(w * h * ch); e.copy.set(part, y * w * ch); bytes += part.byteLength; } };
  return { getContext: () => gl, state: { bindTexture(_k: number, t: object) { bound = t; }, pixelStorei() {} }, properties: { get: (t: object) => had.get(t) ?? { v: -1 } }, get bytes() { return bytes; },
    send(t: THREE.DataTexture) { let e = had.get(t); if (e && e.v === t.version) return e.copy; const d = t.image.data as Float32Array; if (!e) had.set(t, e = { __webglTexture: {}, v: 0, copy: d.slice() }); e.copy.set(d); bytes += d.byteLength; e.v = t.version; t.onUpdate?.(t as never); return e.copy; }, lose() { had.clear(); } };
}
describe('a batch that keeps its spheres', () => {
  const geos = [new THREE.BoxGeometry(4, 2, 1.6).translate(0, 1, 0), new THREE.SphereGeometry(1, 8, 6), new THREE.CylinderGeometry(.2, .4, 7, 7).translate(1, 3, 0)], mat = new THREE.MeshBasicMaterial(), R = dice(3);
  const a = new Herd(geos, mat, N), b = new THREE.BatchedMesh(N, 2000, 6000, mat); for (const g of geos) b.addGeometry(g); for (let i = 0; i < N; i++) { b.addInstance(0); b.setVisibleAt(i, false); } b.setColorAt(0, new THREE.Vector4(1, 1, 1, 0)); b.sortObjects = false;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), C = new THREE.Vector4(), at = (i: number) => { M.compose(new THREE.Vector3((R() - .5) * 600, R() * 9, (R() - .5) * 600), Q.setFromEuler(new THREE.Euler(R(), R() * 6, 0)), new THREE.Vector3(1 + R(), 1, .5 + R())); C.set(R(), R(), R(), R()); const s = Math.floor(R() * 3); a.put(i, s, M, C); b.setMatrixAt(i, M); b.setGeometryIdAt(i, s); b.setColorAt(i, C); b.setVisibleAt(i, true); };
  const eye = new THREE.PerspectiveCamera(60, 1.6, .3, 400), sun = new THREE.OrthographicCamera(-105, 105, 105, -105, 1, 900), far = new THREE.PerspectiveCamera(90, 1, 1, 300); const cams: THREE.Camera[] = [eye, sun, far];
  it('draws what three draws while things come, move and go', () => {
    const gpu = card(), r = gpu as unknown as THREE.WebGLRenderer; let seen = 0; for (let i = 0; i < 700; i++) at(i);
    for (let f = 0; f < 60; f++) {
      if (f) for (let k = 0; k < 12; k++) at(Math.floor(R() * 60)); if (f === 20) { a.empty(500, 700); for (let i = 500; i < 700; i++) b.setVisibleAt(i, false); } if (f === 30) for (let i = 480; i < N; i++) at(i); if (f === 40) gpu.lose();
      eye.position.set(R() * 200 - 100, 3, R() * 200 - 100); eye.rotation.y = R() * 6; sun.position.set(80, 400, 60); sun.lookAt(R() * 40, 0, 0); far.position.copy(eye.position); far.rotation.y = f;
      for (const c of cams) { c.updateMatrixWorld(); const g = a.geometry; if (c === sun) { a.onBeforeShadow(r, a, eye, c, g); b.onBeforeShadow(r, b as never, eye as never, c as never, b.geometry, mat, null as never); } else { a.onBeforeRender(r, null as never, c, g); b.onBeforeRender(r, null as never, c, b.geometry, mat, null as never); } const p = drawn(a), q = drawn(b); expect(p).toEqual(q); seen += p.n; const e = gpu.send(inside(a)._matricesTexture); expect([...gpu.send(inside(a)._indirectTexture).subarray(0, p.n)]).toEqual(p.i); if (c !== sun) { expect(gpu.send(inside(a)._colorsTexture).slice(0, N * 4)).toEqual((inside(b)._colorsTexture.image.data as Float32Array).slice(0, N * 4)); } expect(e.slice(0, 480 * 16)).toEqual((inside(b)._matricesTexture.image.data as Float32Array).slice(0, 480 * 16)); }
    }
    expect(seen).toBeGreaterThan(4000);
  });
  it('sends only the rows that somebody wrote', () => {
    const gpu = card(), r = gpu as unknown as THREE.WebGLRenderer, go = () => { a.onBeforeRender(r, null as never, eye, a.geometry); gpu.send(inside(a)._matricesTexture); }; at(0); go(); const all = gpu.bytes; expect(all).toBe(inside(a)._matricesTexture.image.data!.byteLength); go(); expect(gpu.bytes).toBe(all); for (let i = 0; i < 40; i++) at(i); go(); expect(gpu.bytes - all).toBeLessThan(all / 10); /* one thing far down the list does not take the others along */ const b0 = gpu.bytes; at(3); at(N - 1); go(); expect(gpu.bytes - b0).toBeLessThan(all / 10);
  });
});
