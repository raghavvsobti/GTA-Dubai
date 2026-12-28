import { sent } from './send';
import * as THREE from 'three';
import type { Brand, Station } from '../core/fuel';
import { signBoards } from './boardPlan';
import { FIELDS, lightBox } from './lightBox';
import { decked, Side, walled, type Row } from '../core/roadside';
import { gltfLoader } from './models/load';
import type { Scene3 } from './scene';
import { Batch, plain } from './street';
import { barMaterial, thingMaterial, wireMaterial } from './streetMat';

const MODELS = ['rail', 'railEnd', 'railEndL', 'wall', 'fence', 'mast', 'tee', 'bow', 'flex', 'pierShaft', 'pierHead', 'fuelRoof', 'fuelPost', 'fuelPump', 'fuelName', 'fuelSign'] as const, LODS = ['near', 'mid', 'far'] as const;
type Model = typeof MODELS[number];
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YZX'), P = new THREE.Vector3(), S = new THREE.Vector3(), WHITE = new THREE.Vector4(1, 1, 1, .5), SAND = new THREE.Vector4(1.16, .87, .60, .5);
/** Colour of a painted bar: white as it is, the yellow of the edge lines, or the red of a new limit. */ const PLAIN = new THREE.Color(1, 1, 1), YELLOW = new THREE.Color(1, .55, .06), RED = new THREE.Color(.85, .05, .08);
/** Panels that become one piece far away. */
const GROUP = 4;

/** Draws the rails, barriers, fences and masts that src/core/roadside.ts lays out. One draw call for all shapes, one for the wire mesh. */
export class Roadside {
  readonly group = new THREE.Group(); ready = false; private batch!: Batch; private wire!: THREE.InstancedMesh; private bars!: THREE.InstancedMesh; private px = 1e9; private py = 0; private rev = -1; private dirty = true; private wait = 0; /** real names on the tall signs of petrol stations */ private names = new Map<string, THREE.Mesh>();
  constructor(private s: Scene3) { s.scene.add(this.group); s.onRebase.push(() => { this.dirty = true; }); }

  async load(base: string) {
    if (this.ready) return; const g = await gltfLoader().loadAsync(new URL(`${base}assets/roadside/roadside.glb`, document.baseURI).href), geos: THREE.BufferGeometry[] = [];
    for (const n of MODELS) for (const l of LODS) {
      const o = g.scene.getObjectByName(`${n}_${l}`) as THREE.Mesh | undefined; if (!o?.geometry) throw new Error(`no model ${n}_${l}`); const r = new THREE.BufferGeometry(), a = o.geometry.attributes;
      for (const [to, from] of [['position', a.position], ['normal', a.normal], ['color', a.color], ['aORM', a._orm ?? a.aORM], ['aGlow', a._part ?? a.aPart]] as const) r.setAttribute(to, plain(from as THREE.BufferAttribute)); r.setIndex(o.geometry.index); geos.push(r);
    }
    geos.push(lightBox(true), lightBox(false));
    const k = this.s.tier.props / 700; this.batch = new Batch(geos, thingMaterial(), Math.round(980 + 1500 * k)); const n = Math.round(120 + 260 * k);
    this.wire = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(.5, .5, 0), wireMaterial(), n); this.wire.frustumCulled = false; this.wire.count = 0; this.wire.renderOrder = 2;
    this.bars = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), barMaterial(), 420); this.bars.setColorAt(0, PLAIN); /* from the start, so the shader never changes */ this.bars.frustumCulled = false; this.bars.receiveShadow = true; this.bars.count = 0;
    this.group.add(this.batch.mesh, this.wire, this.bars); this.ready = this.dirty = true;
  }

  private mat(x: number, y: number, z: number, h: number, pitch = 0, sx = 1, sy = 1, sz = 1) { return M.compose(this.s.p(x, y, z, P), Q.setFromEuler(E.set(0, h, pitch)), S.set(sx, sy, sz)); }
  update() {
    if (!this.ready) return; const s = this.s, c = s.camera.position, x = c.x + s.ox, y = s.oy - c.z, side = s.world.side; if (this.wait > 0) this.wait--;
    if (this.rev !== side.rev) { this.rev = side.rev; this.dirty = true; } if (this.wait > 0 || !this.dirty && Math.hypot(x - this.px, y - this.py) < 10) return;
    this.dirty = !this.place(x, y); this.px = x; this.py = y; if (this.dirty) this.wait = 6;
  }

  private brand(f: Station, a: NonNullable<Station['sign']>, b: Brand) {
    const key = `fuel ${f.x},${f.y},${a.x},${a.y}`; let m = this.names.get(key); if (!m) { m = this.s.boards.add(key, signBoards(b), a.x - 500, a.y - 500); this.names.set(key, m); this.group.add(m); }
    this.s.p(a.x, a.y, a.z, m.position); m.rotation.y = a.h; m.updateMatrix(); return key;
  }
  /** Returns false while roads are still being laid out: a few milliseconds a turn, the near ones first. */
  private place(x: number, y: number) {
    const s = this.s, w = s.world, k = Math.min(1.3, .45 + s.tier.props / 1000), far = Math.min(s.tier.radius, 1000 * k), B = this.batch, t0 = performance.now(); let done = true, wires = 0, bars = 0; B.begin();
    const put = (m: Model, d: number, near: number, mid: number, q: THREE.Matrix4, sand = false) => B.add(MODELS.indexOf(m) * 3 + (d < near ? 0 : d < mid ? 1 : 2), q, sand ? SAND : WHITE);
    const list: { e: import('../core/types').Edge; d: number }[] = []; for (const t of w.tiles.values()) if (Math.max(Math.abs(t.ox + 500 - x), Math.abs(t.oy + 500 - y)) < far + 700) for (const e of t.edges) if (e.cls < 8 && (e.cls < 2 || e.lev > 0 || decked(e) || walled(e) || w.side.waterside(e))) { const n = e.x.length >> 1, d = Math.max(0, Math.hypot(e.x[n] - x, e.y[n] - y) - e.len * .6); if (d < far) list.push({ e, d }); }
    list.sort((a, b) => a.d - b.d);
    for (const { e } of list) {
      if (!w.side.has(e) && performance.now() - t0 > 5) { done = false; continue; } const v = w.side.of(e);
      for (const m of v.masts) { const d = Math.hypot(m.x - x, m.y - y); if (d > far) continue; if (m.kind === 'bow') { put('bow', d, 70 * k, 240 * k, this.mat(m.x, m.y, m.z, m.h)); continue; } const q = m.up / 20; put('mast', d, 60 * k, 260 * k, this.mat(m.x, m.y, m.z, m.h, 0, .6 + .4 * q, q, .6 + .4 * q)); put('tee', d, 90 * k, 260 * k, this.mat(m.x, m.y, m.z + m.up, m.h, 0, q, q, q)); if (m.panel && d < 420 * k) B.add(MODELS.length * 3 + (d < 110 * k ? 0 : 1), this.mat(m.x, m.y, m.z, m.h), FIELDS[m.panel % FIELDS.length]); }
      for (const c of v.columns) { const d = Math.hypot(c.x - x, c.y - y); if (d > far * .8) continue; const H = c.z - c.g, q = Math.min(1, H * .55 / 2.6); put('pierHead', d, 60 * k, 220 * k, this.mat(c.x, c.y, c.z, c.h, 0, 1, q, c.wide / 5.4), c.sand); put('pierShaft', d, 60 * k, 220 * k, this.mat(c.x, c.y, c.g - .5, c.h, 0, 1, H + .5 - 2.6 * q + .02, c.wide / 5.4), c.sand); }
      for (const b of v.bars) { const d = Math.hypot(b.x - x, b.y - y); if (d < 260 * k && bars < 420) this.bars.setMatrixAt(bars++, this.mat(b.x, b.y, b.z + (b.red === undefined ? .05 : .04), b.h, b.red ?? 0, b.len, 1, b.wide)), this.bars.setColorAt(bars - 1, b.red !== undefined ? RED : b.yellow ? YELLOW : PLAIN); }
      for (let i = 0; i < v.flex.length; i += 3) { const d = Math.hypot(v.flex[i] - x, v.flex[i + 1] - y); if (d < 260 * k) put('flex', d, 30 * k, 110 * k, this.mat(v.flex[i], v.flex[i + 1], v.flex[i + 2] + .03, 0)); }
      for (const r of v.rows) if (r.kind < Side.TUBE) this.row(r, x, y, k, far * .75, put);
      for (const f of v.fence) for (let i = 3; i < f.length; i += 3) { const d = Math.hypot(f[i] - x, f[i + 1] - y); if (d > 190 * k) continue; const dx = f[i] - f[i - 3], dy = f[i + 1] - f[i - 2], l = Math.hypot(dx, dy), h = Math.atan2(dy, dx), p = Math.atan2(f[i + 2] - f[i - 1], l); put('fence', d, 26 * k, 1e9, this.mat(f[i - 3], f[i - 2], f[i - 1], h, p, l / 3)); if (wires < this.wire.instanceMatrix.count) this.wire.setMatrixAt(wires++, this.mat(f[i - 3], f[i - 2], f[i - 1] + .1, h, p, l, 1.8)); }
    }
    const seen = new Set<string>(); for (const f of w.side.fuel.near(x, y, far)) {
      const d = Math.hypot(f.x - x, f.y - y); put('fuelRoof', d, 90 * k, 300 * k, this.mat(f.x, f.y, f.z, f.h, 0, f.long / 24, 1, f.wide / 16));
      if (f.sign) { const q = Math.hypot(f.sign.x - x, f.sign.y - y); put('fuelSign', q, 110 * k, 260 * k, this.mat(f.sign.x, f.sign.y, f.sign.z, f.sign.h)); if (f.brand && q < 260 * k) seen.add(this.brand(f, f.sign, f.brand)); } if (d > 320 * k) continue;
      for (const c of f.columns) put('fuelPost', d, 60 * k, 160 * k, this.mat(c[0], c[1], f.z, f.h)); for (const p of f.pumps) put('fuelPump', d, 55 * k, 150 * k, this.mat(p[0], p[1], f.z, f.h + Math.PI / 2));
      for (let i = 0; i < 4 && !f.brand && d < 220 * k; i++) { const a = f.h + i * Math.PI / 2, r = (i & 1 ? f.long : f.wide) / 2; put('fuelName', d, 110 * k, 220 * k, this.mat(f.x + Math.sin(a) * r, f.y - Math.cos(a) * r, f.z, a)); }
    }
    for (const [q, m] of this.names) if (!seen.has(q)) { this.group.remove(m); s.boards.drop(q); this.names.delete(q); }
    B.end(); this.bars.count = bars; this.bars.visible = bars > 0; sent(this.bars.instanceMatrix, bars); if (this.bars.instanceColor) sent(this.bars.instanceColor, bars); this.wire.count = wires; this.wire.visible = wires > 0; sent(this.wire.instanceMatrix, wires); return done;
  }

  private row(r: Row, x: number, y: number, k: number, far: number, put: (m: Model, d: number, near: number, mid: number, q: THREE.Matrix4, sand?: boolean) => void) {
    const p = r.p, n = p.length / 3, name = r.kind === Side.CONCRETE ? 'wall' : 'rail', flip = r.side < 0;
    // The model faces the traffic on its left, so a row on the left side runs backwards.
    const panel = (i: number, j: number, d: number, one: number, near: number, mid: number) => { const [a, b] = flip ? [j, i] : [i, j], dx = p[b * 3] - p[a * 3], dy = p[b * 3 + 1] - p[a * 3 + 1], l = Math.hypot(dx, dy); put(name, d, near, mid, this.mat(p[a * 3], p[a * 3 + 1], p[a * 3 + 2], Math.atan2(dy, dx), Math.atan2(p[b * 3 + 2] - p[a * 3 + 2], l), l / one), r.sand); };
    for (let i = 0; i < n - 1; i += GROUP) {
      const j = Math.min(n - 1, i + GROUP), m = (i + j) >> 1, d = Math.hypot(p[m * 3] - x, p[m * 3 + 1] - y); if (d > far) continue;
      if (d > 130 * k) { panel(i, j, 1e9, 1, 0, 0); continue; } for (let q = i; q < j; q++) panel(q, q + 1, Math.hypot(p[q * 3] - x, p[q * 3 + 1] - y), 4, 26 * k, 1e8);
    }
    if (r.kind === Side.CONCRETE) return;
    for (const [on, a, b] of [[r.head, 0, 1], [r.tail, n - 1, n - 2]] as const) { if (!on) continue; const d = Math.hypot(p[a * 3] - x, p[a * 3 + 1] - y); if (d > 130 * k) continue; const h = Math.atan2(p[a * 3 + 1] - p[b * 3 + 1], p[a * 3] - p[b * 3]), left = (a === 0) === flip; put(left ? 'railEnd' : 'railEndL', d, 40 * k, 1e9, this.mat(p[a * 3], p[a * 3 + 1], p[a * 3 + 2], h)); }
  }
  /** Numbers for the performance report. */
  get stats() { return this.ready ? { pieces: this.batch.count, wires: this.wire.count } : null; }
}
