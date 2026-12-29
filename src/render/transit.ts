/** Metro viaduct, monorail beams, tram tracks, footbridges and the trains near the player. Data: public/world/rail.json.gz, timetable: src/core/rail.ts, trains: public/assets/models/trains.glb.
 *  The stations are landmarks (data/sights/metro.json). Trains follow a simulated timetable, never live data. */
import * as THREE from 'three';
import { railPosts } from '../core/standing';
import { CONSIST, Rail, type Pier, type Pose, type Run, type Train } from '../core/rail';
import { landmarkMaterial, sightGroup } from './models/landmarks';
import { loadGlb } from './models/load';
import type { Scene3 } from './scene';
import { plain } from './street';

/** Facade kinds of ./models/sights/metro.ts: 0 plain, 110 gold panels, 114 glass with a lit hall, 115 viaduct concrete. */
const K = { plain: 0, gold: 110, glass: 114, conc: 115, lamp: 11 } as const;
const col = (h: number) => new THREE.Color(h).toArray() as [number, number, number], CONC = col(0xb5b8b6), DARK = col(0x6d675e), STEEL = col(0x8c8f90), WHITE = col(0xdfe0dc), GOLD = col(0xb98f4a), GLASS = col(0x8e9a9c), BED = col(0xa39c8f), SLAB = col(0x8b8a86), LAMP = col(0xfff0d2), RAILC = col(0x9b9da0);
type V3 = [number, number, number]; type Style = [colour: V3, rough: number, metal: number, kind: number];
const S = { conc: [CONC, .86, 0, K.conc], floor: [DARK, .95, 0, K.plain], bed: [BED, .92, 0, K.plain], slab: [SLAB, .9, 0, K.plain], steel: [STEEL, .4, .7, K.plain], hand: [col(0x3b3e40), .5, .4, K.plain], rail: [RAILC, .3, .85, K.plain], white: [WHITE, .42, .25, K.plain], shell: [col(0x9da0a0), .5, .3, K.plain], gold: [GOLD, .34, .72, K.gold], glass: [GLASS, .4, .4, K.glass], lamp: [LAMP, .3, 0, K.lamp] } satisfies Record<string, Style>;

/** Collects quads with the attributes of the landmark material. Scene axes: x east, y up, z south. */
export class Mesher {
  p: number[] = []; n: number[] = []; c: number[] = []; o: number[] = []; k: number[] = []; w: number[] = []; i: number[] = [];
  /** Corners in turn, seen from outside anticlockwise. uv: metres along and across at each corner. */
  quad(a: V3, b: V3, c: V3, d: V3, [q, r, m, k]: Style, u0 = 0, u1 = 0, v0 = 0, v1 = 0) {
    const e = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], f = [d[0] - b[0], d[1] - b[1], d[2] - b[2]], x = e[1] * f[2] - e[2] * f[1], y = e[2] * f[0] - e[0] * f[2], z = e[0] * f[1] - e[1] * f[0], l = Math.hypot(x, y, z); if (l < 1e-7) return; const j = this.p.length / 3;
    for (const s of [a, b, c, d]) { this.p.push(...s); this.n.push(x / l, y / l, z / l); this.c.push(...q); this.o.push(1, r, m); this.k.push(k); } this.w.push(u0, v0, u1, v0, u1, v1, u0, v1); this.i.push(j, j + 1, j + 2, j, j + 2, j + 3);
  }
  box(m: THREE.Matrix4, sx: number, sy: number, sz: number, s: Style) { const P = (x: number, y: number, z: number) => new THREE.Vector3(x * sx / 2, y * sy / 2, z * sz / 2).applyMatrix4(m).toArray() as V3, q = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; for (const [x, y, z] of q) { const u: V3 = x ? [0, 0, -x] : y ? [1, 0, 0] : [z, 0, 0], v: V3 = x ? [0, 1, 0] : y ? [0, 0, -y] : [0, 1, 0], h = (Math.abs(u[0]) * sx + Math.abs(u[2]) * sz) / 2, f = (a: number, b: number): V3 => P(x + a * u[0] + b * v[0], y + a * u[1] + b * v[1], z + a * u[2] + b * v[2]); this.quad(f(-1, -1), f(1, -1), f(1, 1), f(-1, 1), s, -h, h); } }
  build() { const g = new THREE.BufferGeometry(), f = (a: number[], n: number) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('aORM', f(this.o, 3)); g.setAttribute('aKind', f(this.k, 1)); g.setAttribute('aWall', f(this.w, 2)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
/** One point of a track or a walkway: place, height, unit vector to the left, distance along, ground, track distance. */
interface Node { x: number; y: number; z: number; lx: number; ly: number; s: number; g: number; w: number }
export function nodes(c: ArrayLike<number>, step: number, zAt: number, gAt: number, w?: ArrayLike<number>): Node[] {
  const n = c.length / step, o: Node[] = []; let s = 0; for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1) * step, b = Math.min(n - 1, i + 1) * step, k = i * step, dx = c[b] - c[a], dy = c[b + 1] - c[a + 1], l = Math.hypot(dx, dy) || 1; if (i) s += Math.hypot(c[k] - c[k - step], c[k + 1] - c[k - step + 1]); o.push({ x: c[k], y: c[k + 1], z: zAt < 0 ? 0 : c[k + zAt], lx: -dy / l, ly: dx / l, s, g: gAt < 0 ? 0 : c[k + gAt], w: w?.[i] ?? 0 }); } return o;
}
/** Sweeps profiles along nodes. A profile is a list of [offset to the left, height above z]; faces look to the right of the way it runs when seen in the direction of travel. */
function sweep(m: Mesher, N: Node[], ox: number, oy: number, prof: (n: Node) => [number, number][], s: Style, close = false) {
  let last: V3[] | null = null, arc: number[] = [], ls = 0; for (const n of N) {
    const q = prof(n), r = q.map(([o, h]): V3 => [n.x + n.lx * o - ox, n.z + h, -(n.y + n.ly * o - oy)]); if (!arc.length) { let t = 0; arc = q.map((v, i) => t += i ? Math.hypot(v[0] - q[i - 1][0], v[1] - q[i - 1][1]) : 0); }
    if (last) for (let i = 0; i < r.length - (close ? 0 : 1); i++) { const j = (i + 1) % r.length; m.quad(last[i], r[i], r[j], last[j], s, ls, n.s, arc[i], arc[j] || arc[i] + 1); } last = r; ls = n.s;
  }
}
/** Flat band. From right to left it looks up, from left to right it looks down. */
const strip = (o0: number, o1: number, h: number) => (): [number, number][] => [[o0, h], [o1, h]];

/** Half width of the girder. */
const half = (w: number) => w ? w / 2 + 2.15 : 2.75;
export function girder(m: Mesher, N: Node[], ox: number, oy: number, near: boolean) {
  const deep = (n: Node) => n.z - n.g < 3.4, wall = (n: Node) => deep(n) ? Math.max(1, n.g + 1.5 - n.z) : 1, low = (n: Node) => deep(n) ? Math.min(-2.3, n.g - n.z - 1) : -2.3, foot = (n: Node, H: number) => deep(n) ? H - .1 : Math.max(1.2, H - 1.15);
  sweep(m, N, ox, oy, n => { const H = half(n.w), f = foot(n, H), t = wall(n), b = low(n); const q = (e: 1 | -1): [number, number][] => [[H - .3, t], [H - .02, t], [H, t - .02], [H, -.42], [H - .05, -.55], ...(near ? [.12, .3, .5, .7, .86] : [.5]).map((k): [number, number] => [H - .05 - (H - .05 - f) * k ** .62, -.55 + (b + .55) * k ** 1.25]), [f, b + .08], [f - .08, b]].map(([o, h]) => [o * e, h]); return [...q(1), ...q(-1).reverse()]; }, S.conc);
  sweep(m, N, ox, oy, n => { const H = half(n.w) - .3; return [[-H, wall(n)], [-H, -.36], [H, -.36], [H, wall(n)]]; }, near ? S.floor : S.bed); if (!near) return;
  for (const e of [1, -1]) {
    if (e < 0 && !N[0].w) break; const c = (n: Node) => e * n.w / 2; sweep(m, N, ox, oy, n => [[c(n) + 1.2, -.36], [c(n) + 1.2, -.17], [c(n) - 1.2, -.17], [c(n) - 1.2, -.36]].reverse() as [number, number][], S.bed);
    for (const r of [-.75, .75]) sweep(m, N, ox, oy, n => [[c(n) + r + .036, -.17], [c(n) + r + .036, 0], [c(n) + r - .036, 0], [c(n) + r - .036, -.17]].reverse() as [number, number][], S.rail);
    sweep(m, N, ox, oy, n => [[c(n) + e * 1.42 + .09, -.17], [c(n) + e * 1.42 + .09, .16], [c(n) + e * 1.42 - .09, .16], [c(n) + e * 1.42 - .09, -.17]].reverse() as [number, number][], S.white); // cover of the power rail
  }
  // railing on the parapet
  for (const e of [1, -1]) { const at = (n: Node) => e * (half(n.w) - .15); for (const h of [.42, .84]) sweep(m, N, ox, oy, n => { const c = at(n), t = wall(n) + h; return [[c + .035, t - .035], [c + .035, t + .035], [c - .035, t + .035], [c - .035, t - .035]].reverse() as [number, number][]; }, S.hand, true);
    // A post every 2.4 m or so, dark like the tubes, as in picture 1637366425.
    for (let i = 1; i < N.length; i++) { const a = N[i - 1], b = N[i], k = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 2.4)); for (let j = 0; j < k; j++) { const u = j / k, L = (p: number, q: number) => p + (q - p) * u, lx = L(a.lx, b.lx), ly = L(a.ly, b.ly), c = L(at(a), at(b)); m.box(new THREE.Matrix4().makeRotationY(Math.atan2(-lx, ly)).setPosition(L(a.x, b.x) + lx * c - ox, L(a.z + wall(a), b.z + wall(b)) + .42, -(L(a.y, b.y) + ly * c - oy)), .1, .84, .05, S.hand); } } }
}
/** The frame over the track where it goes below the ground, over the last 6 m of the ramp. */
function portal(m: Mesher, n: Node, dir: number, ox: number, oy: number) { const H = half(n.w) + .5, h = Math.atan2(-n.lx, n.ly), M = new THREE.Matrix4().makeRotationY(h), back = dir * 3; M.setPosition(n.x + n.ly * back - ox, n.g + .3, -(n.y - n.lx * back - oy)); m.box(M, 6, 2.8, H * 2, S.conc); }
export function beam(m: Mesher, N: Node[], ox: number, oy: number) { for (const e of N[0].w ? [1, -1] : [0]) sweep(m, N, ox, oy, n => { const c = e * n.w / 2; return [[c + .42, 0], [c - .42, 0], [c - .42, -.4], [c - .3, -.6], [c - .3, -1.1], [c - .42, -1.3], [c - .42, -1.5], [c + .42, -1.5], [c + .42, -1.3], [c + .3, -1.1], [c + .3, -.6], [c + .42, -.4]].reverse() as [number, number][]; }, S.conc, true); }
function street(m: Mesher, N: Node[], ox: number, oy: number) { sweep(m, N, ox, oy, strip(-1.45, 1.45, .055), S.slab); for (const r of [-.75, .75]) { sweep(m, N, ox, oy, strip(r - .09, r + .09, .065), S.floor); sweep(m, N, ox, oy, strip(r - .035, r + .035, .08), S.rail); } }
/** Walkway to a station as on Sheikh Zayed Road (pictures 1834523577, 1487545753): a grey shell with a vaulted roof and frames, dark glass on both sides, thin slats in front of it. */
export function walkway(m: Mesher, N: Node[], ox: number, oy: number, near = true) {
  const W = 2.25, SIDE: [number, number][] = [[1.5, -.6], [W, -.25], [W, 1]], ROOF: [number, number][] = [[W, 2.45], [W, 2.85], [W - .35, 3.35], [W - 1, 3.68], [0, 3.85]], flip = (l: [number, number][]) => l.map(([o, h]): [number, number] => [-o, h]);
  sweep(m, N, ox, oy, () => flip(SIDE), S.shell); sweep(m, N, ox, oy, () => [...SIDE].reverse(), S.shell); sweep(m, N, ox, oy, strip(1.5, -1.5, -.6), S.conc);
  sweep(m, N, ox, oy, () => [...flip(ROOF), ...ROOF.slice(0, -1).reverse()], S.shell); sweep(m, N, ox, oy, strip(W, -W, 2.45), S.shell); sweep(m, N, ox, oy, strip(-W, W, .98), S.floor);
  for (const e of [1, -1]) sweep(m, N, ox, oy, () => e > 0 ? [[W - .12, 2.45], [W - .12, 1]] : [[-W + .12, 1], [-W + .12, 2.45]], S.glass); sweep(m, N, ox, oy, strip(.1, -.1, 2.44), S.lamp);
  if (near) for (const e of [1, -1]) for (const h of [.1, .4, .7, 1.3, 1.65, 2, 2.62]) sweep(m, N, ox, oy, () => { const l: [number, number][] = [[W + .07, h + .05], [W + .07, h - .05]]; return e > 0 ? [[W - .05, h + .05], ...l] : [...flip(l).reverse(), [-W + .05, h + .05]]; }, S.shell);
  for (let i = 0; i < N.length; i++) for (const u of near && i ? [.25, .5, .75, 1] : [1]) { const a = N[Math.max(0, i - 1)], b = N[i], L = (p: number, q: number) => p + (q - p) * u, lx = L(a.lx, b.lx), ly = L(a.ly, b.ly), x = L(a.x, b.x), y = L(a.y, b.y), R = Math.atan2(-lx, ly); for (const e of [1, -1]) m.box(new THREE.Matrix4().makeRotationY(R).setPosition(x + lx * e * (W + .04) - ox, b.z + 1.3, -(y + ly * e * (W + .04) - oy)), .12, 3.1, .2, S.shell); }
}

/** The covered bridge from Emirates Towers station to the Museum of the Future: tall dark blades on both sides, each turned a little against the next (Commons 140531251, November 2023). Their size is estimated. */
const BLADE: Style = [col(0x4b5054), .5, .45, K.plain], museumLink = (c: number[][]) => c.some(p => Math.hypot(p[0] + 1831, p[1] + 2868) < 90);
export function blades(m: Mesher, N: Node[], ox: number, oy: number) {
  let k = Math.ceil(N[0].s / 1.6); for (let i = 1; i < N.length; i++) { const a = N[i - 1], b = N[i]; for (; k * 1.6 < b.s; k++) { const u = (k * 1.6 - a.s) / (b.s - a.s), h = Math.atan2(-b.lx, b.ly), f = Math.sin(k * .55); for (const e of [1, -1]) m.box(new THREE.Matrix4().makeRotationY(h + e * (.5 + .35 * f)).setPosition(a.x + (b.x - a.x) * u + b.lx * e * 2.5 - ox, a.z + 1.75, -(a.y + (b.y - a.y) * u + b.ly * e * 2.5 - oy)), .75, 5.1 + .25 * f, .14, BLADE); } }
}
/** Lift tower: closed grey walls with joints, as in picture 1487545753. */
function tower(m: Mesher, n: Node, g: number, ox: number, oy: number) { const h = n.z + 4.1 - g, M = new THREE.Matrix4().makeRotationY(Math.atan2(-n.lx, n.ly)), at = (y: number) => M.setPosition(n.x - ox, y, -(n.y - oy)); m.box(at(g + h / 2), 4.4, h, 4.4, S.shell); for (let y = 1.4; y < h - .3; y += .9) m.box(at(g + y), 4.44, .07, 4.44, S.hand); m.box(at(g + h + .2), 4.7, .4, 4.7, S.shell); m.box(at(g + 1.2), 1.3, 2.4, 4.46, S.glass); }

interface Piece { x: number; y: number; r: number; make(near: boolean): Mesher; near?: THREE.Mesh; far?: THREE.Mesh; tile: string }
/** One level of a train car: the mesh, its marks for the end of the train, how many are drawn, how many fit. */
interface Level { o: THREE.InstancedMesh; tail: THREE.InstancedBufferAttribute; n: number; cap: number }
/** Levels of one car, the finest first, each with its reach in metres. */
type TrainCar = [reach: number, level: Level][];
interface Active { run: Run; n: number; start: number; day: number; t: Train }
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YZX'), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), SC = new THREE.Vector3(), POSE: Pose = { x: 0, y: 0, z: 0, h: 0, pitch: 0 };
/** Metres: full detail of the viaduct, the close model of a train, its middle one, trains at all. */
const DETAIL = 260, CLOSE = 70, TRAIN = 240, SEEN = 2200;

export class Transit {
  readonly group = new THREE.Group(); rail: Rail | null = null; /** 0 Sunday .. 6 Saturday */ day = 1; private pieces: Piece[] = []; private mat: THREE.Material | null = null; private piers: THREE.InstancedMesh[] = []; private cars = new Map<string, TrainCar>(); private night = { value: 0 }; /** 1 draws a saloon in perspective behind the windows, 0 a flat glow */ private room = { value: 1 };
  private active: Active[] = []; private clock = -1; private hour = -1; private look = 0; private px = 1e9; private py = 0; private dirty = true; /** pieces still to be built, two in a picture */ private more = false; /** seconds of the day of the simulated timetable */ get time() { return this.clock; } /** the trains go on from another second, as after a jump of the clock */ set(s: number) { this.clock = s; this.look = 0; }
  constructor(private s: Scene3, base = './') {
    this.group.name = 'transit'; s.scene.add(this.group); s.onTile.push(() => { this.dirty = true; }); s.onDrop.push(() => { this.dirty = true; }); s.onRebase.push(() => { for (const p of this.pieces) for (const m of [p.near, p.far]) if (m) s.p(p.x, p.y, 0, m.position); this.dirty = true; });
    void Promise.all([Rail.load(base + 'world/'), sightGroup('metro'), loadGlb('assets/models/trains.glb'), loadGlb('assets/roadside/roadside.glb', true).catch(() => null)]).then(([r, g, t, h]) => { this.mat = landmarkMaterial('metro', g); this.trains(t.scene); this.setRail(r, (['near', 'mid'] as const).map(l => { const o = h?.scene.getObjectByName(`metroHead_${l}`) as THREE.Mesh | undefined; return o ? painted(o.geometry) : capital(); })); }, e => console.warn('metro not drawn', e));
  }
  private setRail(r: Rail, heads: THREE.BufferGeometry[]) {
    this.rail = r; this.s.world.standing.set('rail', railPosts(r)); const cut = (N: Node[], len: number, make: (n: Node[], near: boolean, ox: number, oy: number) => Mesher) => { for (let i = 0; i < N.length - 1; i += len) { const q = N.slice(i, i + len + 1), a = q[q.length >> 1], x = a.x, y = a.y; this.pieces.push({ x, y, r: Math.max(...q.map(n => Math.hypot(n.x - x, n.y - y))), make: near => make(q, near, x, y), tile: `${Math.floor(x / 1000)}_${Math.floor(y / 1000)}` }); } };
    for (const d of r.decks) { const N = nodes(d.c, 4, 2, 3, d.w), a = N[0], b = N[N.length - 1]; cut(N, 24, (q, near, ox, oy) => { const m = new Mesher(); if (d.k === 1) { girder(m, q, ox, oy, near); if (q[0] === a && a.z - a.g < -3) portal(m, a, 1, ox, oy); if (q[q.length - 1] === b && b.z - b.g < -3) portal(m, b, -1, ox, oy); } else beam(m, q, ox, oy); return m; }); }
    for (const t of r.runs) if (t.line === 'tram') { const c: number[] = []; for (let i = 0; i < t.x.length; i++) { const n = i ? Math.max(1, Math.round((t.s[i] - t.s[i - 1]) / 12)) : 1; for (let k = 1; k <= n; k++) { const u = k / n, j = Math.max(0, i - 1); c.push(t.x[j] + (t.x[i] - t.x[j]) * u, t.y[j] + (t.y[i] - t.y[j]) * u, t.z[j] + (t.z[i] - t.z[j]) * u); } }
      cut(nodes(c, 3, 2, -1), 32, (q, _near, ox, oy) => { const m = new Mesher(), w = this.s.world; street(m, q.map(n => { const g = w.terrain(n.x, n.y); return Math.abs(n.z - g) < .8 ? { ...n, z: Math.max(g, w.terrain(n.x + n.lx * 1.4, n.y + n.ly * 1.4), w.terrain(n.x - n.lx * 1.4, n.y - n.ly * 1.4)) } : n; }), ox, oy); return m; }); }
    for (const f of r.foot) { const N = nodes(f.c.flat(), 2, -1, -1); for (const n of N) n.z = f.z; const link = museumLink(f.c); cut(N, 60, (q, near, ox, oy) => { const m = new Mesher(); walkway(m, q, ox, oy, near); if (link && near) blades(m, q, ox, oy); for (const [i, n] of [[0, N[0]], [1, N[N.length - 1]]] as const) if (q.includes(n)) { if (f.ends[i]) tower(m, n, f.g[i], ox, oy); else { const M4 = new THREE.Matrix4().makeRotationY(Math.atan2(-n.lx, n.ly)).setPosition(n.x - ox, n.z + 1.6, -(n.y - oy)); m.box(M4, .3, 3.2, 4.2, S.glass); } } return m; }); }
    const mk = (g: THREE.BufferGeometry, n: number) => { const o = new THREE.InstancedMesh(g, this.mat!, n); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.count = 0; this.group.add(o); this.piers.push(o); }; mk(column(), 520); mk(heads[1], 420); mk(block(), 160); mk(heads[0], 36); this.dirty = true;
  }

  // Columns: one draw call per shape ------------------------------------------------------------------------------------
  private columns(cx: number, cy: number) {
    const r = this.rail!, R = Math.min(this.s.tier.radius, 2000), n = [0, 0, 0, 0], T = this.s.world.tiles, put = (k: number, x: number, y: number, z: number, h: number, sx: number, sy: number, sz: number) => { const o = this.piers[k]; if (n[k] >= o.instanceMatrix.count) return; Q.setFromEuler(E.set(0, h, 0)); o.setMatrixAt(n[k]++, M.compose(this.s.p(x, y, z, P), Q, SC.set(sx, sy, sz))); };
    const shaft = (x: number, y: number, g: number, top: number, rad: number, h: number, deep = rad) => { if (top > g) put(0, x, y, g - 1, h, rad, top - g + 1, deep); };
    for (const p of r.piers) {
      const [x, y, z, h, k, a, b, g] = p as Pier; if (Math.abs(x - cx) > R || Math.abs(y - cy) > R || !T.has(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`)) continue; const lx = -Math.sin(h), ly = Math.cos(h);
      if (k === 1) { const w = half(a); shaft(x + lx * b, y + ly * b, g, z - 3.9, .98, h); put(Math.hypot(x - cx, y - cy) < 150 && n[3] < 36 ? 3 : 1, x + lx * b, y + ly * b, z - 2.3, h, 1.2, Math.min(2.3, Math.max(.6, z - 2.3 - g)), (w - 1 + Math.abs(b)) / 2.6 * 1.2); }
      else if (k === 4) { shaft(x + lx * b, y + ly * b, g, z - 6.4, 1.15, h); put(1, x + lx * b, y + ly * b, z - 4.95, h, 1.5, Math.min(1.9, Math.max(.4, z - 5 - g)), 1.7); }
      else if (k === 2) { shaft(x + lx * b, y + ly * b, g, z - 2.4, .62, h, .85); put(1, x + lx * b, y + ly * b, z - 1.5, h, .55, 1.15, Math.max(.4, (a / 2 + .7 + Math.abs(b)) / 2.6)); }
      else { const mid = (a - b) / 2; for (const o of [a, -b]) shaft(x + lx * o, y + ly * o, g, z - 2.4, .95, h); put(2, x + lx * mid, y + ly * mid, z - 3.2, h, 2.1, 1.8, a + b + 2.6); }
    }
    for (const f of r.foot) for (const [x, y, g] of f.legs) if (Math.abs(x - cx) < R && Math.abs(y - cy) < R) { let d = 1e9, h = 0; for (let i = 1; i < f.c.length; i++) { const [a, b] = f.c[i - 1], [u, v] = f.c[i], q = Math.hypot((a + u) / 2 - x, (b + v) / 2 - y); if (q < d) { d = q; h = Math.atan2(v - b, u - a); } } shaft(x, y, g, f.z - 1.6, .42, 0); put(1, x, y, f.z - .6, h, .5, .6, .6); }
    this.piers.forEach((o, i) => { o.count = n[i]; o.instanceMatrix.needsUpdate = true; });
  }
  private statics(x: number, y: number) {
    const R = this.s.tier.radius + 200, T = this.s.world.tiles; let budget = 3, more = false; const t0 = performance.now(); const drop = (p: Piece, k: 'near' | 'far') => { const m = p[k]; if (m) { this.group.remove(m); m.geometry.dispose(); delete p[k]; } };
    /* the nearest pieces first, so that a footbridge ahead does not wait for the viaduct behind */ const far = new Map(this.pieces.map(p => [p, Math.hypot(p.x - x, p.y - y) - p.r]));
    for (const p of this.pieces.sort((a, b) => far.get(a)! - far.get(b)!)) {
      const d = far.get(p)!, want = d < R && T.has(p.tile) ? d < DETAIL ? 'near' : 'far' : null; if (!want) { drop(p, 'near'); drop(p, 'far'); continue; } if (d > DETAIL + 120) drop(p, 'near');
      if (!p[want]) { /* one, and up to two more when they are small */ if (budget-- === 3 || budget >= 0 && performance.now() - t0 < 2) { const m = new THREE.Mesh(p.make(want === 'near').build(), this.mat!); m.castShadow = m.receiveShadow = true; this.s.p(p.x, p.y, 0, m.position); this.group.add(m); p[want] = m; } else more = true; }
      const best = p[want] ?? p.near ?? p.far; for (const m of [p.near, p.far]) if (m) m.visible = m === best;
    } return more;
  }

  // Trains --------------------------------------------------------------------------------------------------------------
  private trains(root: THREE.Object3D) {
    const mat = trainMaterial(this.night, this.room), geo = new Map<string, THREE.BufferGeometry>(); root.updateMatrixWorld(true); root.traverse(o => { const g = (o as THREE.Mesh).geometry; if (g) { for (const [a, b] of [['_orm', 'aORM'], ['_part', 'aPart']]) { const t = g.attributes[a]; if (t) { g.setAttribute(b, t); g.deleteAttribute(a); } } geo.set(o.name, g.applyMatrix4(o.matrixWorld)); } });
    for (const id of new Set(Object.values(CONSIST).flatMap(c => c.cars.map(k => k.model)))) {
      const mk = (lod: string, cap: number, shade: boolean): Level => { const g = geo.get(`${id}_${lod}`)!.clone(), tail = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1).setUsage(THREE.DynamicDrawUsage), o = new THREE.InstancedMesh(g.setAttribute('aTail', tail), mat, cap); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.castShadow = shade; o.receiveShadow = true; o.frustumCulled = false; o.count = 0; this.group.add(o); return { o, tail, n: 0, cap }; };
      // Only the metro has a close model. The other trains keep one model up to TRAIN.
      this.cars.set(id, geo.has(`${id}_mid`) ? [[CLOSE, mk('near', 12, true)], [TRAIN, mk('mid', 24, true)], [SEEN, mk('far', 72, false)]] : [[TRAIN, mk('near', 24, true)], [SEEN, mk('far', 72, false)]]);
    }
  }
  /** Which trains run within sight. Twice a second is enough, they move in `update`. */
  private find(x: number, y: number) {
    this.active.length = 0; for (const run of this.rail!.runs) for (const t of this.rail!.trains(run, this.clock, this.day)) { const p = this.rail!.pose(run, t.s, POSE); if (Math.hypot(p.x - x, p.y - y) > SEEN) continue; const day = Math.floor(t.n / 1000), start = this.rail!.departures(run, day)[t.n % 1000] - (day === this.day ? 0 : 86400); this.active.push({ run, n: t.n, start, day, t }); }
  }
  /** Trains near the player, for tests and for the sound. */
  get near() { return this.active; }

  update(x: number, y: number, dt: number, hour: number, night: number) {
    const r = this.rail; if (!r) return; this.night.value = night;
    // The clock of the trains runs at real speed. The day of the game runs faster or stands still: it only sets the time after a jump.
    if (this.clock < 0 || Math.abs(hour - this.hour) > .2 && Math.abs(hour - this.hour) < 23.8) { this.clock = hour * 3600; this.look = 0; } this.hour = hour; this.clock += dt; if (this.clock >= 86400) { this.clock -= 86400; this.day = (this.day + 1) % 7; this.look = 0; }
    const moved = this.dirty || Math.hypot(x - this.px, y - this.py) > 60; if (moved) { this.dirty = false; this.px = x; this.py = y; this.columns(x, y); } if (moved || this.more) this.more = this.statics(x, y);
    if ((this.look -= dt) <= 0) { this.look = .5; this.find(x, y); } for (const c of this.cars.values()) for (const [, l] of c) l.n = 0; const fine = this.s.tier.name === 'high' || this.s.tier.name === 'ultra'; this.room.value = this.s.tier.name === 'low' ? 0 : 1;
    for (const a of this.active) {
      const t = r.at(a.run, this.clock - a.start, a.n, a.t), C = CONSIST[a.run.line].cars; for (let i = 0; i < C.length; i++) {
        const p = r.car(t, i, POSE); if (r.dark(a.run, t.s - 9) && r.dark(a.run, t.s - 80)) break; const d = Math.hypot(p.x - x, p.y - y); if (d > SEEN) continue; const l = this.cars.get(C[i].model)!.find(([reach, q]) => d < reach && q.n < q.cap && (fine || reach !== CLOSE))?.[1]; if (!l) continue;
        Q.setFromEuler(E.set(0, p.h + (C[i].flip ? Math.PI : 0), C[i].flip ? -p.pitch : p.pitch)); M.compose(this.s.p(p.x, p.y, p.z, P), Q, ONE); l.o.setMatrixAt(l.n, M); l.tail.setX(l.n++, C[i].flip ? 1 : 0);
      }
    }
    for (const c of this.cars.values()) for (const [, { o, tail, n }] of c) { o.visible = n > 0; o.count = n; if (n) { o.instanceMatrix.needsUpdate = true; tail.needsUpdate = true; } }
  }
}

function dressed(g: THREE.BufferGeometry, [c, r, m, k]: Style) { const n = g.attributes.position.count, a = (v: number[]) => { const o = new Float32Array(n * v.length); for (let i = 0; i < o.length; i++) o[i] = v[i % v.length]; return new THREE.BufferAttribute(o, v.length); }; g.deleteAttribute('uv'); g.setAttribute('color', a(c)); g.setAttribute('aORM', a([1, r, m])); g.setAttribute('aKind', a([k])); g.setAttribute('aWall', a([0, 0])); return g; }
/** A piece of roadside.glb in the attributes of the landmark material. */
function painted(g: THREE.BufferGeometry) { const n = g.attributes.position.count, o = new THREE.BufferGeometry(); for (const [k, a] of [['position', g.attributes.position], ['normal', g.attributes.normal], ['color', g.attributes.color], ['aORM', g.attributes._orm ?? g.attributes.aORM]] as const) o.setAttribute(k, plain(a as THREE.BufferAttribute)); o.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array(n), 1)); o.setAttribute('aWall', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return o.setIndex(g.index); }
/** Unit shaft: height 1, radius 1. */
const column = () => dressed(new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, .5, 0), [CONC, .86, 0, K.plain]);
/** Head of a column: grows from the round shaft to a long octagon below the girder. Top at 0, 1 high, 5.2 m across at scale 1. */
function capital() {
  const m = new Mesher(), n = 16, ring = (t: number): V3[] => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = 1 / Math.max(Math.abs(c), Math.abs(s), (Math.abs(c) + Math.abs(s)) * .78), k = t ** 1.7; return [(1 - k) * c * .98 + k * c * q * 1.25, t < 1.01 ? -1 + Math.min(1, t) * .72 : 0, (1 - k) * s * .98 + k * s * q * 2.6]; }), R = [ring(0), ring(.35), ring(.7), ring(1), ring(1).map(([x, , z]): V3 => [x, 0, z])];
  for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; m.quad(R[j][k], R[j][i], R[j + 1][i], R[j + 1][k], [CONC, .86, 0, K.plain]); } for (let i = 1; i + 2 < n; i += 2) m.quad(R[4][0], R[4][i + 2], R[4][i + 1], R[4][i], [CONC, .86, 0, K.plain]); return m.build();
}
const block = () => dressed(new THREE.BoxGeometry(1, 1, 1), [CONC, .86, 0, K.plain]);

/** Vertex parts: 0 fixed, 2 window, 3 lamp (white in front, red at the end of the train), 9 lit board. */
/**
 * The saloon behind the windows, without geometry: the ray from the eye goes on into a box of 2.6 by 2 m and meets ceiling, floor, far wall, seats, poles and standing people. x runs along the car, y up from the rail.
 * o = point on the pane, d = direction, both in the space of the car. Returns light, so that glass and its mirror image stay on top.
 */
const SALOON = /* glsl */`
float tH(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 saloon(vec3 o,vec3 d,float id){
  const float W=1.27,LO=1.02,HI=3.04; float s=d.z<0.?-1.:1.,tz=(s*W-o.z)/(abs(d.z)<1e-3?s*1e-3:d.z),ty=((d.y<0.?LO:HI)-o.y)/(abs(d.y)<1e-3?1e-3*(d.y<0.?-1.:1.):d.y),t=min(tz,ty); vec3 q=o+d*t,c;
  if(ty<tz){ if(d.y>0.)c=vec3(.52,.53,.52)+vec3(1.5,1.42,1.25)*smoothstep(.13,.09,abs(abs(q.z)-.62)); else c=vec3(.12,.14,.17); }
  else { float w=step(1.62,q.y)*step(q.y,2.86)*step(.10,fract(q.x*.7)); c=mix(vec3(.46,.48,.48),mix(vec3(.30,.38,.44),vec3(.012,.016,.022),uN),w); }
  float lit=.62+.38*smoothstep(LO,HI,q.y); c*=lit;
  /* seats: a row along the far wall, blue shells with a lighter head */
  { float ts=(s*.80-o.z)/(abs(d.z)<1e-3?s*1e-3:d.z); vec3 p=o+d*ts; float u=fract(p.x*1.9)-.5,on=step(.32,tH(vec2(floor(p.x*.38),id+3.))); if(ts>0.&&p.y>LO&&p.y<1.86&&abs(u)<.43&&on>0.){ c=mix(vec3(.05,.12,.30),vec3(.16,.26,.44),smoothstep(1.5,1.86,p.y))*(.7+.3*smoothstep(.45,.2,abs(u))); t=ts; } }
  /* people stand in two rows, the nearer row last */
  for(int k=0;k<2;k++){ float z=s*(k==0?.42:-.30),tp=(z-o.z)/(abs(d.z)<1e-3?s*1e-3:d.z); if(tp<=0.)continue; vec3 p=o+d*tp; float cell=floor(p.x*1.25),h=tH(vec2(cell,id+float(k)*17.)),u=(fract(p.x*1.25)-.5)*.8+(tH(vec2(cell,id+9.))-.5)*.28,top=2.62+.22*tH(vec2(cell,id+5.));
    if(h<.36){ float dy=top-p.y,x=abs(u),robe=h<.16?1.:0.; vec3 cl=h<.09?vec3(.62,.61,.57):h<.16?vec3(.03,.03,.035):h<.24?vec3(.10,.18,.33):vec3(.33,.13,.10),skin=vec3(.26,.15,.09);
      /* outline by the depth under the crown: neck, round shoulders, arms, hips, two legs or a robe */
      float w=dy<.30?mix(.05,.10,smoothstep(.24,.30,dy)):dy<.40?.10+.115*sqrt(clamp((dy-.30)/.10,0.,1.)):dy<.95?mix(.215,.185,(dy-.40)/.55):mix(.17,mix(.12,.20,robe),clamp((dy-.95)/.6,0.,1.));
      vec2 e=vec2(u/.078,(dy-.12)/.118); float face=dot(e,e);
      if(face<1.){ c=mix(skin,h<.09?vec3(.60,.59,.55):vec3(.02,.017,.015),max(smoothstep(.10,.06,dy),smoothstep(.45,.75,abs(e.x))*step(dy,h<.16?.3:.13)))*(1.1-.5*face); t=tp; }
      else if(dy>.22&&x<w&&!(robe<.5&&dy>1.&&x<.016)){ vec3 b=dy<.27&&robe<.5?skin:dy>.93&&robe<.5?vec3(.045,.05,.065):cl; c=b*(1.12-.6*(x*x)/(w*w)); if(robe<.5&&dy>.46&&dy<.92)c*=1.-.45*smoothstep(.016,.004,abs(x-.145)); t=tp; } }
    /* grab poles */ float px=abs(fract(p.x/1.6+.5)-.5)*1.6; if(k==1&&px<.017&&p.y<HI)c=vec3(.75,.55,.08);
  }
  return c;
}
`;
function trainMaterial(night: { value: number }, room: { value: number }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true }); m.name = 'trains'; m.customProgramCacheKey = () => 'dd-trains4'; m.onBeforeCompile = s => {
    s.uniforms.uN = night; s.uniforms.uRoom = room; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aORM;attribute float aPart,aTail;varying vec3 vO,vL,vE;varying float vP,vT;flat varying float vId;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=aORM;vP=aPart;vT=aTail;vL=position;vE=transpose(mat3(instanceMatrix))*((inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-instanceMatrix[3].xyz);vId=float(gl_InstanceID)*7.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vL,vE;varying float vP,vT;flat varying float vId;uniform float uN,uRoom;int TP;' + SALOON)
      .replace('#include <roughnessmap_fragment>', 'TP=int(vP+.5);if(TP==2&&uRoom>.5)diffuseColor.rgb*=.12;/* tinted glass: what it shows is the room and the sky */float roughnessFactor=vO.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vO.z;')
      // Behind the windows the saloon is lit all day: ceiling lamps above, dark seats and people below.
      .replace('#include <emissivemap_fragment>', 'if(TP==2&&uRoom>.5&&dot(vL-vE,vL-vE)<16900.){totalEmissiveRadiance+=saloon(vL,normalize(vL-vE),vId)*mix(.34,.52,uN);}else if(TP==2){float up=smoothstep(1.7,2.7,vL.y),who=step(.45,fract(sin(floor(vL.x*1.7)*12.9+floor(vL.z)*7.)*43758.5));vec3 room=mix(vec3(.10,.16,.24),vec3(1.,.93,.80),up)*(1.-.45*who*(1.-up));totalEmissiveRadiance+=room*mix(.05,.95,uN);}if(TP==3)totalEmissiveRadiance+=mix(vec3(1.,.96,.88)*mix(.5,4.,uN),vec3(1.,.03,.02)*mix(.4,2.2,uN),vT);if(TP==9)totalEmissiveRadiance+=vColor.rgb*mix(.5,1.5,uN);')
      .replace('#include <aomap_fragment>', '#if defined( USE_ENVMAP ) && defined( STANDARD )\nreflectedLight.indirectSpecular *= computeSpecularOcclusion( saturate( dot( geometryNormal, geometryViewDir ) ), vO.x, material.roughness );\n#endif');
  }; return m;
}
