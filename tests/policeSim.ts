import { readFileSync } from 'node:fs';
import { tapers } from '../src/core/tapers';
import { angle, World } from '../src/core/world';
import type { Edge } from '../src/core/types';
import type { RoadGraph } from '../src/core/graph';
import { Drive } from '../src/game/drive';
import { look, steer, Trail, type Scene } from '../src/game/police/driver';
import { arcOf, Ground, legal, Roads, shut, Way } from '../src/game/police/roads';
import { Unit } from '../src/game/police/units';
import { loadGraph, loadTile } from './util';

/** Places to run from: a business district, old streets, villas by the sea, a wide road between towers. */
export const PLACES = { downtown: [-2645, -5353], deira: [460, 330], villas: [-1208, -2274], marina: [-16115, -18647] } as const;
const have = new Set<string>(JSON.parse(readFileSync('public/world/manifest.json', 'utf8')).tiles); let G: Promise<RoadGraph> | null = null, joints: ReturnType<typeof tapers> | null = null;
export async function graph() { const g = await (G ??= loadGraph()); joints ??= tapers(g); return g; }
export async function around(w: World, x: number, y: number, r = 800) { await graph(); for (let i = Math.floor((x - r) / 1000); i <= Math.floor((x + r) / 1000); i++) for (let j = Math.floor((y - r) / 1000); j <= Math.floor((y + r) / 1000); j++) { const k = `${i}_${j}`; if (have.has(k) && !w.tiles.has(k)) w.add(await loadTile(k, joints)); } }
const worlds = new Map<string, World>();
export async function town(k: keyof typeof PLACES) { let w = worlds.get(k); if (!w) { worlds.clear(); worlds.set(k, w = new World()); await around(w, PLACES[k][0], PLACES[k][1]); } return w; }
export async function begin(k: keyof typeof PLACES, seed: number, o: { car?: string; density?: 'empty' | 'light' | 'normal' | 'peak'; calm?: boolean; police?: boolean } = {}) {
  const w = await town(k), g = await graph(), [x, y] = PLACES[k], a = seed * 2.39996, r = 60 + seed * 53 % 240, d = new Drive({ world: w, graph: g, car: o.car ?? 'sunny', mode: 'explore' as never, mission: null, route: null, dest: null, density: o.density ?? 'normal', seed: seed * 7 + 3, ...(o.police === false ? {} : { police: { calm: !!o.calm, stations: [] } }) });
  const s = g.snap(x + Math.cos(a) * r, y + Math.sin(a) * r, { maxCls: 6 })!; if (!d.placeAt(s)) throw new Error('no place'); d.belt = true; d.fill(); return { d, w, g };
}

/** The runner drives off. Returns the place 28 m behind it where the police car comes from, or null when it does not get away from the kerb. */
export function lead(d: Drive, run: Runner) {
  const past: { x: number; y: number; z: number; h: number; v: number }[] = [], c = d.car; for (let i = 0; i < 1200; i++) { d.step(1 / 30, run.controls(), { wet: 0, night: false }); past.push({ x: c.x, y: c.y, z: c.z, h: c.heading, v: c.vx }); if (i < 150 || c.vx < 8 || c.damage > .05) continue; for (let k = past.length - 1; k >= Math.max(0, past.length - 200); k--) if (Math.hypot(past[k].x - c.x, past[k].y - c.y) > 28) return past[k]; } return null;
}

/** A driver who runs. skill 0: a beginner, .5: an average player, 1: a good one. It uses the eyes and the wheel of the police cars, with its own plan. */
export class Runner {
  private u: Unit; private s: Scene; private seen = new Map<number, number>(); private n = 0; private r: () => number; private rev = 0; private jam = 0; private turn = false; private spun = 0; private from = 0; private slideT = 4;
  constructor(private d: Drive, readonly skill: number, seed: number) {
    let a = seed * 7919 + 17; this.r = () => { a = a * 1103515245 + 12345 & 0x7fffffff; return a / 0x7fffffff; }; const c = d.car, w = d.o.world; this.u = new Unit(9999, 'saloon', c.x, c.y, c.z, c.heading, 0); this.u.mode = 'road'; this.u.shown = true;
    this.s = { w, roads: new Roads(w), trail: new Trail(), known: { x: 1e7, y: 0, z: 0, h: 0, v: 0, g: new Ground(), len: 4, wid: 2, foot: false, age: 99 }, level: 0, units: [], peds: d.traffic.peds, near: (x, y, o) => d.traffic.near(x, y, o), rnd: this.r, zone: { x: 0, y: 0, r: 0 }, searching: false, time: 0 };
  }
  /** Which road next: away from them, round corners when they are close, into streets it has not used. */
  private choose(W: Way): boolean {
    const w = this.d.o.world, e = W.e[W.n - 1]!, k = W.d[W.n - 1], n = k === 1 ? e.b : e.a, P = this.d.police!; let best: Edge | null = null, bd: 1 | -1 = 1, bc = -1e9; const searching = P.heat.state === 'search', near = P.units.filter(u => u.chases).sort((a, b) => a.far - b.far)[0];
    for (const q of w.nodes.get(n) ?? []) if (!shut(q) && q.len > 1) for (const g of [1, -1] as const) {
      if ((g === 1 ? q.a : q.b) !== n || !legal(q, g) || q === e) continue; const m = q.x.length >> 1, X = q.x[m], Y = q.y[m]; let c = this.r() * 30 - (this.seen.get(arcOf(q, g)) ?? 0) * 60 - (q.cls >= 7 ? 40 : 0) - (q.flags & 32 ? 70 : 0); const h0 = Math.atan2(e.y[k === 1 ? e.y.length - 1 : 0] - e.y[k === 1 ? e.y.length - 2 : 1], e.x[k === 1 ? e.x.length - 1 : 0] - e.x[k === 1 ? e.x.length - 2 : 1]), h1 = Math.atan2(q.y[g === 1 ? 1 : q.y.length - 2] - q.y[g === 1 ? 0 : q.y.length - 1], q.x[g === 1 ? 1 : q.x.length - 2] - q.x[g === 1 ? 0 : q.x.length - 1]), t = Math.abs(Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)));
      if (t > 2.4) c -= 200; for (const u of P.units) if (u.chases) c += Math.min(200, Math.hypot(u.x - X, u.y - Y)) * .25 * this.skill; if (searching) c += Math.hypot(P.search.zone.x - X, P.search.zone.y - Y) * .3; else if (near && t > .5 && t < 2.1) c += 45 * this.skill; if (!w.tiles.has(`${Math.floor(X / 1000)}_${Math.floor(Y / 1000)}`)) c -= 400; if (c > bc) { bc = c; best = q; bd = g; } }
    if (!best) return false; W.push(best, bd); this.seen.set(arcOf(best, bd), (this.seen.get(arcOf(best, bd)) ?? 0) + 1); return true;
  }
  controls() {
    const d = this.d, c = d.car, u = this.u, s = this.s, k = this.skill; u.x = c.x; u.y = c.y; u.z = c.z; u.h = c.heading; u.v = c.vx; u.vx = Math.cos(u.h) * c.vx; u.vy = Math.sin(u.h) * c.vx; u.steer = c.steer; u.hl = c.spec.length / 2; u.hw = c.spec.width / 2; u.t = 9; s.peds = d.traffic.peds;
    if (this.n++ % 3 === 0) { u.settle(d.o.world, .1); const W = u.way; if (!W.n && u.g.edge) W.set(u.g.edge, u.g.dir, u.g.s); while (W.n && W.left < 80 + Math.max(0, u.v) * 2.4 && this.choose(W)); u.errT = 9; u.err = .62 + k * .4; look(u, s, .1); const e = u.way.e[0]; u.top = Math.min(u.top, e ? Math.max(e.speed, 40) / 3.6 * (.95 + k * 1.1) : 9); }
    const lock = c.spec.maxSteer / (1 + (c.speed / 15) ** 1.7) + .012, now = u.way.e[0], o = u.way.d[0] === 1 ? -1 : 1, round = () => { u.way.set(now!, o, now!.len - u.way.s); u.lane = 0; };
    // The slide turn: wheel over, handbrake, and off the other way while they still come on.
    this.slideT -= 1 / 30; if (this.spun) { if (Math.abs(angle(c.heading - this.from)) < 2.3 && this.slideT > 0) return { steer: this.spun, throttle: 0, brake: 0, handbrake: true }; this.spun = 0; this.slideT = 14 - k * 5; u.way.n = 0; }
    if (this.slideT <= 0 && k > .3 && c.vx > 9 && c.vx < 17 && now && legal(now, o) && now.hw > 4.5 && this.d.police!.units.some(q => q.mode === 'near' && q.far < 14 && (q.x - c.x) * Math.cos(c.heading) + (q.y - c.y) * Math.sin(c.heading) < 0) && this.r() < k * .03) { this.spun = -1; this.from = c.heading; this.slideT = 2; round(); return { steer: -1, throttle: 0, brake: 0, handbrake: true }; }
    // Nobody who runs waits in a queue: back, and then round or the other way.
    if (this.rev > 0) { this.rev -= 1 / 30; if (this.rev <= 0) this.jam = 0; return { steer: Math.sign(u.push) * (this.rev < .3 ? -.6 : .6), throttle: 0, brake: this.rev > 2.3 ? 0 : 1, handbrake: false }; }
    this.jam = Math.abs(c.vx) < 1 ? this.jam + 1 / 30 : 0; if (this.jam > 1.4 - k * .6) { this.rev = 2.4; this.turn = !this.turn; u.fails = 1; if (now && this.turn && legal(now, o)) { round(); u.push = -1; } else u.push = this.r() - .5 || 1; }
    u.back = 0; u.stuck = 0; steer(u, s, 1 / 30); /* a weak engine does not move the car with the wheel at its end */ const m = c.speed < 1.5 ? .6 : 1; return { steer: Math.max(-m, Math.min(m, -u.aim / lock)), throttle: Math.max(0, Math.min(1, u.gas / 2.5)), brake: Math.max(0, Math.min(1, -u.gas / 9)), handbrake: false };
  }
}
