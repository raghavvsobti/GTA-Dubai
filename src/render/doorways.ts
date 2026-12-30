/** The doors of cars that somebody opens: one car of the street and the own one. Who opens it asks core/doorParts.ts, which asks here. A door that nobody holds any more is shut. */
import * as THREE from 'three';
import type { DoorCar, DoorParts, Point } from '../core/doorParts';
import { MODELS } from '../core/models';
import { cardOnly } from './cardOnly';
import { Herd, Rows } from './herd';
import type { CarModel } from './models/assemble';
import { cutDoor, doorShape, hasDoor, leavesOf, swing, type Leaf } from './models/doors';

/** How the new faces look, with the names the cars use. The first two are paint. */
const LOOK = { edge: { color: [1, 1, 1, 1], aORM: [.8, .35, 0, 0], aPart: [1] }, jamb: { color: [1, 1, 1, 1], aORM: [.7, .35, 0, 0], aPart: [1] }, inner: { color: [.075, .072, .068, 1], aORM: [.8, .8, 0, 0], aPart: [0] }, seal: { color: [.008, .008, .008, 1], aORM: [.8, .8, 0, 0], aPart: [0] } } as Record<string, Record<string, number[]>>;
const look = (k: string) => LOOK[k];
/** Pictures after which a door that nobody moves is shut. */ const HELD = 4;

/** Points of the door for the hands: ahead, to the left, up. */
export function pointsOf(id: string, side: 1 | -1): Omit<DoorParts, 'set'> | null {
  const s = doorShape(id); if (!s || !hasDoor(id, side)) return null; const l = leavesOf(s, side)[0], [hx, hy, hz] = s.handle, r = s.rows, rear = r.reduce((q, p) => Math.abs(p[0] - (hy + .22)) < Math.abs(q[0] - (hy + .22)) ? p : q), P = (x: number, z: number, y: number): Point => [x, side * z, y];
  return { handle: P(hx, hz, hy), edge: P(rear[1], rear[3], rear[0]), seat: [s.seat[0], s.seat[2], s.seat[1]], hinge: P(l.x, Math.abs(l.z), hy) };
}

/** One car of the street with its door open, instead of its place in the batch. */
export class Ajar {
  readonly group = new THREE.Group(); private body: Herd | null = null; private glass: Herd | null = null; private leaves: Leaf[] = []; private key = ''; id = ''; private side: 1 | -1 = 1; private at: { x: number; y: number } = { x: 0, y: 0 }; private open = 0; private left = 0; private state = new Rows(new THREE.DataTexture(new Float32Array(64 * 4), 64, 1, THREE.RGBAFormat, THREE.FloatType)); private mat: THREE.Material; private drawn = false; private m = new THREE.Matrix4(); private q = new THREE.Matrix4(); private c = new THREE.Vector4();
  /** shape: body and panes of a car as the street has them, the finest level. changed: a parked car has to be placed again. */
  constructor(material: (t: THREE.DataTexture) => THREE.Material, private panes: THREE.Material, private shape: (id: string) => [THREE.BufferGeometry, THREE.BufferGeometry | null] | null, /** 1 = the street has the full body of this car by now */ private level: (id: string) => number, private map: (x: number, y: number) => THREE.Vector3, private changed: () => void) { this.mat = material(this.state.t); this.group.name = 'ajar'; }
  /** The door of this car. It is cut out now, so that nothing waits when it opens. */
  of(car: DoorCar): DoorParts | null {
    const id = MODELS[car.model]?.id, side = car.side ?? 1, at = car.of as { x: number; y: number } | null | undefined; if (!id || !at || typeof at.x !== 'number') return null; const p = pointsOf(id, side); if (!p) return null;
    const key = `${id};${side};${this.level(id)}`; if (key !== this.key) { const s = this.shape(id); if (!s) return null; if (this.live) this.changed(); this.left = 0; this.cut(id, side, s); this.key = key; } this.id = id; this.side = side; if (this.live && Math.hypot(at.x - this.at.x, at.y - this.at.y) > .5) this.changed(); this.at = at;
    return { ...p, set: o => { const was = this.live; this.open = Math.max(0, Math.min(1, o)); this.left = this.open > .002 ? HELD : 0; if (was !== this.live) this.changed(); } };
  }
  /** One cut while the drive loads: the first one takes several times as long as the later ones. */
  warm(id: string) { const s = hasDoor(id, 1) ? this.shape(id) : null; if (s) { this.cut(id, 1, s); this.key = `${id};1;${this.level(id)}`; this.id = id; } }
  /** It is open and drawn here. */ get live() { return this.left > 0; }
  private cut(id: string, side: number, [g, w]: [THREE.BufferGeometry, THREE.BufferGeometry | null]) {
    for (const h of [this.body, this.glass]) if (h) { this.group.remove(h); h.dispose(); } this.body = this.glass = null; const s = doorShape(id)!; this.leaves = leavesOf(s, side);
    const herd = (geo: THREE.BufferGeometry, mat: THREE.Material, shell: boolean) => { const c = cutDoor(geo, null, s, side, shell ? look : undefined), l = c ? [c.rest, ...(c.bits.index!.count ? [c.bits] : [new THREE.BufferGeometry()]), ...c.leaves] : [geo], full = l.map(q => q.index?.count ? q : c!.leaves[0]); const h = new Herd(full, mat, full.length); l.forEach((q, i) => { h.userData[i] = !!q.index?.count; }); cardOnly(h.geometry); this.group.add(h); return h; };
    this.body = herd(g, this.mat, true); this.body.with.push(this.state); this.body.castShadow = true; if (w) { this.glass = herd(w, this.panes, false); this.glass.renderOrder = 4; } this.hide();
  }
  private hide() { for (const h of [this.body, this.glass]) if (h) { h.empty(0, h.cap); h.visible = false; } this.drawn = false; }
  /** Does this car of the batch stand open? m = its place. */
  takes(id: string, m: THREE.Matrix4) { if (!this.live || id !== this.id) return false; const p = this.map(this.at.x, this.at.y), e = m.elements; return Math.hypot(e[12] - p.x, e[14] - p.z) < .6; }
  /** Its place, paint and lamps in this picture. panes false = they are broken. */
  put(m: THREE.Matrix4, c: THREE.Vector4, bits: number, lit: number, odo: number, dent: number, panes: boolean) {
    this.m.copy(m); this.c.copy(c); const d = this.state.t.image.data as Float32Array; for (let i = 0; i < 4; i++) { d[i * 4] = bits; d[i * 4 + 1] = lit; d[i * 4 + 2] = odo; d[i * 4 + 3] = dent; } this.state.mark(0); this.drawn = true; if (this.glass) this.glass.visible = panes; if (this.body) this.body.visible = true; this.pose();
  }
  private pose() { for (const h of [this.body, this.glass]) if (h?.visible) for (let i = 0; i < h.cap; i++) if (h.userData[i]) h.put(i, i, i < 2 ? this.m : this.q.multiplyMatrices(this.m, swing(this.leaves[i - 2], this.open)), h === this.body ? this.c : null); }
  /** Once for each picture, after the cars. parked: that car was not among the moving ones, it stays where it is. */
  tick(moved: boolean) { if (!this.key) return; if (this.left > 0 && --this.left === 0) { this.open = 0; this.changed(); } if (!this.live) { if (this.drawn) this.hide(); } else if (!moved && this.drawn) this.pose(); }
}

/** Both front doors of the own car, on its fine model. */
export class OwnDoors {
  private made = new WeakMap<CarModel, Map<number, Own>>(); private list: Own[] = [];
  of(m: CarModel, id: string, side: 1 | -1): DoorParts | null {
    const p = m.bike ? null : pointsOf(id, side); if (!p) return null; let all = this.made.get(m); if (!all) this.made.set(m, all = new Map()); let o = all.get(side); if (!o) { all.set(side, o = new Own(m, id, side)); this.list = this.list.filter(q => q.m === m); this.list.push(o); } const w = o; return { ...p, set: k => w.set(k) };
  }
  tick() { for (const o of this.list) o.tick(); }
}
class Own {
  private parts: { mesh: THREE.Mesh; whole: THREE.BufferGeometry; rest: THREE.BufferGeometry; add: THREE.Mesh[] }[] = []; private pivots: THREE.Group[]; private leaves: Leaf[]; private left = 0; private mirror: { o: THREE.Object3D; m: THREE.Matrix4 } | null = null; private on = false;
  constructor(readonly m: CarModel, id: string, side: 1 | -1) {
    const s = doorShape(id)!, body = m.body; this.leaves = leavesOf(s, side); this.pivots = this.leaves.map(() => { const g = new THREE.Group(); g.matrixAutoUpdate = false; g.visible = false; body.add(g); return g; });
    const L = m.lights, names = ['paint', 'trim', 'glass', 'cabin'].map(n => body.getObjectByName(n) as THREE.Mesh | undefined), blink = side > 0 ? L.left : L.right;
    for (const mesh of [...names, ...blink]) {
      if (!mesh?.geometry) continue; const to = new THREE.Matrix4(); for (let o: THREE.Object3D | null = mesh; o && o !== body; o = o.parent) { o.updateMatrix(); to.premultiply(o.matrix); }
      const c = cutDoor(mesh.geometry, to, s, side, mesh.name === 'paint' ? look : undefined); if (!c) continue; const twin = (g: THREE.BufferGeometry, into: THREE.Object3D, name: string) => { const q = new THREE.Mesh(g, mesh.material); q.name = name; q.castShadow = mesh.castShadow; q.receiveShadow = mesh.receiveShadow; q.renderOrder = mesh.renderOrder; q.matrixAutoUpdate = false; q.matrix.copy(to); into.add(q); return q; }, add: THREE.Mesh[] = [];
      if (c.bits.index!.count) { const q = twin(c.bits, body, 'doorway'); q.visible = false; add.push(q); } c.leaves.forEach((l, i) => { if (l.index!.count) add.push(twin(l, this.pivots[i], 'door')); }); this.parts.push({ mesh, whole: mesh.geometry, rest: c.rest, add });
    }
    const g = side > 0 ? m.mirrors.left : m.mirrors.right; g.updateMatrix(); this.mirror = { o: g, m: g.matrix.clone() };
  }
  set(k: number) {
    const on = k > .002; this.left = on ? HELD : 0; if (on !== this.on) { this.on = on; for (const p of this.parts) { p.mesh.geometry = on ? p.rest : p.whole; for (const q of p.add) q.visible = on; } for (const g of this.pivots) g.visible = on; const r = this.mirror; if (r) { r.o.matrixAutoUpdate = !on; if (!on) r.o.matrix.copy(r.m); r.o.matrixWorldNeedsUpdate = true; } }
    if (!on) return; this.pivots.forEach((g, i) => { swing(this.leaves[i], k, g.matrix); g.matrixWorldNeedsUpdate = true; }); const r = this.mirror; if (r) { r.o.matrix.multiplyMatrices(this.pivots[0].matrix, r.m); r.o.matrixWorldNeedsUpdate = true; }
    /* a crash may have given the car other materials since */ for (const p of this.parts) for (const q of p.add) q.material = p.mesh.material;
  }
  tick() { if (this.left > 0 && --this.left === 0) this.set(0); }
}
