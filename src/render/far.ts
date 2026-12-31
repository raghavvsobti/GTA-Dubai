import * as THREE from 'three';
import { packed } from '../core/paths';
import { gunzip } from '../core/tile';
import type { Scene3 } from './scene';
import { WaterSystem } from './water';

type Coarse = { x0: number; y0: number; w: number; h: number; step: number; cols: number; rows: number; z: number[] };
const KM = 1000, NEAR = .5, INSIDE = 1;

/** Flat 1 km grid of the map data. It stands in until the detailed shape is here, and stays when that file is missing. */
function coarse(f: Coarse) {
  const n = f.cols * f.rows, p = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx: number[] = [];
  for (let j = 0; j < f.rows; j++) for (let i = 0; i < f.cols; i++) { const k = j * f.cols + i, x = f.x0 + i * f.step, y = f.y0 + j * f.step; p.set([x, f.z[k], -y], k * 3); uv.set([(x - f.x0) / f.w, (y - f.y0) / f.h], k * 2); if (i && j) { const a = k - f.cols - 1, b = k - f.cols, c = k, d = k - 1; idx.push(a, b, c, a, c, d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aSink', new THREE.BufferAttribute(new Float32Array(n).fill(45), 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Squares of 1 km, finer where the land is steep. pipeline/14_far.py describes the file. */
function shaped(b: ArrayBuffer, f: Coarse) {
  const [nx, ny] = new Uint16Array(b, 0, 2), N = nx * ny, level = new Uint8Array(b, 4, N), sink = new Uint8Array(b, 4 + N, N); let n = 0; for (const l of level) n += ((1 << l) + 1) ** 2;
  const o = 4 + 2 * N, z = new Int16Array(b.slice(o, o + 2 * n)), e = new Int8Array(b, o + 2 * n, n), m = new Int8Array(b, o + 3 * n, n), p = new Float32Array(n * 3), q = new Float32Array(n * 3), uv = new Float32Array(n * 2), s = new Float32Array(n), idx: number[] = []; let k = 0;
  for (let c = 0; c < N; c++) {
    const l = 1 << level[c], X = c % nx, Y = c / nx | 0, w = l + 1;
    for (let j = 0; j <= l; j++) for (let i = 0; i <= l; i++, k++) {
      const u = X + i / l, v = Y + j / l, dx = -e[k] / 48, dy = -m[k] / 48, r = 1 / Math.hypot(dx, dy, 1); p.set([f.x0 + u * KM, z[k] / 2, -(f.y0 + v * KM)], k * 3); q.set([dx * r, r, -dy * r], k * 3); uv.set([u / nx, v / ny], k * 2); s[k] = sink[c];
      if (i && j) (i + j) % 2 ? idx.push(k - w - 1, k - w, k, k - w - 1, k, k - 1) : idx.push(k - w - 1, k - w, k - 1, k - w, k, k - 1);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aSink', new THREE.BufferAttribute(s, 1)); g.setIndex(idx); return g;
}

/** Metres of one piece of the far land. The card only gets the pieces the camera looks at. */ const PIECE = 20000, /** a square sinks and is lifted by the shader a little */ SLACK = 120;
/** The far land in pieces that share their points, each with its own part of the list of triangles. Same triangles, only in another order. */
export function pieces(g: THREE.BufferGeometry, size = PIECE): THREE.BufferGeometry[] {
  const p = g.getAttribute('position'), idx = g.index!, by = new Map<string, number[]>();
  for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2), k = `${Math.floor((p.getX(a) + p.getX(b) + p.getX(c)) / 3 / size)}_${Math.floor((p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3 / size)}`; let l = by.get(k); if (!l) by.set(k, l = []); l.push(a, b, c); }
  const box = new THREE.Box3(), v = new THREE.Vector3(); return [...by.values()].map(l => { const q = new THREE.BufferGeometry(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.setIndex(l); box.makeEmpty(); for (const i of l) box.expandByPoint(v.fromBufferAttribute(p, i)); q.boundingBox = box.clone().expandByScalar(SLACK); q.boundingSphere = q.boundingBox.getBoundingSphere(new THREE.Sphere()); return q; });
}

/** Land of the whole emirate beyond the loaded tiles, in the colours of the tiles. It sinks under loaded tiles and leaves out the squares inside them, so its rough shape never shows through. */
export function farTerrain(f: Coarse, url: string, s: Scene3) {
  const nx = Math.round(f.w / KM), ny = Math.round(f.h / KM), data = new Uint8Array(nx * ny), have = new THREE.DataTexture(data, nx, ny, THREE.RedFormat); have.minFilter = have.magFilter = THREE.LinearFilter; have.unpackAlignment = 1; have.needsUpdate = true;
  const picture = (u: string, ok: (t: THREE.Texture) => void, no?: () => void) => new THREE.TextureLoader().load(u, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; ok(t); }, undefined, no);
  const m = s.mats.far(new THREE.Texture(), have, new THREE.Vector2(nx, ny)), o = new THREE.Group(), fill = (g: THREE.BufferGeometry) => { const old = o.children as THREE.Mesh[]; for (const q of old) q.geometry.dispose(); o.clear(); for (const q of pieces(g)) { const c = new THREE.Mesh(q, m); c.renderOrder = -1; o.add(c); } }; fill(coarse(f)); o.name = 'far'; o.visible = false; o.position.set(-s.ox, 0, s.oy);
  const own = (n: string) => new URL(`${import.meta.env.BASE_URL}assets/far/${n}`, document.baseURI).href, show = (t: THREE.Texture) => { m.map = t; m.needsUpdate = true; o.visible = true; };
  picture(own('colour.webp'), show, () => picture(url, show));
  void fetch(own(packed('shape.bin.gz'))).then(async r => { if (!r.ok) throw new Error(String(r.status)); fill(shaped(await gunzip(await r.arrayBuffer()), f)); }).catch(e => console.debug('far shape', e));
  const L = new Set(s.world.tiles.keys()); let dirty = true; const water = new WaterSystem(s); s.onTile.push(t => { L.add(t.key); dirty = true; }); s.onDrop.push(k => { L.delete(k); dirty = true; });
  /* of the scene, not of a piece: the camera may look at none */ s.scene.onBeforeRender = (_r, _s, camera) => {
    if (!o.visible) return; if (camera === s.camera) water.step(); if (!dirty) return; dirty = false; data.fill(0);
    for (const k of L) { const [x, y] = k.split('_').map(Number), i = x - f.x0 / KM, j = y - f.y0 / KM; if (i < 0 || j < 0 || i >= nx || j >= ny) continue; let all = true; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) all &&= L.has(`${x + a}_${y + b}`); data[j * nx + i] = 255 * (all ? INSIDE : NEAR); }
    have.needsUpdate = true;
  };
  return o;
}
