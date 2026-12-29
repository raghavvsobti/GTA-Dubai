/** Draws a running caper: its things, its closed ground, its smoke. It reads the plain numbers of the run and moves nothing itself. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { into, out, type Lot } from '../game/capers/lot';
import { standing } from '../game/capers/parts';
import type { Run } from '../game/capers/run';
import type { Prop } from '../game/capers/types';
import { FLOORS, KIT } from './caperKit';
import type { Mover } from './fleet';
import type { Walker } from './models/peds';
import type { Scene3 } from './scene';

const M = new THREE.Matrix4(), N = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YZX'), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), WHITE = new THREE.Color(1, 1, 1);
const at = (x: number, y: number, z: number, h = 0, pitch = 0, roll = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(roll, h, pitch, 'YZX')), new THREE.Vector3(s, s, s));
/** Things that shine by themselves. */
export const GLOW = new Set(['flame', 'beam', 'bulb', 'tracker']);
const CAP = 96, NIL = new THREE.Matrix4().makeScale(0, 0, 0);
/** Cars and people of a caper as the city draws them. */
export interface Extra { cars: Mover[]; folk: Walker[] }

export class CaperView {
  private root = new THREE.Group(); private kinds = new Map<string, { m: THREE.InstancedMesh; n: number }>(); private solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: .04, side: THREE.DoubleSide }); private glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  private ground: THREE.Object3D | null = null; private rev = -1; private lot: Lot | null = null; private puffs: THREE.InstancedMesh | null = null; private smoke: THREE.MeshBasicMaterial | null = null; private floorY = { value: 0 }; private halo: THREE.MeshBasicMaterial | null = null; private t = 0; private boards = new Map<number, { o: THREE.Mesh; k: string }>(); private falls = new Map<number, number>(); private own: { dispose(): void }[] = [];
  readonly extra: Extra = { cars: [], folk: [] };
  constructor(private s: Scene3, private model: (id: string) => number) { s.scene.add(this.root); this.root.name = 'caper'; }
  private put(k: string, m: THREE.Matrix4, c: THREE.Color = WHITE) {
    const q = this.kind(k); if (!q || q.n >= CAP) return; q.m.setMatrixAt(q.n, m); q.m.setColorAt(q.n++, c);
  }
  private kind(k: string) {
    let q = this.kinds.get(k); if (q) return q; const make = KIT[k]; if (!make) return null; const g = make().geo(); if (!g.attributes.position.count) return null; const o = new THREE.InstancedMesh(g, GLOW.has(k) ? this.glow : this.solid, CAP); o.frustumCulled = false; o.castShadow = !GLOW.has(k); o.receiveShadow = true; o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3).fill(1), 3); this.root.add(o); this.kinds.set(k, q = { m: o, n: 0 }); return q;
  }
  /** Kinds of things that were built so far. */ get built() { return [...this.kinds.keys(), ...(this.puffs ? ['fog'] : [])]; }
  private early: THREE.Object3D[] | null = null;
  /** Behind the start card: every shape that this caper will show, and the cars that it lends, are built and go to the graphics card now, each as small as a point. So nothing is built, loaded or linked while you drive. */
  prepare(kinds: readonly string[], cars: THREE.Object3D[]) { this.prepared(); this.let(); for (const k of kinds) if (k === 'fog') this.puff(); else this.kind(k); this.early = cars; for (const c of cars) { c.traverse(o => { o.frustumCulled = false; }); c.scale.setScalar(1e-4); this.root.add(c); } }
  /** The start card goes. The materials stay until the end, so that their shaders stay linked. */
  prepared() { for (const c of this.early ?? []) { c.removeFromParent(); this.kept.push(c); } this.early = null; }
  private kept: THREE.Object3D[] = [];
  private let() { for (const c of this.kept) c.traverse(o => { const m = (o as THREE.Mesh).material; for (const q of Array.isArray(m) ? m : m ? [m] : []) q.dispose(); }); this.kept = []; }
  /** x ahead, y left, z up of a thing, in the picture. */
  private base(p: Prop, z: number) { E.set(p.roll, p.h, p.pitch); S.setScalar(p.s); return M.compose(this.s.p(p.x, p.y, z, V), Q.setFromEuler(E), S); }

  update(r: Run | null, dt: number, night: number) {
    this.t += dt; for (const q of this.kinds.values()) q.n = 0; this.extra.cars.length = this.extra.folk.length = 0; this.root.visible = !!r; if (!r) { this.clear(); return; }
    if (r.lot !== this.lot) { this.floor(r); this.lot = r.lot; } if (this.halo) this.halo.opacity = night * .55; if (this.ground && r.lot) this.s.p(r.lot.x, r.lot.y, r.lot.z, this.ground.position);
    const w = this.s.world, boards = new Set<number>(); let fog = 0;
    for (const p of r.props) {
      if (!p.on) continue; const z = p.z ?? (w.overlay?.(p.x, p.y) ?? w.surface(p.x, p.y, w.terrain(p.x, p.y)).z);
      if (p.kind === 'car') { this.extra.cars.push({ id: p.id + 5000, kind: 'sedan', model: this.model(p.model!), x: p.x, y: p.y, z, h: p.h, pitch: p.pitch, tint: p.tint, rgb: p.hue, u: .4, braking: !!p.braking, ind: 0, siren: false, crashed: p.blink ? 1 : 0, odo: p.n.odo ?? 0, rear: null } as unknown as Mover); continue; }
      if (p.kind === 'man') { this.man(p, z); continue; }
      if (p.kind === 'fog') { this.fog(p, z, r); fog++; continue; }
      if (p.text) { boards.add(p.id); this.board(p, z); }
      let m = this.base(p, z); if (p.fell !== undefined) { const f = Math.min(1, (this.falls.get(p.id) ?? 0) + dt * 2.6); this.falls.set(p.id, f); const slide = f * (p.kind === 'cone' ? 1.3 : .9), a = p.fell; E.set(0, a, 0); M.compose(this.s.p(p.x + Math.cos(a) * slide, p.y + Math.sin(a) * slide, z + .06, V), Q.setFromEuler(E), S.setScalar(p.s)); m = M.multiply(at(0, 0, 0, 0, -f * (p.kind === 'cone' ? 1.5 : .9))).multiply(at(0, 0, 0, p.h - a)); } else this.falls.delete(p.id);
      this.thing(p, m, r, night);
    }
    for (const [id, b] of this.boards) if (!boards.has(id)) { b.o.removeFromParent(); this.drop(b.o); this.boards.delete(id); }
    if (!fog && this.puffs) this.puffs.visible = false;
    if (this.early) { for (const q of this.kinds.values()) if (!q.n) { q.m.setMatrixAt(0, NIL); q.n = 1; } if (this.puffs) this.puffs.visible = true; for (const c of this.early) c.position.copy(this.s.camera.position); }
    for (const q of this.kinds.values()) { q.m.count = q.n; q.m.visible = q.n > 0; if (q.n) { q.m.instanceMatrix.needsUpdate = true; q.m.instanceColor!.needsUpdate = true; } }
  }
  private thing(p: Prop, m: THREE.Matrix4, r: Run, night: number) {
    const c = p.hue ? C.set(p.hue) : WHITE, t = this.t;
    switch (p.kind) {
      case 'cake': { // every floor stands on the one below, moved and tipped with it
        this.put('plate', m); let y = .03; const all = p.n.floors ?? 5, w = p.n.whole ?? 1, n = standing(all, w), hurt = Math.max(0, .85 - w); let k = 1;
        /* what fell lies on the bed, squashed */ for (let i = n; i < all; i++) this.put(`floor${i}`, N.copy(m).multiply(at(-.52 + (all - 1 - i) * .1, .12, (i % 2 ? .4 : -.36), i, .5, i % 2 ? .9 : -.8, 1)));
        for (let i = 0; i < n; i++) { const x = p.n[`x${i}`] ?? 0, l = p.n[`y${i}`] ?? 0; N.copy(m).multiply(at(x * 1.6, y, -l * 1.6, i * .3, -x * 1.5 - hurt * .13 * i, -l * 1.5 + hurt * .1 * i)); this.put(`floor${i}`, N); y += FLOORS[i][1]; k = i; } const x = p.n[`x${k}`] ?? 0, l = p.n[`y${k}`] ?? 0; if (all > 4) this.put('topper', w > .62 ? N.copy(m).multiply(at(x * 1.7, y, -l * 1.7, 0, -x * 1.9, -l * 1.9)) : N.copy(m).multiply(at(-.72, .06, .1, 1, 0, 1.45))); break; }
      case 'falcon': if (p.n.fly) { this.put('falcon', m); /* a red ribbon and a light above her, the tracker: she is found in a second */ for (let i = 0; i < 9; i++) this.put('ribbon', N.copy(m).multiply(at(-.62 - i * .3, Math.sin(t * 8 - i * .75) * .025 * (i + 1), 0, 0, 0, Math.cos(t * 8 - i * .75) * -.1 * Math.min(3, i)))); this.put('tracker', N.copy(m).multiply(at(0, .95 + Math.sin(t * 3) * .07, 0, t * 2))); const f = Math.sin(t * 9) * (p.roll ? .18 : .55) + .12; for (const s of [1, -1]) this.put('wing', N.copy(m).multiply(at(.06, .03, -s * .09, 0, 0, s * f)).multiply(S1[s === 1 ? 0 : 1])); } else this.put('perched', m); break;
      case 'gull': { this.put('gull', m); const f = Math.sin(t * 7) * .5 + .15; for (const s of [1, -1]) this.put('gullwing', N.copy(m).multiply(at(.05, .04, -s * .09, 0, 0, s * f)).multiply(S1[s === 1 ? 0 : 1])); break; }
      case 'rope': { const a = this.s.p(p.x, p.y, p.z ?? 0, new THREE.Vector3()), b = this.s.p(p.n.x ?? p.x, p.n.y ?? p.y, p.n.z ?? 0, new THREE.Vector3()), l = a.distanceTo(b); if (l < .2) break; Q.setFromUnitVectors(X1, b.clone().sub(a).divideScalar(l)); this.put('rod', N.compose(a, Q, S.set(l, 1, 1))); break; }
      case 'camel': { // both legs of a side go together, and the whole animal rocks a little with them
        const u = (p.n.phase ?? 0) * 6.283, g = Math.min(1, (p.v ?? 0) / 3); N.copy(m).multiply(at(0, .03 * g * Math.sin(u * 2), 0, 0, .03 * g * Math.sin(u * 2 + 1), .02 * g * Math.sin(u))); this.put('camel', N); if (p.n.robot) this.put('robot', N.multiply(at(.02, 2.0, 0))); for (const [x, z, o] of [[.52, .17, .25], [.52, -.17, .75], [-.56, .16, 0], [-.56, -.16, .5]]) this.put('leg', N.copy(m).multiply(at(x, 1.28 + .03 * g * Math.sin(u * 2), z, 0, Math.sin(u + o * 6.283) * .55 * g, 0))); break; }
      case 'tent': this.put(p.n.alt ? 'tent2' : 'tent', m); break;
      case 'fire': this.put('fire', m); this.put('flame', N.copy(m).multiply(at(0, 0, 0, t * 2, 0, 0, .9 + .15 * Math.sin(t * 13)))); break;
      case 'pool': this.put('pool', N.copy(m).multiply(at(0, .035, 0, p.id, 0, 0, p.n.r ?? 8))); break;
      default: this.put(p.kind, m, c);
    } void r; void night;
  }
  private man(p: Prop, z: number) { this.extra.folk.push(Object.assign((p as unknown as { walker?: object }).walker ??= {}, { x: p.x, y: p.y, z, h: p.h, v: p.v ?? 0, phase: p.n.phase ?? p.id * 1.7, variant: p.id % 4, clip: p.v ? undefined : p.clip ?? 'stand', figure: p.figure, shop: true, cap: false }) as unknown as Walker); }

  private puff() {
    if (!this.smoke) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 8 + (i * 37 % 26), x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, q = g.createRadialGradient(x, y, 0, x, y, 26); q.addColorStop(0, 'rgba(255,255,255,.17)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); } const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; this.smoke = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: .8, color: 0xe6e8e9 });
      /* no hard line where a sheet of smoke meets the ground or the camera: it fades out before */ this.smoke.onBeforeCompile = s => { s.uniforms.uFloor = this.floorY; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSoft; uniform float uFloor;').replace('#include <project_vertex>', '#include <project_vertex>\nvSoft = vec2((modelMatrix * instanceMatrix * vec4(transformed, 1.)).y - uFloor, -mvPosition.z);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSoft;').replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\ndiffuseColor.a *= smoothstep(.05, 2.2, vSoft.x) * smoothstep(2., 9., vSoft.y);'); }; this.own.push(map, this.smoke); }
    if (!this.puffs) { const q = this.puffs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.smoke, this.s.tier.name === 'low' ? 22 : 40); for (let i = 0; i < q.count; i++) q.setMatrixAt(i, NIL); q.renderOrder = 6; q.frustumCulled = false; this.root.add(q); this.own.push(q, q.geometry); } return this.puffs;
  }
  /** Soft grey balls that drift over a place. */
  private fog(p: Prop, z: number, r: Run) {
    const q = this.puff(), n = q.count; q.visible = true; const eye = this.s.camera.quaternion; this.floorY.value = this.s.p(p.x, p.y, z, V).y;
    for (let i = 0; i < n; i++) { const a = i * 2.399, d = Math.sqrt((i + .5) / n) * (p.n.r ?? 20), u = (this.t * .06 + i * .37) % 1, X = p.x + Math.cos(a) * d + u * 5, Y = p.y + Math.sin(a) * d + u * 2; q.setMatrixAt(i, M.compose(this.s.p(X, Y, z + 1.8 + u * 3.6, V), eye, S.setScalar(7 + u * 6))); } q.instanceMatrix.needsUpdate = true; void r;
  }
  /** A painted board with words, that stands where the thing stands. */
  private board(p: Prop, z: number) {
    const k = `${p.text}|${p.hue}`; let b = this.boards.get(p.id); if (b && b.k !== k) { b.o.removeFromParent(); this.drop(b.o); b = undefined; }
    if (!b) { const c = document.createElement('canvas'), W = p.n.bw ?? 3, H = p.n.bh ?? .9; c.width = 512; c.height = Math.round(512 * H / W); const g = c.getContext('2d')!; g.fillStyle = p.hue ?? '#0d5c63'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#f7f5ee'; g.lineWidth = 8; g.strokeRect(12, 12, c.width - 24, c.height - 24); g.fillStyle = '#f7f5ee'; g.textAlign = 'center'; g.textBaseline = 'middle'; const l = p.text!.split('\n'); l.forEach((s, i) => { let px = c.height * .56 / l.length; g.font = `700 ${px}px "Readex Pro Variable", Arial, sans-serif`; const w = g.measureText(s).width; if (w > 440) { px *= 440 / w; g.font = `700 ${px}px "Readex Pro Variable", Arial, sans-serif`; } g.fillText(s, 256, c.height * (i + .5 + (l.length - 1) * .04) / l.length * .84 + c.height * .08); }); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const o = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map, roughness: .8, side: THREE.DoubleSide })); o.rotation.order = 'YZX'; this.root.add(o); this.boards.set(p.id, b = { o, k }); }
    this.s.p(p.x, p.y, z + (p.n.up ?? 2.6), b.o.position); b.o.rotation.y = p.h + Math.PI / 2; b.o.scale.setScalar(p.s);
  }
  private drop(o: THREE.Object3D) { o.traverse(q => { const m = q as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const k = m.material as THREE.MeshStandardMaterial; k.map?.dispose(); k.dispose(); } }); }

  /** The closed ground: asphalt or sand, its white lines, its ramps, a kerb around it. All in metres of the lot. */
  private floor(r: Run) {
    if (this.ground) { this.ground.removeFromParent(); this.drop(this.ground); this.ground = null; } const L = r.lot; if (!L) return; const g = new THREE.Group(), slab = new THREE.MeshStandardMaterial({ color: L.sand ? 0xc9a878 : 0x55575a, roughness: .96 }), line = new THREE.MeshStandardMaterial({ color: 0xf2f2ec, roughness: .7 }), mark = new THREE.MeshStandardMaterial({ color: 0x1fa37a, transparent: true, opacity: .5, depthWrite: false });
    const flat = (x: number, y: number, l: number, w: number, h: number, m: THREE.Material, z: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(l, .02, w), m); o.position.set(x, z, -y); o.rotation.y = h; o.receiveShadow = true; g.add(o); return o; };
    const base = new THREE.Mesh(new THREE.BoxGeometry(L.l, 1.2, L.w), slab); base.position.y = -.6; base.receiveShadow = true; g.add(base); for (const s of [1, -1]) { flat(0, s * L.w / 2, L.l, .22, 0, line, .02); flat(s * L.l / 2, 0, .22, L.w, 0, line, .02); }
    for (const p of r.props) if (p.kind === 'bay' || p.kind === 'mark') { const [x, y] = into(L, p.x, p.y), h = p.h - L.h, l = p.n.l, w = p.n.w, k = Math.cos(h), s = Math.sin(h); if (p.kind === 'bay') for (const e of [1, -1]) flat(x - s * e * w / 2, y + k * e * w / 2, l, .1, h, line, .015); }
    for (const q of r.ramps) { const n = 14, a: number[] = [], ix: number[] = [], z = (u: number) => q.h * u * u * (1.6 - .6 * u); for (let i = 0; i <= n; i++) { const u = q.dir === 1 ? i / n : 1 - i / n, X = q.x + (i / n - .5) * q.l; for (const e of [1, -1]) a.push(X, z(u) + .012, -(q.y + e * q.w / 2), X, 0, -(q.y + e * q.w / 2)); } for (let i = 0; i < n; i++) { const b = i * 4, c = b + 4; ix.push(b, b + 2, c, c, b + 2, c + 2, b, c, b + 1, b + 1, c, c + 1, b + 2, b + 3, c + 2, c + 2, b + 3, c + 3); } const e = q.dir === 1 ? n * 4 : 0; ix.push(e, e + 1, e + 2, e + 2, e + 1, e + 3); const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); G.setIndex(ix); const F = G.toNonIndexed(); F.computeVertexNormals(); G.dispose(); const o = new THREE.Mesh(F, new THREE.MeshStandardMaterial({ color: 0xc06a2a, roughness: .8, side: THREE.DoubleSide })); o.castShadow = o.receiveShadow = true; g.add(o); for (let i = 0; i < 3; i++) flat(q.x + (i - 1) * q.l * .28, q.y, .5, q.w * .72, 0, line, z(q.dir === 1 ? .5 + (i - 1) * .28 : .5 - (i - 1) * .28) + .03).rotation.set(0, 0, Math.atan2(q.h * (1.4 * (.3 + i * .3)), q.l) * q.dir); }
    // Lamps of a closed ground throw a round of light on it when it is dark.
    this.halo = null; const lamps = r.props.filter(p => p.kind === 'lamp'); if (lamps.length) { const c = document.createElement('canvas'); c.width = c.height = 128; const k = c.getContext('2d')!, q = k.createRadialGradient(64, 64, 4, 64, 64, 64); q.addColorStop(0, 'rgb(255,226,178)'); q.addColorStop(.35, 'rgb(150,124,88)'); q.addColorStop(1, 'rgb(0,0,0)'); k.fillStyle = q; k.fillRect(0, 0, 128, 128); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const m = this.halo = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false }), G = new THREE.CircleGeometry(11, 32); for (const p of lamps) { const [x, y] = into(L, p.x, p.y), o = new THREE.Mesh(G, m); o.rotation.x = -Math.PI / 2; o.position.set(x, .05, -y); o.renderOrder = 2; g.add(o); } }
    this.join(g); void mark; g.rotation.y = L.h; this.root.add(g); this.ground = g; void out;
  }
  /** One mesh for each material: a ground with fifty painted lines is three draw calls. */
  private join(g: THREE.Group) {
    const by = new Map<string, THREE.Mesh[]>(); for (const o of [...g.children] as THREE.Mesh[]) { const k = `${(o.material as THREE.Material).uuid}|${o.castShadow}`, l = by.get(k); if (l) l.push(o); else by.set(k, [o]); }
    for (const l of by.values()) { if (l.length < 2) continue; const G = mergeGeometries(l.map(o => { o.updateMatrix(); const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); if (o.material !== this.halo) q.deleteAttribute('uv'); return q.applyMatrix4(o.matrix); })); if (!G) continue; const a = l[0], m = new THREE.Mesh(G, a.material); m.castShadow = a.castShadow; m.receiveShadow = a.receiveShadow; m.renderOrder = a.renderOrder; for (const o of l) { o.removeFromParent(); o.geometry.dispose(); } g.add(m); }
  }
  private clear() { this.rev = -1; if (this.ground) { this.ground.removeFromParent(); this.drop(this.ground); this.ground = null; } this.lot = null; for (const b of this.boards.values()) { b.o.removeFromParent(); this.drop(b.o); } this.boards.clear(); this.falls.clear(); if (this.puffs) this.puffs.visible = false; }
  dispose() { this.prepared(); this.let(); this.clear(); for (const q of this.kinds.values()) { q.m.geometry.dispose(); q.m.dispose(); } this.kinds.clear(); this.solid.dispose(); this.glow.dispose(); for (const o of this.own) o.dispose(); this.root.removeFromParent(); }
}
/** The right wing is the left one in a mirror. */
const X1 = new THREE.Vector3(1, 0, 0), S1 = [new THREE.Matrix4(), new THREE.Matrix4().makeScale(1, 1, -1)];
