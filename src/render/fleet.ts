import * as THREE from 'three';
import { MODELS, pickModel, type Model } from '../core/models';
import { Under } from './under';
import type { Agent, Kind } from '../core/traffic';
import { cardOnly } from './cardOnly';
import { forgetModelFile, loadModelFile } from './models/load';
import type { Scene3 } from './scene';
import { fleetGlass, fleetMaterial } from './streetMat';

/** Every vehicle on the road and beside it: one draw call for all bodies, one for the glass of the near ones. Positions come from the simulation and from the street layout, never from here. */
const lin = (l: (number | string)[]) => l.map(c => new THREE.Color(c));
/** Dubai drives white. Order and shares as in PAINT of streetLayout.ts. */
const PAINTS = lin([0xd8d8d5, 0xd2cdc1, 0xb7bbbe, 0x7d8184, 0x393c40, 0x141517, 0x74161a, 0x1c3150, 0xa8946f, 0x25463a]), SHARE = [34, 12, 14, 9, 8, 13, 2.5, 2, 2, 1.5];
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YZX'), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), C = new THREE.Vector4(), RGB = new THREE.Color();
const hash = (n: number) => { let h = Math.imul(n ^ 0x5bd1e995, 0x85ebca6b); h = Math.imul(h ^ h >>> 13, 0xc2b2ae35); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const choose = (w: number[], u: number) => { let s = u * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if ((s -= w[i]) < 0) return i; return w.length - 1; };
/** Numbers of a shape in the batch: near, mid, far, glass. */
type Shape = [near: number, mid: number, far: number, glass: number];
type Painted = Model & { paint?: [string, number][] };
/** Vehicles in motion, and parts that hang on them. Parked cars use the slots after these. */
const MOVING = 220, GLASS = 48, STILL = 24, W = 64;
/** Slots of the dark patches on the ground: cars that move, cars that stand, people (actors.ts fills those). Beyond NEAR metres from the eye there is none. */
export const U_MOVE = 96, U_PARK = 160, U_FEET = 64, U_NEAR = 85;
/** Written by the traffic simulation. */
export type Mover = Agent & { /** any paint */ rgb?: string; model?: number; rear?: { x: number; y: number; h: number } | null };
/** Reach of the full and the middle level in metres from the eye, and how many moving and parked cars get the full one. */
const REACH: Record<string, [near: number, mid: number, moving: number, parked: number]> = { low: [0, 45, 0, 0], medium: [25, 80, 8, 6], high: [40, 120, 16, 10], ultra: [50, 150, 28, 20] };
const NAMES = ['near', 'mid', 'far', 'glass'] as const;
/** The full bodies for the last metres: reach in metres, how many moving and parked cars. They come in their own file, after the game has started. */
const CLOSE: Record<string, [reach: number, moving: number, parked: number]> = { high: [12, 3, 3], ultra: [18, 5, 5] };
/** A batch of its own with a small state picture. Moving cars use the first slots, parked cars the others. */
interface Close { body: THREE.BatchedMesh; glass: THREE.BatchedMesh; at: Map<string, [number, number]>; state: THREE.DataTexture; reach: number; moving: number; parked: number; wasM: number; wasP: number }

/** Draco may hand out integer data and extra channels. A batch needs one plain layout. */
function plain(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, k: number) { const n = a.count, o = new Float32Array(n * k); for (let i = 0; i < n; i++) { o[i * k] = a.getX(i); if (k > 1) o[i * k + 1] = a.getY(i); if (k > 2) o[i * k + 2] = a.getZ(i); } return new THREE.BufferAttribute(o, k); }
/** Directions and surface values from 0 to 1 need one byte each. The fourth byte keeps the rows at a length graphics cards like. */
function bytes(a: { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number }, signed: boolean) { const n = a.count, o = signed ? new Int8Array(n * 4) : new Uint8Array(n * 4), f = signed ? 127 : 255, lo = signed ? -1 : 0, q = (v: number) => Math.round(Math.min(1, Math.max(lo, v)) * f); for (let i = 0; i < n; i++) { o[i * 4] = q(a.getX(i)); o[i * 4 + 1] = q(a.getY(i)); o[i * 4 + 2] = q(a.getZ(i)); } return new THREE.BufferAttribute(o, 4, true); }
function batch(geos: THREE.BufferGeometry[], mat: THREE.Material, cap: number) {
  let v = 0, i = 0; for (const g of geos) { v += g.attributes.position.count; i += g.index!.count; } const b = new THREE.BatchedMesh(cap, v, i, mat); for (const g of geos) b.addGeometry(g); for (let k = 0; k < cap; k++) { b.addInstance(0); b.setVisibleAt(k, false); }
  b.setColorAt(0, C.set(1, 1, 1, 0)); b.sortObjects = false; b.frustumCulled = false; b.receiveShadow = true; cardOnly(b.geometry); return b;
}

export class Fleet {
  readonly group = new THREE.Group(); ready = false; /** Reach of the parked cars, set by quality. */ private k: number; private reach: (typeof REACH)[string];
  private body!: THREE.BatchedMesh; private glass!: THREE.BatchedMesh; private shape = new Map<string, Shape>(); private paints = new Map<number, { c: THREE.Color[]; w: number[] }>(); private state!: THREE.DataTexture; private cap = 0;
  private near: Close | null = null; private wasM = 0; private wasP = 0; private wasG = 0; private wasS = GLASS; private px = 1e9; private py = 0; private pvx = 0; private pvy = 0; private rev = -1; private dirty = true; private order: { a: Mover; d: number }[] = []; /** the dark under every car and person near the eye, one draw call */ readonly under = new Under(U_MOVE + U_PARK + U_FEET); private wasU = 0; private wasUP = 0;
  constructor(private s: Scene3) { this.k = Math.min(1.45, .25 + s.tier.props * .00107); this.reach = REACH[s.tier.name] ?? REACH.medium; s.scene.add(this.group); this.group.add(this.under.mesh); const d = () => { this.dirty = true; }; s.onTile.push(d); s.onDrop.push(d); s.onRebase.push(d); }

  /** Lorries and buses come in their own file. It is asked for when the city stands (rest), so it does not hold that up. A drive waits for `whole`. */
  whole: Promise<unknown> = Promise.resolve(); rest: () => void = () => { this.after = true; }; private after = false;
  load() { if (this.ready) return this.whole; const later = new Promise<void>(f => { if (this.after) f(); else this.rest = f; }); return this.whole = this.fill(later); }
  private async fill(later: Promise<void>) {
    const byName = new Map<string, THREE.Mesh>(), get = async (name: string) => { const f = await loadModelFile(name).catch(e => { console.warn(`[models] ${name}.glb is missing`, e); return null; }); f?.scene.traverse(o => { if ((o as THREE.Mesh).geometry) byName.set(o.name, o as THREE.Mesh); }); };
    await get('traffic_cars'); this.build(byName); await later; await get('traffic_heavy'); const pick = this.build(byName); forgetModelFile('traffic_heavy'); if (pick) void this.loadClose(pick, byName);
  }
  /** The two batches, made again when more shapes are here. The materials stay, so no shader is built twice. */
  private build(byName: Map<string, THREE.Mesh>) {
    const geos: THREE.BufferGeometry[] = [], panes: THREE.BufferGeometry[] = []; this.shape.clear();
    const pick = (name: string) => { const o = byName.get(name); if (!o) return null; const g = o.geometry, r = new THREE.BufferGeometry(), n = g.attributes.position.count; for (const [to, k] of [['position', 3], ['normal', 3], ['color', 3], ['aORM', 3], ['aPart', 1], ['aHub', 2]] as const) { const a = g.attributes[to]; const v = a ? plain(a, k) : new THREE.BufferAttribute(new Float32Array(n * k).fill(to === 'aORM' ? .5 : 0), k); r.setAttribute(to, to === 'aORM' ? bytes(v, false) : v); } r.setIndex(g.index); o.updateWorldMatrix(true, false); r.applyMatrix4(o.matrixWorld); r.setAttribute('normal', bytes(r.attributes.normal, true)); r.computeBoundingSphere(); r.computeBoundingBox(); return r; };
    const add = (id: string) => { const [n, m, f, g] = NAMES.map(l => pick(`${id}_${l}`)); if (!n) return false; const put = (l: THREE.BufferGeometry[], q: THREE.BufferGeometry | null, or: number) => q ? l.push(q) - 1 : or, a = put(geos, n, 0), b = put(geos, m, a), c = put(geos, f, b); this.shape.set(id, [a, b, c, put(panes, g, -1)]); return true; };
    MODELS.forEach((m, i) => { if (add(m.id)) add(`${m.id}_rear`); const p = (m as Painted).paint; if (p?.length) this.paints.set(i, { c: lin(p.map(q => q[0])), w: p.map(q => q[1]) }); });
    if (!geos.length) return; this.cap = MOVING + Math.round(1500 * Math.max(.4, this.s.tier.props / 700));
    const h = Math.ceil(this.cap / W), t = this.state ??= new THREE.DataTexture(new Float32Array(W * h * 4), W, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; for (let i = MOVING; i < this.cap; i++) t.image.data![i * 4] = -1;
    for (const old of [this.body, this.glass]) if (old) { this.group.remove(old); old.dispose(); } this.wasM = this.wasP = this.wasG = 0; this.wasS = GLASS;
    this.body = batch(geos, (this.mats ??= [fleetMaterial(t), fleetGlass()])[0], this.cap); this.body.castShadow = true; this.group.add(this.body); if (panes.length) { this.glass = batch(panes, this.mats[1], GLASS + STILL); this.glass.renderOrder = 4; this.group.add(this.glass); } this.ready = this.dirty = true; return pick;
  }
  private mats: [THREE.Material, THREE.Material] | null = null;
  /** Fetches the full bodies when the road is already up. Until then, and without the file, the lighter ones stay. */
  private async loadClose(pick: (name: string) => THREE.BufferGeometry | null, byName: Map<string, THREE.Mesh>) {
    const c = CLOSE[this.s.tier.name]; if (!c) return; const f = await loadModelFile('traffic_close').catch(() => null); forgetModelFile('traffic_close'); if (!f) return; f.scene.traverse(o => { if ((o as THREE.Mesh).geometry) byName.set(o.name, o as THREE.Mesh); });
    const a: THREE.BufferGeometry[] = [], b: THREE.BufferGeometry[] = [], at = new Map<string, [number, number]>(); for (const id of this.shape.keys()) { const g = pick(`${id}_close`), p = pick(`${id}_pane`); if (g && p) at.set(id, [a.push(g) - 1, b.push(p) - 1]); } if (!a.length) return;
    const [reach, moving, parked] = c, n = moving + parked, t = new THREE.DataTexture(new Float32Array(W * 4), W, 1, THREE.RGBAFormat, THREE.FloatType); for (let i = moving; i < n; i++) t.image.data![i * 4] = -1; t.needsUpdate = true;
    const body = batch(a, fleetMaterial(t), n), glass = batch(b, fleetGlass(), n); body.castShadow = true; glass.renderOrder = 4; this.group.add(body, glass); this.near = { body, glass, at, state: t, reach, moving, parked, wasM: 0, wasP: 0 }; this.dirty = true;
  }
  /** Puts one car into the batch of full bodies. */
  private full(q: Close, i: number, g: [number, number], m: THREE.Matrix4) { q.body.setMatrixAt(i, m); q.body.setGeometryIdAt(i, g[0]); q.body.setColorAt(i, C); q.body.setVisibleAt(i, true); q.glass.setMatrixAt(i, m); q.glass.setGeometryIdAt(i, g[1]); q.glass.setVisibleAt(i, true); }
  private mat(x: number, y: number, z: number, h: number, pitch = 0) { this.s.p(x, y, z, P); return M.compose(P, Q.setFromEuler(E.set(0, h, pitch)), ONE); }
  private paint(model: number, seed: number, general: number): THREE.Color { const p = this.paints.get(model); return p ? p.c[choose(p.w, seed)] : PAINTS[general]; }
  private of(kind: Kind, model: number | undefined, id: number) { return model !== undefined && model >= 0 ? model : pickModel(kind, id); }

  update(agents: Mover[], x: number, y: number, night: number) {
    if (!this.ready) return; const D = this.state.image.data as Float32Array, blink = performance.now() % 700 < 350, B = this.body; let n = 0, g = 0, k = 0, un = 0; const K = this.near, U = this.under;
    // levels follow the eye, not the car of the player
    const e = this.s.camera, ex = e.position.x + this.s.ox, ey = this.s.oy - e.position.z, [N, F, many] = this.reach; e.getWorldDirection(P); const vx = P.x, vy = -P.z; x = ex; y = ey;
    const L = this.order; L.length = 0; for (const a of agents) { const dx = a.x - x, dy = a.y - y; let d = Math.hypot(dx, dy, e.position.y - a.z); if (dx * vx + dy * vy < -3) d *= 1.7; L.push({ a, d }); } L.sort((p, q) => p.d - q.d);
    const put = (s: Shape, d: number, m: THREE.Matrix4, bits: number, odo: number, id = '', dent = 0) => { const f = K && d < K.reach && k < K.moving ? K.at.get(id) : undefined; if (K && f) { const t = K.state.image.data as Float32Array; t[k * 4] = bits; t[k * 4 + 1] = Math.max(.05, night); t[k * 4 + 2] = odo; t[k * 4 + 3] = dent; this.full(K, k++, f, m); return; } if (n >= MOVING) return; const near = d < N && g < many; B.setMatrixAt(n, m); B.setGeometryIdAt(n, s[near ? 0 : d < F ? 1 : 2]); B.setColorAt(n, C); if (n >= this.wasM) B.setVisibleAt(n, true); D[n * 4] = bits; D[n * 4 + 1] = Math.max(.05, night); D[n * 4 + 2] = odo; D[n * 4 + 3] = dent; n++; if (near && s[3] >= 0 && dent < 32 /* a burnt car has no panes left */) { this.glass.setMatrixAt(g, m); this.glass.setGeometryIdAt(g, s[3]); if (g >= this.wasG) this.glass.setVisibleAt(g, true); g++; } };
    for (const { a, d } of L) {
      const i = this.of(a.kind, a.model, a.id), q = MODELS[i], s = q && this.shape.get(q.id); if (!s) continue; const hz = a.crashed > 0, u = a.u ?? hash(a.id), c = this.paint(i, u, a.tint ?? choose(SHARE, u)); if (a.rgb) { const q = RGB.set(a.rgb); C.set(q.r, q.g, q.b, .15 * u); } else C.set(c.r, c.g, c.b, .15 * u);
      const bits = (a.braking ? 1 : 0) + ((a.ind === -1 || hz) && blink ? 2 : 0) + ((a.ind === 1 || hz) && blink ? 4 : 0) + (a.siren ? 8 : 0); { const m = this.mat(a.x, a.y, a.z, a.h, a.pitch); if (d < U_NEAR && un < U_MOVE) U.car(un++, m, q.len, q.wid); put(s, d, m, a.id < 0 || (a.stage ?? 0) >= 3 ? -1 : bits, a.odo % 1000, q.id, (a.dent ?? 0) + 8 * (a.stage ?? 0)); }
      const r = a.rear, t = r && this.shape.get(`${q.id}_rear`); if (r && t) put(t, Math.hypot(r.x - x, r.y - y), this.mat(r.x, r.y, a.z, r.h, a.pitch), bits, a.odo % 1000);
    }
    for (let i = n; i < this.wasM; i++) B.setVisibleAt(i, false); if (this.glass) for (let i = g; i < this.wasG; i++) this.glass.setVisibleAt(i, false); this.wasM = n; this.wasG = g; if (this.glass) this.glass.visible = g > 0 || this.wasS > GLASS; this.state.needsUpdate = true; if (K) { for (let i = k; i < K.wasM; i++) { K.body.setVisibleAt(i, false); K.glass.setVisibleAt(i, false); } K.wasM = k; K.state.needsUpdate = true; }
    const w = this.s.world.parked; if (this.dirty || this.rev !== w.rev || Math.hypot(x - this.px, y - this.py) > 4 || vx * this.pvx + vy * this.pvy < 0.8 * Math.hypot(vx, vy)) { this.dirty = false; this.rev = w.rev; this.px = x; this.py = y; const h = Math.hypot(vx, vy) || 1; this.pvx = vx / h; this.pvy = vy / h; this.park(x, y); }
    U.clear(un, this.wasU); this.wasU = un; U.sent();
  }
  /** Looks at the parked cars again when the camera moved 4 m or turned, a tile came or went, or cars had to make room. */
  private park(x: number, y: number) {
    const B = this.body, R = 250 * this.k, G = this.glass, [N, F, , many] = this.reach, W = this.s.world.parked, l: number[] = [], rank = (dx: number, dy: number) => Math.hypot(dx, dy) * (dx * this.pvx + dy * this.pvy < -3 ? 1.7 : 1); let n = MOVING, g = GLASS, up = 0;
    if (many) W.each('cars', x, y, N, (t, d, o) => { const r = rank(t.ox + d[o] - x, t.oy + d[o + 1] - y); if (r < N) l.push(r); }); l.sort((p, q) => p - q); const K = this.near, best = K ? l.filter(r => r < K.reach).slice(0, K.parked).pop() ?? 0 : 0; let kn = 0; const full = l.length ? l[Math.min(many, l.length) - 1] + 1e-6 : 0;
    W.each('cars', x, y, R, (t, d, o) => { const px = t.ox + d[o], py = t.oy + d[o + 1], r = Math.hypot(px - x, py - y); if (r > R || n >= this.cap) return; const i = d[o + 5], s = this.shape.get(MODELS[i].id); if (!s) return; const u = ((d[o] * 7.13 + d[o + 1] * 3.7) % 1 + 1) % 1, c = this.paint(i, u, d[o + 6]); C.set(c.r, c.g, c.b, u); const m = this.mat(px, py, d[o + 2], d[o + 3], d[o + 4]); if (r < U_NEAR && up < U_PARK) this.under.car(U_MOVE + up++, m, MODELS[i].len, MODELS[i].wid); const fk = K && kn < K.parked && rank(px - x, py - y) <= best ? K.at.get(MODELS[i].id) : undefined; if (K && fk) { this.full(K, K.moving + kn++, fk, m); return; } B.setMatrixAt(n, m); const near = rank(px - x, py - y) <= full && g < GLASS + STILL && s[3] >= 0; if (near) { G.setMatrixAt(g, M); G.setGeometryIdAt(g, s[3]); if (g >= this.wasS) G.setVisibleAt(g, true); g++; } B.setGeometryIdAt(n, s[near ? 0 : r < F ? 1 : 2]); B.setColorAt(n, C); if (n >= this.wasP) B.setVisibleAt(n, true); n++; });
    for (let i = n; i < this.wasP; i++) B.setVisibleAt(i, false); this.wasP = n; if (K) { for (let i = kn; i < K.wasP; i++) { K.body.setVisibleAt(K.moving + i, false); K.glass.setVisibleAt(K.moving + i, false); } K.wasP = kn; } if (G) for (let i = g; i < this.wasS; i++) G.setVisibleAt(i, false); this.wasS = g; this.under.clear(U_MOVE + up, U_MOVE + this.wasUP); this.wasUP = up;
  }
  get stats() { return { moving: this.wasM, glass: this.wasG, parked: Math.max(0, this.wasP - MOVING), full: this.wasS - GLASS, close: (this.near?.wasM ?? 0) + (this.near?.wasP ?? 0) }; }
}
