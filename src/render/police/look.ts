/** Draws the police: cars go to the fleet and officers to the crowd like all others, so they cost no draw call of their own. Here are the light on the road, the shine of the lamps, the helicopter and the things of a road block. */
import * as THREE from 'three';
import { MODELS } from '../../core/models';
import type { Agent } from '../../core/traffic';
import { blockLayout, type Piece } from '../../game/police/layout';
import type { PoliceUnit, PoliceView, RoadBlock } from '../../game/police/types';
import { env } from '../env';
import type { Mover } from '../fleet';
import type { Beacon } from '../lamps';
import { forgetModelFile, libraryGeometry, loadModelFile } from '../models/load';
import { PER_M, type Walker } from '../models/peds';
import type { Scene3 } from '../scene';
import { sent } from '../send';
import { Glow } from './glow';
import { airMaterial, kitMaterial } from './material';
import { BELLY, END, HUB, LAMP, ROTOR, TIP } from './places';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YZX'), P = new THREE.Vector3(), R = new THREE.Vector3(), W = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
const model = (id: string) => MODELS.findIndex(m => m.id === id), CAR = { saloon: model('police_camry'), suv: model('police_lc'), fast: model('police_fast') };
/** The light bar on the roof: metres ahead of the middle, height, half the distance between its two lamps. */
const BAR: Record<keyof typeof CAR, [x: number, y: number, z: number]> = { saloon: [-.15, 1.56, .3], suv: [-.1, 1.99, .36], fast: [-.36, 1.48, .27] };
/** Metres from the eye: light on the ground, the shine round the lamps. */ const LIT = 95, SHINE = 420;
/** Dark green shirt and trousers without any sign, linear. The figures of the crowd that wear a shirt. */
const UNIFORM = { top: [.022, .062, .038], low: [.013, .030, .021] }, FIGURES = [3, 10];
/** What a car of the police needs of its own between two pictures. */
interface Car { mover: Mover; v: number; z: number; pitch: number; seen: number; slow: number }
interface Man { walker: Walker & { dye: typeof UNIFORM }; seen: number }
interface Thing extends Piece { z: number; /** pushed over: the way it falls and how fast, 0 to 1 */ fell: number; dir: number; v: number }
interface Block { of: RoadBlock; things: Thing[]; seen: number }
const BARS = 48, CONES = 48;

export class PoliceLook {
  /** for the fleet and the crowd */ readonly cars: Mover[] = []; readonly folk: Walker[] = []; readonly glow = new Glow();
  private air: THREE.Mesh | null = null; private kit: [THREE.InstancedMesh, THREE.InstancedMesh] | null = null; private byId = new Map<number, Car>(); private men = new Map<number, Man>(); private blocks: Block[] = []; private n = 0; private t = 0; private pool: Beacon[] = []; private lights: (Beacon & { d: number })[] = []; private beam = { x: 0, y: 0, on: 0, t: 0 }; private bank = { h: 0, v: 0, roll: 0, pitch: 0, on: false };
  /** every buffer and shader is on the card. Until then all of it is drawn far below the ground */ ready = false; private primed = [0, 0, 0, 0];
  /** the officer of the short scene when you are caught, null = nobody */ host: { x: number; y: number; z: number; h: number } | null = null; private hostMan: Walker | null = null;
  constructor(private s: Scene3) { s.scene.add(this.glow.mesh); this.glow.warm(); }
  /** Fetches the helicopter and the things of a road block. Called in a quiet moment, long before the first chase. */
  async load() {
    const f = await loadModelFile('police_kit').catch(e => { console.warn('[models] police_kit.glb is missing', e); return null; }); forgetModelFile('police_kit'); if (!f) return;
    const air = this.air = new THREE.Mesh(libraryGeometry(f, 'heli'), airMaterial()); air.rotation.order = 'YZX'; air.frustumCulled = false; air.name = 'police-heli'; const m = kitMaterial(), many = (n: string, cap: number) => { const o = new THREE.InstancedMesh(libraryGeometry(f, n), m, cap); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.receiveShadow = true; o.count = 1; o.setMatrixAt(0, M.makeTranslation(0, -500, 0)); o.name = 'police-' + n; return o; };
    air.position.y = -500; const bars = many('barrier', BARS), cones = many('cone', CONES); bars.castShadow = true; this.kit = [bars, cones]; const all = [air, bars, cones, this.glow.mesh]; all.forEach((o, i) => { o.onAfterRender = () => { if (this.ready) return; this.primed[i]++; if (this.primed.every(n => n > 24)) this.ready = true; /* all views of a picture have come by */ }; }); this.s.scene.add(air, bars, cones);
  }
  /** The look of the picture has changed (quality, picture effects): all of it goes through the card again in a quiet moment. */
  prime() { if (!this.air || !this.kit) return; this.ready = false; this.primed.fill(0); this.air.visible = true; this.air.position.set(0, -500, 0); for (const o of this.kit) { o.visible = true; o.count = 1; o.setMatrixAt(0, M.makeTranslation(0, -500, 0)); o.instanceMatrix.needsUpdate = true; } this.glow.warm(); }
  /** view: what the brain says. you: the car of the player, which knocks barriers and cones over. */
  update(view: PoliceView, dt: number, night: number, others: readonly Agent[] | null, you: { x: number; y: number; heading: number; speed: number } | null) {
    const n = ++this.n; this.t += dt; this.cars.length = this.folk.length = this.lights.length = 0; const G = this.glow, s = this.s, B = s.lampField.beacons; B.length = 0; const idle = !view.units.length && !view.blocks.length && !this.host;
    if (idle && this.air && this.ready) this.air.visible = false; if (idle && !this.byId.size && !this.men.size && !this.blocks.length && !others?.some(a => a.siren)) { if (this.ready) { G.begin(); G.end(); if (this.kit) this.kit[0].visible = this.kit[1].visible = false; } this.beam.on = 0; this.bank.on = false; return; }
    G.begin(); let heli = false;
    for (const u of view.units) if (u.kind === 'heli') { heli = true; this.fly(u, dt, night, you); } else if (u.kind === 'officer') this.walk(u, dt, n); else this.drive(u, dt, n, night);
    if (this.host) { const w = this.hostMan ??= { x: 0, y: 0, z: 0, h: 0, v: 0, phase: 2.6, variant: 0, figure: FIGURES[0], cap: false, bag: false, clip: 'roof', dye: { ...UNIFORM, skin: .5 } }; Object.assign(w, this.host); this.folk.push(w); }
    for (const [id, c] of this.byId) if (c.seen !== n) this.byId.delete(id); for (const [id, m] of this.men) if (m.seen !== n) this.men.delete(id); if (this.ready && this.air) this.air.visible = heli; if (!heli) { this.beam.on = 0; this.bank.on = false; }
    this.close(view.blocks, dt, n, night, you);
    if (others) for (const a of others) if (a.siren && a.kind !== 'service') { const m = MODELS[a.model], k = a.model === CAR.saloon ? 'saloon' : a.model === CAR.suv ? 'suv' : null, q = k && BAR[k]; if (q) this.bar(a.x, a.y, a.z, a.h, a.pitch, q[0], q[1], q[2], night, 1); else this.bar(a.x, a.y, a.z, a.h, a.pitch, (m?.len ?? 5) * .3, (m?.h ?? 1.9) - .04, .5, night, 1); }
    // the nearest lights go to the ground, the search lamp always first
    this.lights.sort((a, b) => a.d - b.d); for (const l of this.lights) { if (B.length >= 8) break; B.push(l); } G.end();
  }
  private beacon(i: number) { return this.pool[i] ??= { x: 0, y: 0, z: 0, r: 0, g: 0, b: 0, range: 0, size: 0, cone: -1, dx: 0, dy: 0, dz: 0 }; }
  private light(p: THREE.Vector3, d: number, r: number, g: number, b: number, range: number, size: number) { const q = this.beacon(this.lights.length) as Beacon & { d: number }; q.x = p.x; q.y = p.y; q.z = p.z; q.r = r; q.g = g; q.b = b; q.range = range; q.size = size; q.cone = -1; q.dx = q.dy = q.dz = 0; q.d = d; this.lights.push(q); return q; }
  /** The shine and the light of one bar. dim: 1 on a siren, less on a car that only stands there. */
  private bar(x: number, y: number, z: number, h: number, pitch: number, ahead: number, up: number, half: number, night: number, dim: number) {
    const f = env.uBeacon.value, c = Math.cos(h), k = Math.sin(h), p = this.s.p(x + c * ahead, y + k * ahead, z + up + Math.sin(pitch) * ahead, P), d = p.distanceTo(this.s.camera.position); if (d > SHINE) return; const a = (.35 + .65 * night) * dim, size = 1.15 + .9 * night;
    // left of the car is red, right is blue, as on the models
    R.set(p.x - k * half, p.y, p.z - c * half); if (f.x > .01) this.glow.lamp(R, size, 1.7 * f.x * a, .07 * f.x * a, .05 * f.x * a); R.set(p.x + k * half, p.y, p.z + c * half); if (f.y > .01) this.glow.lamp(R, size, .10 * f.y * a, .28 * f.y * a, 2.2 * f.y * a);
    if (d < LIT && night > .05) { const o = 1 - Math.max(0, d - LIT * .7) / (LIT * .3), j = f.x * dim * o * 5.2, b = f.y * dim * o * 6.4, side = (f.x - f.y) * half; p.y += .25; p.x -= k * side; p.z -= c * side; this.light(p, d, j + b * .05, j * .035 + b * .13, j * .025 + b, 30, 3.4); }
  }
  private drive(u: PoliceUnit, dt: number, n: number, night: number) {
    const kind = u.kind as keyof typeof CAR; let c = this.byId.get(u.id);
    if (!c) this.byId.set(u.id, c = { v: u.v, z: u.z, pitch: 0, seen: n, slow: 0, mover: { id: 700000 + u.id, kind: 'police', model: CAR[kind], u: (u.id * .377 + .1) % 1, ind: 0, crashed: 0, odo: 0, rear: null, braking: false } as unknown as Mover });
    const m = c.mover; c.seen = n; if (dt > 0) { const a = (u.v - c.v) / dt; c.slow += ((a < -1.4 || Math.abs(u.v) < .3 ? 1 : 0) - c.slow) * Math.min(1, dt * 12); if (Math.abs(u.v) > .8) { const want = clamp((u.z - c.z) / (u.v * dt), -.22, .22); c.pitch += (want - c.pitch) * Math.min(1, dt * 5); } } c.v = u.v; c.z = u.z;
    m.x = u.x; m.y = u.y; m.z = u.z; m.h = u.h; m.pitch = c.pitch; m.siren = u.siren && u.damage < .95; m.braking = c.slow > .5; m.odo += u.v * dt; if (u.damage > .12) { m.dent = (u.id % 3 === 0 ? 0 : u.id % 3 === 1 ? 7 : 1) + Math.min(.85, u.damage); m.stage = u.damage > .9 ? 2 : u.damage > .55 ? 1 : 0; } else m.dent = m.stage = 0;
    this.cars.push(m); const [x, y, z] = BAR[kind]; if (m.siren) this.bar(u.x, u.y, u.z, u.h, c.pitch, x, y, z, night, 1);
  }
  private walk(u: PoliceUnit, dt: number, n: number) {
    let m = this.men.get(u.id); if (!m) { const i = u.id % FIGURES.length, skin = .35 + (u.id * .37 % 1) * .4; this.men.set(u.id, m = { seen: n, walker: { x: u.x, y: u.y, z: u.z, h: u.h, v: 0, phase: u.id * 1.7, variant: 0, figure: FIGURES[i], cap: false, bag: false, dye: { ...UNIFORM, skin } as typeof UNIFORM } }); }
    const w = m.walker; m.seen = n; w.x = u.x; w.y = u.y; w.z = u.z; w.h = u.h; w.v = Math.abs(u.v); w.phase += w.v * dt * PER_M; w.way = w.v > 2.3 ? 'run' : 'brisk'; w.clip = w.v < .12 ? u.sees ? 'talk' : 'stand' : undefined; const f = u as PoliceUnit & Pick<Walker, 'row' | 'doll' | 'base'>; w.row = f.row; w.doll = f.doll; w.base = f.base; this.folk.push(w);
  }
  private fly(u: PoliceUnit, dt: number, night: number, you: { x: number; y: number } | null) {
    const o = this.air, s = this.s, b = this.bank; if (!o) return; let turn = u.h - b.h; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); if (!b.on) { b.on = true; b.roll = b.pitch = 0; b.v = u.v; turn = 0; } if (dt > 0) { const w = clamp(turn / dt * u.v * .05, -.34, .34), a = clamp(-u.v * .006 - (u.v - b.v) / dt * .03, -.26, .22); b.roll += (w - b.roll) * Math.min(1, dt * 1.6); b.pitch += (a - b.pitch) * Math.min(1, dt * 1.6); } b.h = u.h; b.v = u.v;
    // it never hangs quite still in the air
    const t = this.t, sway = Math.sin(t * .9) * .25; s.p(u.x + Math.sin(t * .53) * .3, u.y + Math.sin(t * .41 + 1) * .3, u.z + sway, o.position); o.rotation.set(-b.roll + Math.sin(t * .7) * .012, u.h, b.pitch); o.updateMatrixWorld(); const at = (v: readonly number[], z = v[2]) => R.set(v[0], v[1], z).applyMatrix4(o.matrixWorld), G = this.glow, f = env.uBeacon.value, a = .4 + .6 * night;
    G.disc(at(HUB), ROTOR, .16); G.lamp(at(BELLY, -BELLY[2]), 2.2, 2.2 * f.x * a, .08 * f.x * a, .06 * f.x * a, .008); G.lamp(at(BELLY), 2.2, .12 * f.y * a, .34 * f.y * a, 2.8 * f.y * a, .008); G.lamp(at(TIP, -TIP[2]), .8, .9 * a, .03, .02); G.lamp(at(TIP), .8, .03, .9 * a, .15); { const w = s.calm ? .4 : t % 1.25 < .09 ? 1 : 0; if (w) G.lamp(at(END), 1.3, 1.6 * w * a, 1.6 * w * a, 1.7 * w * a, .005); }
    // the search light: on you while it sees you, else it goes over the ground under it. It turns like a heavy lamp, late.
    const L = this.beam, sees = u.sees && you, r = 16 + 9 * Math.sin(t * .23), gx = sees ? you.x : u.x + Math.cos(u.h) * 22 + Math.cos(t * .55) * r, gy = sees ? you.y : u.y + Math.sin(u.h) * 22 + Math.sin(t * .71) * r; if (!L.on) { L.x = gx; L.y = gy; } const k = 1 - Math.exp(-dt * (sees ? 3.2 : 1.8)); L.x += (gx - L.x) * k; L.y += (gy - L.y) * k; L.on = Math.min(1, L.on + dt); L.t += dt; const e = L.on * clamp((night - .15) * 2, 0, 1); if (e <= .01) return;
    const from = at(LAMP).clone(), g = s.p(L.x, L.y, s.world.terrain(L.x, L.y), W), d = from.distanceTo(g), q = this.light(from, -1, 5.6 * e, 6.2 * e, 7 * e, Math.max(160, d * 2.2), Math.max(60, d)); q.dx = (g.x - from.x) / d; q.dy = (g.y - from.y) / d; q.dz = (g.z - from.z) / d; q.cone = Math.cos(Math.atan2(Math.max(5.2, d * .085), d));
    from.addScaledVector(W.set(q.dx, q.dy, q.dz), .25); G.beam(from, P.set(from.x + q.dx * d * .97, from.y + q.dy * d * .97, from.z + q.dz * d * .97), .2, Math.max(5, d * .085), .115 * e, .13 * e, .15 * e); G.lamp(from, 2.6, 2 * e, 2.1 * e, 2.3 * e, .01);
  }

  // ---- road blocks -----------------------------------------------------------------------------------------------
  private set(b: RoadBlock): Block {
    const w = this.s.world, z = (x: number, y: number) => w.overlay?.(x, y) ?? w.surface(x, y, w.terrain(x, y)).z, things: Thing[] = [];
    blockLayout(b).forEach((p, i) => things.push({ ...p, h: p.h + Math.sin(i * 5.1) * (p.kind === 'cone' ? .8 : .035), z: z(p.x, p.y), fell: -1, dir: 0, v: 0 }));
    return { of: b, things, seen: 0 };
  }
  private close(list: readonly RoadBlock[], dt: number, n: number, night: number, you: { x: number; y: number; heading: number; speed: number } | null) {
    for (const b of list) { let q = this.blocks.find(o => o.of === b || o.of.x === b.x && o.of.y === b.y); if (!q) this.blocks.push(q = this.set(b)); q.seen = n; } for (let i = this.blocks.length - 1; i >= 0; i--) if (this.blocks[i].seen !== n) this.blocks.splice(i, 1);
    const K = this.kit; let bars = 0, cones = 0;
    for (const q of this.blocks) {
      for (const t of q.things) {
        const cone = t.kind === 'cone'; if (t.fell < 0 && you && you.speed > .5) { const dx = t.x - you.x, dy = t.y - you.y, c = Math.cos(you.heading), k = Math.sin(you.heading), a = dx * c + dy * k, l = dy * c - dx * k; if (Math.abs(a) < 2.6 && Math.abs(l) < (cone ? 1.15 : 1.6)) { t.fell = 0; t.v = Math.min(cone ? 13 : 7, you.speed * (cone ? .8 : .45)); t.dir = you.heading + clamp(l * .5, -.6, .6); } }
        let lift = 0; if (t.fell >= 0 && (t.v > .01 || t.fell < 1)) { t.fell = Math.min(1, t.fell + dt * (cone ? 2.6 : 1.9)); t.x += Math.cos(t.dir) * t.v * dt; t.y += Math.sin(t.dir) * t.v * dt; t.v = Math.max(0, t.v - dt * (cone ? 6.5 : 6)); lift = Math.sin(t.fell * Math.PI) * (cone ? .5 : .16); }
        const o = K?.[cone ? 1 : 0], i = cone ? cones : bars; if (!o || i >= (cone ? CONES : BARS)) continue; const f = Math.max(0, t.fell), tip = f * f * (3 - 2 * f) * (cone ? 1.45 : 1.38); this.s.p(t.x, t.y, t.z + lift + (cone ? .15 : .16) * f, P);
        if (tip) { E.set(0, t.dir, -tip); M.compose(P, Q.setFromEuler(E), ONE); E.set(0, t.h - t.dir + f * t.v * .12, 0); M.multiply(M2.makeRotationFromEuler(E)); } else { E.set(0, t.h, 0); M.compose(P, Q.setFromEuler(E), ONE); } o.setMatrixAt(i, M);
        if (cone) cones++; else { bars++; /* the lamps of a row light up one after the other, once in 1.6 s */ if (f < .5) { const u = (this.t / 1.6 + bars * .13) % 1, l = this.s.calm ? .5 : Math.max(0, 1 - Math.abs(u - .25) * 5); if (l > .02) { P.y += 1.15; const a = l * (.3 + .7 * night); this.glow.lamp(P, .55 + .35 * night, 1.5 * a, .62 * a, .06 * a, .002); } } }
      }
    }
    if (!K || !this.ready) return; for (const [o, c] of [[K[0], bars], [K[1], cones]] as const) { o.count = c; o.visible = c > 0; if (c) sent(o.instanceMatrix, c); }
  }
  /** For the test of the draw calls. */
  get calls() { return [this.air, ...this.kit ?? [], this.glow.mesh].filter(o => o?.visible).length; }
  dispose() { for (const o of [this.air, ...this.kit ?? [], this.glow.mesh]) if (o) { o.removeFromParent(); o.geometry.dispose(); (o.material as THREE.Material).dispose(); } this.s.lampField.beacons.length = 0; }
}
const M2 = new THREE.Matrix4();
