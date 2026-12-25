/** Bench used by props-dev.html: ?m=palm or ?m=cayan turns one model. Not part of the game bundle. */
import * as THREE from 'three';
import { glow, loadProps, propMaterial, PROP_IDS, SIGNAL_LAMPS, type PropId } from './loadProps';
import { fallbackProp } from './props';
import { loadLandmark, nightUniform } from './landmarks';

const W = 1400, H = 900, canvas = document.createElement('canvas'); document.body.append(canvas);
const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.9; r.setScissorTest(true); r.shadowMap.enabled = true;
const scene = new THREE.Scene();
function sky(night: boolean) {
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(50, 48, 32), c: number[] = [], p = g.attributes.position;
  const top = new THREE.Color(night ? 0x05070d : 0x3f78bd), hz = new THREE.Color(night ? 0x2a2018 : 0xe6e2d6), gd = new THREE.Color(night ? 0x0a0908 : 0x8d8069);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50, q = y > 0 ? hz.clone().lerp(top, Math.pow(y, 0.45)) : gd.clone().lerp(hz, Math.max(0, 1 + y * 30)); q.multiplyScalar(night ? 1 : 1.3); c.push(q.r, q.g, q.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  return new THREE.PMREMGenerator(r).fromScene(s, 0.0, 0.1, 100).texture;
}
const day = sky(false), dark = sky(true), sun = new THREE.DirectionalLight(0xfff2dd, 3.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); scene.add(sun, sun.target);
const ground = new THREE.Mesh(new THREE.CircleGeometry(4000, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9c8f78, roughness: 0.95 })); ground.receiveShadow = true; scene.add(ground);
const lib = await loadProps(); let cur: THREE.Object3D | null = null;
function prop(id: PropId, lod: 'near' | 'far', fallback: boolean): THREE.Object3D {
  const g = (fallback ? fallbackProp(id) : lib[id])[lod].clone(), m = new THREE.InstancedMesh(g, propMaterial(), id === 'signal' ? 3 : 1); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  for (let i = 0; i < m.count; i++) m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0, 0, i * 3.2));
  if (id === 'signal') g.setAttribute('aState', new THREE.InstancedBufferAttribute(new Float32Array([1, 2, 3]), 1)); return m;
}
export interface Shot { m: string; lod?: 'near' | 'mid' | 'far'; az?: number; el?: number; fov?: number; zoom?: number; t?: number[]; night?: boolean; fallback?: boolean; d?: number }
const cache = new Map<string, Promise<THREE.LOD>>();
async function model(s: Shot): Promise<THREE.Object3D> {
  if ((PROP_IDS as readonly string[]).includes(s.m)) return prop(s.m as PropId, s.lod === 'far' ? 'far' : 'near', !!s.fallback);
  const l = await (cache.get(s.m) ?? cache.set(s.m, loadLandmark(s.m)).get(s.m)!); l.autoUpdate = false; const k = { near: 0, mid: 1, far: 2 }[s.lod ?? 'near']; l.levels.forEach((q, i) => { q.object.visible = i === k; }); return l;
}
const api = {
  THREE, scene, lib, SIGNAL_LAMPS,
  async sheet(shots: Shot[], cols = Math.ceil(Math.sqrt(shots.length))) {
    const w = W / cols, h = H / Math.ceil(shots.length / cols), info: (string | number)[][] = []; r.setScissor(0, 0, W, H); r.setViewport(0, 0, W, H); r.clear();
    for (const [i, s] of shots.entries()) {
      if (cur) scene.remove(cur); cur = await model(s); scene.add(cur); const n = !!s.night; glow.value = nightUniform.value = n ? 1 : 0; scene.environment = n ? dark : day; scene.background = scene.environment; scene.environmentIntensity = 0.7;
      const b = new THREE.Box3(); cur.traverseVisible(o => { const g = (o as THREE.Mesh).geometry; if (g) { g.computeBoundingBox(); b.union(g.boundingBox!); } }); const c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3()), fov = s.fov ?? 28, t = s.t ? new THREE.Vector3(...s.t) : c, asp = w / h;
      const d = s.d ?? Math.max(sz.y, Math.max(sz.x, sz.z) / asp) / 2 / Math.tan(fov * Math.PI / 360) * 1.25 / (s.zoom ?? 1) + Math.min(sz.x, sz.z) / 2, a = (s.az ?? 215) * Math.PI / 180, e = (s.el ?? 8) * Math.PI / 180, cam = new THREE.PerspectiveCamera(fov, asp, Math.max(.05, d / 500), d * 12 + 4000);
      cam.position.set(t.x + Math.cos(a) * Math.cos(e) * d, Math.max(.4, t.y + Math.sin(e) * d), t.z + Math.sin(a) * Math.cos(e) * d); cam.lookAt(t);
      const R = sz.length() * .6; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: .1, far: R * 6 }); sun.shadow.camera.updateProjectionMatrix(); sun.position.set(-.55, .75, -.62).multiplyScalar(R * 3).add(c); sun.target.position.copy(c); sun.intensity = n ? .06 : 3.2; sun.shadow.bias = -.0006; sun.shadow.normalBias = R * .0012;
      const x = (i % cols) * w, y = H - (Math.floor(i / cols) + 1) * h; r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); r.render(scene, cam);
      info.push([s.m, s.lod ?? 'near', r.info.render.triangles, `${sz.x.toFixed(2)} x ${sz.y.toFixed(2)} x ${sz.z.toFixed(2)}`]);
    }
    return info;
  },
};
(window as unknown as { dev: typeof api }).dev = api;
const q = new URLSearchParams(location.search), one = q.get('m');
if (one) { let az = 215; const loop = async () => { az += .4; await api.sheet([{ m: one, az, night: q.has('night'), lod: (q.get('lod') ?? 'near') as 'near' }]); requestAnimationFrame(loop); }; void loop(); }
