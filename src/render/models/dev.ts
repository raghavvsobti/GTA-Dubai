/** Contact sheet used by models-dev.html. Not part of the game bundle. */
import * as THREE from 'three';
import { buildCar } from './vehicles';
import { Buf, triCount } from './geo';
import { loadCar, loadPeds, loadTraffic } from './load';
import { pedestrianGeometry, pedestrianMaterial, trafficGeometry, trafficMaterial, type TrafficKind } from './traffic';

const W = 1400, H = 900;
const canvas = document.createElement('canvas'); document.body.append(canvas);
const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.9; r.setScissorTest(true); r.shadowMap.enabled = true;
const scene = new THREE.Scene();
function sky(night: boolean) {
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(50, 48, 32), c: number[] = [], p = g.attributes.position;
  const top = new THREE.Color(night ? 0x05070d : 0x3f78bd), hz = new THREE.Color(night ? 0x2a2018 : 0xe6e2d6), gd = new THREE.Color(night ? 0x0a0908 : 0x6f6758);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50, q = y > 0 ? hz.clone().lerp(top, Math.pow(y, 0.45)) : gd.clone().lerp(hz, Math.max(0, 1 + y * 30)); q.multiplyScalar(night ? 1 : 1.5); c.push(q.r, q.g, q.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 34; i++) { const a = rnd() * 6.283, h = 3 + rnd() * 13, m = new THREE.Mesh(new THREE.BoxGeometry(2 + rnd() * 4, h, 2 + rnd() * 4), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(0.09 + rnd() * 0.5, 0.12, night ? 0.05 : 0.25 + rnd() * 0.4) })); m.position.set(Math.cos(a) * 36, h / 2 - 1, Math.sin(a) * 36); s.add(m); }
  if (!night) { const sun = new THREE.Mesh(new THREE.SphereGeometry(2.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(60, 54, 44) })); sun.position.set(22, 34, 20); s.add(sun); }
  const t = new THREE.PMREMGenerator(r).fromScene(s, 0.0, 0.1, 100).texture; return { t, s };
}
const day = sky(false), night = sky(true);
const sun = new THREE.DirectionalLight(0xfff2dd, 3.2); sun.position.set(6.5, 10, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); scene.add(sun, sun.target);
const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5b5b5a, roughness: 0.95 })); ground.receiveShadow = true; scene.add(ground);
let cur: THREE.Object3D | null = null; let info: object = {}; let car: ReturnType<typeof buildCar> | null = null;
export interface View { az: number; el: number; d: number; t?: number[]; fov?: number; pos?: number[]; look?: number[] }
const stat = (ms: number) => { const by: Record<string, number> = {}; car!.root.traverse(o => { const g = (o as THREE.Mesh).geometry; if (g) by[o.name] = g.index!.count / 3; }); info = { ms: Math.round(ms), ...triCount(car!.root), by }; return car!.root; };
function trafficRow(id: string, get: (k: TrafficKind) => { near: THREE.BufferGeometry; mid: THREE.BufferGeometry; far: THREE.BufferGeometry }): THREE.Object3D {
  const g = new THREE.Group(), [ks, lv, hex] = id.split('@'), by: Record<string, number> = {}, mat = trafficMaterial(); let x = 0;
  for (const k of ks.split(',') as TrafficKind[]) { const m = get(k), q = m[(lv || 'near') as 'near'], im = new THREE.InstancedMesh(q.clone(), mat, 1); im.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, 0, x)); x += k === 'bus' || k === 'truck' ? 4 : 3; im.setColorAt(0, new THREE.Color('#' + (hex || '9fb4c4'))); im.geometry.setAttribute('aLamp', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, 0.3]), 4)); im.geometry.setAttribute('aSpin', new THREE.InstancedBufferAttribute(new Float32Array([0.4]), 1)); im.castShadow = true; im.frustumCulled = false; g.add(im); by[k] = [m.near, m.mid, m.far].map(e => e.index!.count / 3).join('/') as unknown as number; }
  info = { by }; return g;
}
function pedRow(l: THREE.BufferGeometry[]): THREE.Object3D {
  const g = new THREE.Group(), mat = pedestrianMaterial(), by: Record<string, number> = {}; l.forEach((q, i) => { by[i] = q.index!.count / 3; const c = q.clone(), im = new THREE.InstancedMesh(c, mat, 2); for (const j of [0, 1]) im.setMatrixAt(j, new THREE.Matrix4().makeTranslation(j * -1.3, 0, (i - 1.5) * 0.95)); c.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array([0, 1.1]), 1)); im.castShadow = true; im.frustumCulled = false; g.add(im); }); info = { by }; return g;
}
const registry: Record<string, (id: string) => THREE.Object3D | Promise<THREE.Object3D>> = {
  glb: async id => { const [a, c] = id.split('@'), t0 = performance.now(); car = await loadCar(a, c ? '#' + c : '#8e1f26'); return stat(performance.now() - t0); },
  // traffic:sedan@near@hex, or traffic:all; gtraffic reads the GLB
  traffic: id => trafficRow(id, k => trafficGeometry(k)),
  gtraffic: async id => { const l = await loadTraffic(); return trafficRow(id, k => l[k]); },
  ped: () => pedRow([0, 1, 2, 3].map(v => pedestrianGeometry(v as 0))),
  gped: async () => pedRow(await loadPeds()),
  car: id => { const [a, c] = id.split('@'); const t0 = performance.now(); car = buildCar(a, c ? '#' + c : '#8e1f26'); return stat(performance.now() - t0); },
};
// other model families add entries through a *.bench.ts file that exports `bench`
for (const m of Object.values(import.meta.glob<{ bench: typeof registry }>('./*.bench.ts', { eager: true }))) Object.assign(registry, m.bench);
const api = {
  registry, scene, THREE, Buf,
  async load(m: string) { if (cur) scene.remove(cur); car = null; const i = m.indexOf(':'); info = {}; cur = await registry[m.slice(0, i)](m.slice(i + 1)); scene.add(cur); return info; },
  draw(views: View[], o: { night?: boolean; cols?: number; steer?: number; lamps?: number } = {}) {
    const e = o.night ? night : day; scene.environment = e.t; scene.background = e.t; scene.backgroundBlurriness = 0.1; sun.intensity = o.night ? 0.05 : 3.2; scene.environmentIntensity = 1;
    if (car && o.steer !== undefined) { car.wheels[0].rotation.y = car.wheels[1].rotation.y = o.steer; }
    if (car && o.lamps) for (const k of Object.keys(car.lights) as (keyof typeof car.lights)[]) for (const l of car.lights[k]) (l.material as THREE.MeshStandardMaterial).emissiveIntensity = o.lamps;
    const n = views.length, cols = o.cols ?? (n > 1 ? 2 : 1), rows = Math.ceil(n / cols), w = W / cols, h = H / rows;
    r.setScissor(0, 0, W, H); r.setViewport(0, 0, W, H); r.clear();
    views.forEach((v, i) => {
      const x = (i % cols) * w, y = H - (Math.floor(i / cols) + 1) * h; r.setViewport(x, y, w, h); r.setScissor(x, y, w, h);
      const c = new THREE.PerspectiveCamera(v.fov ?? 30, w / h, 0.03, 4000), t = v.t ?? [0, 0.62, 0], a = v.az * Math.PI / 180, el = v.el * Math.PI / 180;
      if (v.pos) { c.position.set(v.pos[0], v.pos[1], v.pos[2]); c.lookAt(v.look![0], v.look![1], v.look![2]); }
      else { c.position.set(t[0] + Math.cos(a) * Math.cos(el) * v.d, t[1] + Math.sin(el) * v.d, t[2] + Math.sin(a) * Math.cos(el) * v.d); c.lookAt(t[0], t[1], t[2]); }
      const sd = Math.max(4, v.d * 0.35); Object.assign(sun.shadow.camera, { left: -sd, right: sd, top: sd, bottom: -sd, near: 0.1, far: 60 + sd * 4 }); sun.shadow.camera.updateProjectionMatrix(); sun.position.set(6.5, 10, 6).multiplyScalar(Math.max(1, sd / 4)); sun.shadow.bias = -0.0006;
      r.render(scene, c);
    });
    return info;
  },
};
(window as unknown as { dev: typeof api }).dev = api;
const q = new URLSearchParams(location.search).get('m');
if (q) { await api.load(q); let a = 35; const big = /landmark/.test(q); const loop = () => { a += 0.4; const b = new THREE.Box3().setFromObject(cur!), s = b.getSize(new THREE.Vector3()).length(); api.draw([{ az: a, el: 12, d: s * (big ? 1.6 : 1.35), t: b.getCenter(new THREE.Vector3()).toArray() }]); requestAnimationFrame(loop); }; loop(); }
