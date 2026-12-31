import { RaceSectors } from './sectors';
/** A race in the running game: the closed road, the grid, the lights, the rivals around the car of the player, the finish. The core of it knows nothing of the game: core/raceField.ts and core/raceLine.ts. */
import * as THREE from 'three';
import { MODELS } from '../../core/models';
import { Field, type Entry, type Rival } from '../../core/raceField';
import { ahead, facts, find, pace, placeAt, readCourse, wrap, type Course, type Pace, type RaceFile, type Shut } from '../../core/raceLine';
import { Store } from '../../core/store';
import { boxHit, type Controls, type Vehicle } from '../../core/vehicle';
import { GROUND_DROP } from '../../core/ground';
import { inertia, type Box } from '../../core/bodies';
import type { Actors } from '../../render/actors';
import { CaperView } from '../../render/capers';
import { GhostCar } from '../../render/ghost';
import { RACE_KINDS } from '../../render/raceKit';
import type { CameraRig } from '../../render/rig';
import type { Scene3 } from '../../render/scene';
import type { Hud, Lang, PlacePoint, Profile, Weather } from '../api';
import type { Run } from '../capers/run';
import type { Prop, T3 } from '../capers/types';
import type { Drive } from '../drive';
import { Bests, makeGhost, Recorder, Rival as GhostRun } from '../play/best';
import { dubaiDay } from '../play/daily';
import { course, type CourseDef } from './courses';
import { GATE } from './sand';
import { asRace, DAILY_PAY, daily, dice, fits, isDaily, key, lengthOf, medal, newRace, prize, RACE_SAND, rivalCars, settle, TEAMS, tuned, type RaceSave, type RaceSetup } from './setup';
import { MEDIUM } from '../../core/burn';
import { at3, clock, rw } from './words';

export interface Row { name: string; car: string; hue: string; t: number; you: boolean }
export interface RaceCard { sectors?: readonly number[]; place: number; of: number; t: number; rows: Row[]; medal: number; record: boolean; was: number | null; pay: number; daily: boolean; cheated: boolean }
export interface RaceState {
  on: boolean; phase: 'off' | 'load' | 'grid' | 'count' | 'run' | 'done'; /** lamps that are lit: 1 to 3 red, 4 green, 0 dark */ lamps: number; place: number; of: number; lap: number; laps: number; /** kilometres to go */ left: number; t: number;
  /** seconds to the one ahead and behind */ gap: { ahead: { n: string; s: number } | null; behind: { n: string; s: number } | null }; wrong: boolean; /** seconds until the car is put back, 0 = on the course */ back: number; draft: boolean; ghost: number | null; /** 0 to 1 along the race for the dots: the player last */ dots: number[]; hues: string[]; card: RaceCard | null; name: T3 | null;
}
const OFF: RaceState = { on: false, phase: 'off', lamps: 0, place: 1, of: 1, lap: 1, laps: 1, left: 0, t: 0, gap: { ahead: null, behind: null }, wrong: false, back: 0, draft: false, ghost: null, dots: [], hues: [], card: null, name: null };
/** The course as the setup shows it. */
export interface Look { c: Course; metres: number; pace: Pace; bends: number; top: number; where: number; time: number }
export interface RaceApi {
  readonly state: Store<RaceState>; /** the courses are there: the map in the setup can be drawn */ readonly ready: Store<boolean>; load(): Promise<void>; /** numbers of a setup, null until the courses are loaded */ look(s: RaceSetup): Look | null; course(id: string): Course | null;
  /** the setup of the last time */ last(): RaceSetup | null; save(): RaceSave; start(s: RaceSetup): Promise<void>; again(): void; leave(): void; /** back on the course */ reset(): boolean; watch(): void;
}
export interface RaceHost {
  profile(): Store<Profile>; hud: Hud; lang(): Lang; drive(): Drive | null; scene(): Scene3; actors(): Actors; cam(): CameraRig; reduced(): boolean; night(): number; canvas(): HTMLCanvasElement; wet(): number; cheated(): boolean; ghosts(): boolean; paint(car: string): string;
  explore(o: { at: PlacePoint; car: string; hour: number; weather: Weather }): Promise<void>; car(id: string, colour?: string): Promise<void>; sky(f: { hour: number; weather: Weather } | null): void; /** the streets around a point */ near(x: number, y: number): Promise<void>; quit(): void; json(path: string): Promise<unknown>;
  sound(name: string): void; chime(ok: boolean): void; release(): void; error(e: unknown): void; linked(most: number): Promise<void>; /** the recording of the drive on its own screen */ replay(d: Drive): void;
}
const HOLD: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: true }, STOP: Controls = { steer: 0, throttle: 0, brake: .6, handbrake: false }, OUT = 3, /** just below the damage at which the engine gets weak */ WORN = MEDIUM - .02, /** seconds without moving */ STUCK = 4, FAR = 420;
const model = (id: string) => Math.max(0, MODELS.findIndex(m => m.id === id));
const store = () => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };
/** The best runs of races have a shelf of their own, so they never push out the best drive of a mission. */
const shelf = () => { const s = store(); return new Bests(s && { getItem: k => s.getItem(`${k}.race`), setItem: (k, v) => s.setItem(`${k}.race`, v), removeItem: k => s.removeItem(`${k}.race`) }); };

let ids = 1; const prop = (kind: string, x: number, y: number, z: number | null, h: number, o: Partial<Prop> = {}): Prop => ({ id: ids++, kind, x, y, z, h, pitch: 0, roll: 0, s: 1, on: true, hits: 0, n: {}, ...o });
/** What stands still along the course, in the order of the course. */
interface Fixed { s: number; list: Prop[]; light: boolean }

interface Live {
  sectors: RaceSectors;
  s: RaceSetup; d: CourseDef; c: Course; total: number; f: Field; phase: Exclude<RaceState['phase'], 'off'>; t: number; you: { p: number; side: number; v: number; len: number; wid: number }; h0: number; at: number; off: number; still: number; wrongT: number; wrong: boolean; lost: boolean; boxes: Box[]; cars: Prop[]; fixed: Fixed[]; shuts: Shut[]; lamps: Prop[]; wake: number; cda: number; done: number; card: RaceCard | null;
  rec: Recorder; ghost: GhostRun | null; diff: number | null; tape: number[]; frames: number; since: number; swept: number; lead: number;
}

export class Race implements RaceApi {
  state = new Store<RaceState>(OFF); ready = new Store(false); private file: RaceFile | null = null; private asked: Promise<void> | null = null; private known = new Map<string, Course>(); private live: Live | null = null; private view: CaperView | null = null; private ghost: GhostCar | null = null; private uiT = 0; private shown = ''; private run = 0; private seen: string[] = []; private bests = shelf(); private spun = false; private old: Live | null = null;
  private stage = { props: [] as Prop[], lot: null, ramps: [], goal: null } as unknown as Run & { props: Prop[] };
  constructor(private h: RaceHost) {}
  get on() { return !!this.live; }

  // The courses ------------------------------------------------------------------------------------------------------------
  load() { return this.asked ??= this.h.json('race.json.gz').then(v => { this.file = v as RaceFile; this.ready.set(true); }).catch(e => { this.asked = null; throw e; }); }
  course(id: string) { let c = this.known.get(id); const row = this.file?.courses[id]; if (!c && row) this.known.set(id, c = readCourse(id, row, course(id)?.kind === 'sand')); return c ?? null; }
  private looks = new Map<string, Look>();
  look(s: RaceSetup): Look | null {
    const c = this.course(s.course), d = course(s.course); if (!c || !d) return null; const wet = wetOf(s.weather), k = [s.course, s.car, wet, s.size, s.tyres].join(), was = this.looks.get(k); if (was) return was; const sand = !!d.sand, car = asRace(s.car, s.tyres, sand), p = pace(c, car, { wet, skill: .84, sand: sand ? RACE_SAND.grip : 1, roll: sand ? RACE_SAND.roll * car.sandy : .012 }), metres = lengthOf(d, c, s.size), q = facts(c, p, d.laps ? c.len : c.from + metres);
    let time = 0; if (d.laps) time = p.time * s.size + 4; else for (let i = Math.floor(c.from / c.step); i < (c.from + metres) / c.step - 1; i++) time += c.step / Math.max(1, (p.v[i] + p.v[i + 1]) / 2); const l = { c, metres, pace: p, ...q, time }; if (this.looks.size > 40) this.looks.clear(); this.looks.set(k, l); return l;
  }
  save() { return this.h.profile().value.race ?? newRace(); }
  last() { return this.save().last ?? null; }

  // Start, again, away -----------------------------------------------------------------------------------------------------
  private ask = 0;
  async start(want: RaceSetup) {
    const ask = ++this.ask; let run = -1; try {
      await this.load(); const c = this.course(want.course), d = course(want.course); if (!c || !d) throw new Error(rw('failed', this.h.lang())); const s = settle(want, c), P = this.h.profile(); P.set({ ...P.value, race: { ...this.save(), last: s }, updated: new Date().toISOString() });
      this.end(); const at = placeAt(c, c.from - 60); await this.h.explore({ at: { name: d.name[0], x: at.x, y: at.y, kind: 'point' }, car: s.car, hour: s.hour, weather: s.weather }); const v = this.h.drive(); /* the old drive ended on the way here and took its race with it */ if (!v || ask !== this.ask) return; run = ++this.run; this.h.sky({ hour: s.hour, weather: s.weather }); this.set(s, d, c, v); await this.h.car(s.car, this.h.paint(s.car)); if (run !== this.run || !this.live) return; /* the city loads around the car: it goes to the grid first */ this.line(v); await this.h.near(v.car.x, v.car.y); if (run !== this.run || !this.live) return; this.line(v); await this.settle(this.live);
    } catch (e) { if (ask === this.ask && (run < 0 || run === this.run)) { this.end(); this.h.error(e); this.h.quit(); } }
  }
  /** The same race from its grid. The streets are loaded, so it is quick. */
  again() { const l = this.live, v = this.h.drive(); if (!l || !v) return; const run = ++this.run, far = Math.hypot(v.car.x - placeAt(l.c, l.c.from).x, v.car.y - placeAt(l.c, l.c.from).y) > 300; this.set(l.s, l.d, l.c, v); this.publish(1); void (async () => { this.line(v); const c = v.car; if (far) await this.h.near(c.x, c.y); if (run === this.run && this.live) { this.line(v); await this.settle(this.live); } })().catch(e => this.h.error(e)); }
  private set(s: RaceSetup, d: CourseDef, c: Course, v: Drive) {
    const sand = !!d.sand, seed = (Date.now() / 1000) | 0, rand = dice(seed), wet = wetOf(s.weather), names = rivalCars(s.car, d, s.rivals, rand), entries: Entry[] = names.map((id, i) => ({ car: asRace(id, sand ? 'soft' : 'road', sand), len: MODELS[model(id)].len, wid: MODELS[model(id)].wid, form: 1.012 - i * .012 + (rand() - .5) * .02 })), total = lengthOf(d, c, s.size);
    const f = new Field(c, total, entries, { wet, sand: sand ? RACE_SAND.grip : 1, roll: sand ? RACE_SAND.roll : .012 }, s.level, seed), spec = tuned(s.car, s.tyres, sand), slot = f.slot(s.rivals), order = [...TEAMS].sort(() => rand() - .5); v.car.spec = spec; v.car.slides = sand; v.car.damage = 0; v.burn.off = true; v.car.power = 1; v.traffic.density = 'empty'; v.traffic.people = 0; v.traffic.agents.length = 0; v.traffic.peds = [];
    const cars = f.cars.map((r, i) => prop('car', r.x, r.y, r.z, r.h, { model: names[i], hue: order[i % order.length].hue, text: order[i % order.length].name[at3(this.h.lang())], n: { odo: 0 } }));
    this.live = { sectors: new RaceSectors(total), s, d, c, total, f, phase: 'load', t: 0, you: { p: slot.p, side: slot.side, v: 0, len: spec.length, wid: spec.width }, h0: 0, at: 0, off: 0, still: 0, wrongT: 0, wrong: false, lost: false, boxes: f.cars.map(r => ({ x: r.x, y: r.y, h: r.h, vx: 0, vy: 0, w: 0, m: r.e.car.mass, I: inertia(r.e.car.mass, r.len, r.wid), hl: r.len / 2, hw: r.wid / 2 })), cars, fixed: [], shuts: [], lamps: [], wake: 0, cda: spec.cda, done: 0, card: null, rec: new Recorder(), ghost: null, diff: null, tape: [], frames: 0, since: 0, swept: 0, lead: 0 }; this.dress(this.live);
    const g = this.bests.get(key(s)), ghost = g && new GhostRun(g, true); if (g && ghost?.ok) { this.live.ghost = ghost; void (this.ghost ??= new GhostCar(this.h.scene())).load(g.car, g.colour).catch(e => console.warn('best run', e)); }
    v.touch = q => this.touch(q); v.solids = null; this.publish(1);
  }
  /** On the grid, behind the others, with no speed. */
  private line(v: Drive) { const l = this.live!; const p = l.f.at(l.you.p, l.you.side), w = this.h.scene().world; for (let i = 0; i <= l.f.cars.length; i++) { const q = l.f.at(l.f.slot(i).p, l.f.slot(i).side); w.parked.keepClear(q.x, q.y, 9); } v.car.place(p.x, p.y, p.h, p.z); v.car.damage = 0; v.locate(); v.car.edge = null; v.belt = true; this.h.cam().reset(); v.afloat.clear(); }
  /** Behind the card: every shape of the race is built, linked and drawn once. */
  private async settle(l: Live) {
    const wait = (ms: number) => new Promise<void>(ok => setTimeout(ok, ms)), read = wait(900), first = l.cars.some(c => !this.seen.includes(c.model!)); if (!this.view || first) { this.view ??= new CaperView(this.h.scene(), model); this.view.prepare(RACE_KINDS, []); this.show(l); this.view.update(this.stage, 0, this.h.night()); await wait(60); await this.h.linked(6000); this.view?.prepared(); this.seen.push(...l.cars.map(c => c.model!)); } await read; if (this.live !== l) return;
    const v = this.h.drive(); if (v) { this.line(v); v.frames.length = 0; } l.phase = 'grid'; l.t = 0; this.h.release(); this.publish(1);
  }
  leave() { this.end(); this.h.quit(); }
  /** The drive is over. */ end() { this.run++; const v = this.live && this.h.drive(); if (v) { v.touch = null; v.car.slides = false; } this.live = null; this.old = null; this.ghost?.hide(); this.view?.dispose(); this.view = null; this.seen = []; if (this.shown) { this.shown = ''; this.state.set(OFF); } }
  watch() { const l = this.live, v = this.h.drive(); if (!l?.card || !v) return; this.old = l; this.h.replay(v); }

  // What stands at the road ------------------------------------------------------------------------------------------------
  private dress(l: Live) {
    const { c, d } = l, F = l.fixed, L = this.h.lang(), add = (s: number, list: Prop[], light = false) => F.push({ s, list, light }), drop = c.sand ? GROUND_DROP : 0;
    /** a gantry over the road */ const arch = (s: number, text: string, hue: string, lamps: boolean) => {
      const q = placeAt(c, s), out: Prop[] = [], W = q.l + q.r + 2.4, mid = (q.l - q.r) / 2, P = (side: number) => ({ x: q.x - Math.sin(q.h) * side, y: q.y + Math.cos(q.h) * side }); for (const e of [q.l + 1.2, -q.r - 1.2]) { const p = P(e); out.push(prop('racepost', p.x, p.y, q.z - drop, q.h)); }
      const n = Math.ceil(W / 2); for (let i = 0; i < n; i++) { const p = P(-q.r - 1.2 + (i + .5) * W / n); out.push(prop('racebeam', p.x, p.y, q.z - drop, q.h, { s: 1 })); } const m = P(mid); out.push(prop('racesign', m.x - Math.cos(q.h) * .4, m.y - Math.sin(q.h) * .4, q.z - drop, q.h + Math.PI, { text, hue, n: { bw: Math.min(12, W * .7), bh: 1.5, up: 7.3 } }));
      if (lamps) for (const i of [-1, 0, 1]) { const p = P(mid + i * .8); out.push(prop('racecase', p.x, p.y, q.z - drop, q.h)); const o = prop('racelamp', p.x, p.y, q.z - drop, q.h, { hue: '#3a1512' }); out.push(o); l.lamps.push(o); } add(s, out);
    };
    arch(c.from, rw('start_sign', L), '#0d5c63', true); if (!c.loop) arch(c.from + l.total, rw('finish_sign', L), '#1d1f24', false);
    // Barriers over every road that joins, one marshal at some of them, and a wall of them at both ends of a road.
    const wall = (q: Shut) => { const n = Math.max(1, Math.min(14, Math.round(q.w / 2))), s = find(c, q.x, q.y).s, out: Prop[] = []; for (let i = 0; i < n; i++) { const e = (i - (n - 1) / 2) * 2; out.push(prop('racebar', q.x - Math.sin(q.h) * e, q.y + Math.cos(q.h) * e, q.z, q.h, { hue: i % 2 ? '#f1ede2' : '#c5372c' })); } if (l.shuts.length % 3 === 0) /* beside its end, not on a lane */ out.push(prop('man', q.x - Math.cos(q.h) - Math.sin(q.h) * (n + .9), q.y - Math.sin(q.h) + Math.cos(q.h) * (n + .9), q.z, q.h, { clip: 'stand' })); l.shuts.push(q); add(s, out); };
    for (const q of c.shut) wall(q); if (!c.loop && !c.sand) for (const s of [1, c.len - 2]) { const q = placeAt(c, s); wall({ x: q.x - Math.sin(q.h) * (q.l - q.r) / 2, y: q.y + Math.cos(q.h) * (q.l - q.r) / 2, z: q.z, h: q.h, w: q.l + q.r }); }
    if (c.sand) for (let s = c.loop ? GATE / 2 : c.from + GATE; s < (c.loop ? c.len - 20 : c.from + l.total - 40); s += GATE) { const q = placeAt(c, s); add(s, [8.5, -8.5].map((e, i) => prop('raceflag', q.x - Math.sin(q.h) * e, q.y + Math.cos(q.h) * e, null, q.h + Math.PI / 2, { hue: i ? '#1f5fae' : '#c0272d', light: true })), true); }
    else { let n = 0; for (let i = 0; i < c.n; i += 2) { const k = c.k[i]; if (Math.abs(k) < 1 / 95 || ++n % 2) continue; const e = k > 0 ? -c.r[i] - .7 : c.l[i] + .7, x = c.x[i] - Math.sin(c.h[i]) * e, y = c.y[i] + Math.cos(c.h[i]) * e; add(i * c.step, [prop('racearrow', x, y, c.z[i], k > 0 ? c.h[i] + Math.PI : c.h[i], { light: true })], true); } }
    F.sort((a, b) => a.s - b.s); void d;
  }
  /** The things near the car, and all rivals that can be seen. */
  private show(l: Live) { const P = this.stage.props; P.length = 0; const s = ((l.c.from + l.you.p) % l.c.len + l.c.len) % l.c.len; for (const q of l.fixed) { const d = ahead(l.c, s, q.s); if (d > -90 && d < FAR) P.push(...q.list); } for (const q of l.cars) P.push(q); }

  // The car of the player and the others -----------------------------------------------------------------------------------
  private body(l: Live, i: number) { const r = l.f.cars[i], b = l.boxes[i], q = l.since; b.h = r.h; const c = Math.cos(r.h), s = Math.sin(r.h); b.vx = c * r.v; b.vy = s * r.v; b.x = r.x + b.vx * q; b.y = r.y + b.vy * q; b.w = 0; return b; }
  /** 120 times a second, inside the step of the car. */
  private touch(c: Vehicle) {
    const l = this.live, v = this.h.drive(); if (!l || !v) return; if (l.phase === 'run' || l.phase === 'done') l.since += 1 / 120; const w = c.spec;
    for (let i = 0; i < l.f.cars.length; i++) {
      const r = l.f.cars[i]; if (Math.abs(r.x - c.x) + Math.abs(r.y - c.y) > 14 || Math.abs(r.z - c.z) > 1.6) continue; const b = this.body(l, i), k = boxHit(c.x, c.y, c.heading, w.length, w.width, b.x, b.y, b.h, b.hl * 2, b.hw * 2); if (!k) continue; const x = b.x, y = b.y, vx = b.vx, vy = b.vy, hit = v.wrecks.meet(c, b, k.nx, k.ny, k.d + .003, 'vehicle'), q = placeAt(l.c, l.c.from + r.p), C = Math.cos(q.h), S = Math.sin(q.h), dx = b.x - x, dy = b.y - y, ux = b.vx - vx, uy = b.vy - vy;
      r.p += dx * C + dy * S; r.side = Math.max(-q.r + r.wid / 2, Math.min(q.l - r.wid / 2, r.side - dx * S + dy * C)); l.f.knock(r, ux * C + uy * S, -ux * S + uy * C, hit); r.x = b.x - b.vx * l.since; r.y = b.y - b.vy * l.since;
    }
    for (const q of l.shuts) { if (Math.abs(q.x - c.x) + Math.abs(q.y - c.y) > 20 + q.w || Math.abs(q.z - c.z) > 2) continue; const k = boxHit(c.x, c.y, c.heading, w.length, w.width, q.x, q.y, q.h, .62, Math.max(2, Math.round(q.w / 2) * 2)); if (k) c.hit(k.nx, k.ny, k.d + .005, c.x - k.nx * w.width / 2, c.y - k.ny * w.width / 2, 'object'); }
  }
  /** The hands of the player until the lamp is green, and after the finish. */
  hands(c: Controls): Controls { const l = this.live; if (!l) return c; if (l.phase === 'load' || l.phase === 'grid' || l.phase === 'count') return HOLD; if (l.phase === 'done') { const v = this.h.drive()?.car; return v && v.vx > .4 ? { ...STOP, steer: c.steer } : HOLD; } return c; }
  /** Back on the course where it left it, rolling. True = done. */
  reset() { const l = this.live, v = this.h.drive(); if (!l || !v) return false; if (l.phase !== 'run') return true; const p = placeAt(l.c, l.c.from + l.you.p, 0), side = this.free(l, p); const q = placeAt(l.c, l.c.from + l.you.p, side); v.car.place(q.x, q.y, q.h, q.z); v.car.damage = 0; v.car.power = 1; v.car.vx = 6; v.afloat.clear(); v.locate(); v.car.edge = null; l.you.side = side; l.you.v = 6; l.off = l.still = 0; l.wrongT = 0; l.wrong = false; this.h.cam().reset(); this.h.canvas().animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: this.h.reduced() ? 1 : 350, easing: 'ease-out' }); return true; }
  /** The side of the road where nobody comes. */
  private free(l: Live, p: { l: number; r: number; off: number }) { const L = [p.off, p.l - 1.8, 1.8 - p.r, 0]; return L.find(s => !l.f.cars.some(r => { const d = r.p - l.you.p; return d > -40 && d < 9 && Math.abs(r.side - s) < 2.3; })) ?? 0; }

  // One step of the drive --------------------------------------------------------------------------------------------------
  step(dt: number) {
    const l = this.live, v = this.h.drive(); if (!l || !v) return; const c = v.car, L = this.h.lang(); l.since = 0; v.traffic.agents.length = 0; if (c.damage > WORN) c.damage = WORN; v.burn.off = true; /* it stays a race car to the end: dents, and the whole engine */ if (l.phase === 'load') return; l.t += dt;
    if (l.phase === 'grid') { if (l.t > 1.8) { l.phase = 'count'; l.t = 0; } }
    if (l.phase === 'count') { const n = Math.min(3, 1 + Math.floor(l.t)), was = Math.min(3, 1 + Math.floor(l.t - dt)); if (n !== was || l.t <= dt * 1.5) this.h.sound('tick'); for (const [i, o] of l.lamps.entries()) o.hue = i < n ? '#ff3b24' : '#3a1512'; if (l.t >= 3) { l.phase = 'run'; l.t = 0; for (const o of l.lamps) o.hue = '#3dff72'; this.h.sound('good'); this.h.release(); if (l.ghost) l.ghost.again(0); } }
    const f = find(l.c, c.x, c.y, ((l.c.from + l.you.p) % l.c.len + l.c.len) % l.c.len), here = ((l.c.from + l.you.p) % l.c.len + l.c.len) % l.c.len, q = placeAt(l.c, f.s), run = l.phase === 'run';
    // On the course the place moves with the car. Beside it, or on another level, it waits.
    const previous = l.you.p;
    const out = Math.max(f.side - q.l, -f.side - q.r), away = out > (l.c.sand ? 8 : 2.6) || Math.abs(c.z - q.z) > 5 || f.d > 45; if (!away) { l.you.p += ahead(l.c, here, f.s); l.you.side = f.side; } l.you.v = Math.max(0, c.vx * Math.cos(wrap(c.heading - q.h)));
    l.f.step(dt, away ? null : l.you, run || l.phase === 'done');
    if (run) {
      l.off = away || v.afloat.on ? l.off + dt : 0; l.still = Math.abs(c.vx) < 1 && l.t > 5 ? l.still + dt : 0; if (l.off > OUT || l.still > STUCK) this.reset(); const turned = Math.cos(wrap(c.heading - q.h)) < -.35 && c.vx > 2.5; l.wrongT = turned ? l.wrongT + dt : 0; l.wrong = l.wrongT > .8;
      // In the wake of a car the air pulls less.
      let wake = 0; for (const r of l.f.cars) { const d = r.p - l.you.p; if (d > 3 && d < 45 && Math.abs(r.side - l.you.side) < 1.5 && r.v > 18) wake = Math.max(wake, 1 - d / 45); } l.wake += (wake - l.wake) * Math.min(1, dt * 3); c.spec.cda = l.cda * (1 - .36 * l.wake);
      const T = l.f.t; l.sectors.step(previous, l.you.p, T, dt); l.rec.step(dt, T, c, 0, l.you.p, () => 0); if (l.ghost) { const g = l.ghost.step(dt, c.x, c.y, Math.abs(c.vx), 0); l.diff = g.diff; const near = g.car ? Math.hypot(g.car.x - c.x, g.car.y - c.y) : 0; this.ghost?.pose(this.h.ghosts() ? g.car : null, near < 5 ? .3 : .9, Math.abs(c.vx), dt); }
      const lap = l.c.loop ? Math.floor(l.you.p / l.c.len) : 0; if (lap > l.lead) { l.lead = lap; if (lap < l.s.size) this.h.chime(true); } if (l.you.p >= l.total) this.finish(l, v, T);
    } else if (l.phase === 'done') this.ghost?.hide();
    const W = this.h.scene().world, G = (x: number, y: number) => W.terrain(x, y); // a dune also falls to the side, so on sand each car stands on the ground under it
    for (const [i, r] of l.f.cars.entries()) { const o = l.cars[i]; o.x = r.x; o.y = r.y; o.h = r.h; if (l.c.sand) { const C = Math.cos(r.h), S = Math.sin(r.h), f = G(r.x + C * 1.4, r.y + S * 1.4), b = G(r.x - C * 1.4, r.y - S * 1.4); o.z = Math.max((f + b) / 2, G(r.x, r.y)) + r.air - GROUND_DROP; o.pitch = r.air > 0 ? r.pitch : o.pitch + (Math.atan2(f - b, 2.8) - o.pitch) * .35; } else { o.z = r.z; o.pitch = r.pitch; } o.braking = r.braking; o.n.odo += r.v * dt; }
    // Arrows and flags fall over, they do not stop a car.
    for (const x of l.fixed) if (x.light) for (const o of x.list) if (o.fell === undefined && Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < 5) { const k = boxHit(c.x, c.y, c.heading, c.spec.length, c.spec.width, o.x, o.y, o.h, .3, o.kind === 'raceflag' ? .3 : 1.4); if (k) { o.fell = Math.atan2(-k.ny, -k.nx); this.h.sound('cone'); } }
    const n = Math.floor(v.frames.length / 7); for (; l.frames < n; l.frames++) for (const r of l.f.cars) l.tape.push(r.x, r.y, r.z, r.h); void L;
  }
  /** Over the line. The others are timed by their own pace for the rest. */
  private finish(l: Live, v: Drive, T: number) {
    l.phase = 'done'; l.done = 0; const c = v.car, late = (l.you.p - l.total) / Math.max(1, c.vx), t = T - late, i = at3(this.h.lang()), names = l.cars, rest = (r: Rival) => { if (r.done) return r.time; let s = r.p, q = T; const V = r.pace.v, C = l.c; while (s < l.total) { const k = Math.floor((C.from + s) / C.step); q += C.step / Math.max(6, V[C.loop ? ((k % C.n) + C.n) % C.n : Math.min(C.n - 1, k)] * .985); s += C.step; } return q; };
    const rows: Row[] = [...l.f.cars.map((r, k) => ({ name: names[k].text!, car: names[k].model!, hue: names[k].hue!, t: r.done ? r.time : Math.max(t + .1, rest(r)), you: false })), { name: rw('you', this.h.lang()), car: l.s.car, hue: '', t, you: true }].sort((a, b) => a.t - b.t), place = rows.findIndex(r => r.you) + 1, P = this.h.profile(), S = this.save(), k = key(l.s), was = S.best[k]?.t ?? null, cheated = this.h.cheated(), record = !cheated && (was === null || t < was), had = S.medals[l.s.course] ?? 0, m = cheated ? 0 : medal(place, l.s.rivals), day = dubaiDay(), today = !cheated && isDaily(l.s, day), fresh = today && m > 0 && !(S.daily?.day === day && S.daily.place <= 3), pay = cheated ? 0 : prize(l.s, place, l.total, had) + (fresh ? DAILY_PAY : 0);
    l.card = { sectors: l.sectors.finish(t), place, of: rows.length, t, rows, medal: m, record, was, pay, daily: fresh, cheated }; if (!cheated) { const p = P.value; P.set({ ...p, money: p.money + pay, race: { ...S, best: record ? { ...S.best, [k]: { t: Math.round(t * 100) / 100, car: l.s.car } } : S.best, medals: m > had ? { ...S.medals, [l.s.course]: m } : S.medals, ...(today ? { daily: { day, place: S.daily?.day === day ? Math.min(S.daily.place, place) : place } } : {}) }, updated: new Date().toISOString() }); }
    if (record) { const g = makeGhost(k, l.s.car, this.h.paint(l.s.car), -t, l.rec.list); if (g) this.bests.put(g, ''); } this.h.sound(place <= 3 ? 'win' : 'good'); void i; this.publish(1);
  }

  // One picture ------------------------------------------------------------------------------------------------------------
  /** on = the street is on the screen and moves. replay = seconds in the recording, or null. */
  frame(dt: number, on: boolean, replay: number | null) {
    const A = this.h.actors(), l = this.live; if (!l) return; if (replay !== null && this.old === l) this.past(l, replay); this.show(l); if (this.view) { this.view.update(this.stage, on || replay !== null ? dt : 0, this.h.night()); A.extra = this.view.extra; } if (on) { if (l.phase === 'done') l.done += dt; this.publish(dt); }
  }
  /** Rivals that throw up water on a wet road, for the rain. */
  wakes(x: number, y: number) { const l = this.live; return l ? l.f.cars.filter(r => r.v > 5 && Math.abs(r.x - x) + Math.abs(r.y - y) < 130).map(r => ({ x: r.x, y: r.y, z: r.z, h: r.h, v: r.v, len: r.len, wid: r.wid })) : []; }
  /** The rivals in the recording. */
  private past(l: Live, t: number) { const n = l.cars.length * 4, k = Math.min(Math.floor(l.tape.length / n) - 2, Math.floor(t * 10)), u = Math.min(1, t * 10 - k); if (k < 0) return; const T = this.old === l ? this.h.drive()?.frames : null; if (T && T.length > k * 7 + 1) { const f = find(l.c, T[k * 7], T[k * 7 + 1]); l.you.p = f.s - l.c.from; } for (const [i, o] of l.cars.entries()) { const a = k * n + i * 4, b = a + n, q = l.tape; o.x = q[a] + (q[b] - q[a]) * u; o.y = q[a + 1] + (q[b + 1] - q[a + 1]) * u; o.z = q[a + 2] + (q[b + 2] - q[a + 2]) * u; o.h = q[a + 3] + wrap(q[b + 3] - q[a + 3]) * u; o.pitch = 0; } }
  /** The camera goes round the grid before the lamps, and round the car after the finish. True = it has set the picture. */
  look3(dt: number): boolean {
    const l = this.live, v = this.h.drive(), cam = this.h.cam(); if (!l || !v || !(l.phase === 'grid' || l.phase === 'load' || l.phase === 'done' && l.done > 1.6)) { if (this.spun) { this.spun = false; cam.reset(); } return false; } const S = this.h.scene(), c = v.car, done = l.phase === 'done';
    if (!this.spun) { this.spun = true; cam.arc(done ? 2.4 : 2.5, done ? .2 : .17, done ? 8.5 : 9.5); } cam.auto = this.h.reduced() ? 0 : done ? .1 : -.35; const t = S.p(c.x, c.y, c.z + .9, new THREE.Vector3()); cam.arcRotate(t, c.heading, dt, 0, 0, c.z); return true;
  }
  /** Rivals on the small map. */
  fill() { const l = this.live; if (!l) return; this.h.hud.marks = l.cars.map(o => ({ x: o.x, y: o.y, kind: 'goal' as const, active: false })); }

  private publish(dt: number) {
    if ((this.uiT -= dt) > 0) return; this.uiT = .1; const l = this.live; if (!l) return; const o = l.f.order(l.phase === 'done' ? { p: l.you.p, done: true, time: l.card?.t ?? 0 } : { p: l.you.p, done: false, time: 0 }), i = o.findIndex(q => q.n === -1), v = Math.max(9, l.you.v), side = (q: (typeof o)[number] | undefined) => { if (!q) return null; const s = Math.abs(q.p - l.you.p) / (q.p > l.you.p ? v : Math.max(9, l.f.cars[q.n].v)); return { n: l.cars[q.n].text!, s: Math.round(s * 10) / 10 }; };
    const s: RaceState = { on: true, phase: l.phase, lamps: l.phase === 'count' ? Math.min(3, 1 + Math.floor(l.t)) : l.phase === 'run' && l.f.t < 1.4 ? 4 : 0, place: l.card?.place ?? i + 1, of: o.length, lap: l.c.loop ? Math.max(1, Math.min(l.s.size, Math.floor(l.you.p / l.c.len) + 1)) : 1, laps: l.c.loop ? l.s.size : 1, left: Math.max(0, Math.round((l.total - l.you.p) / 100) / 10), t: Math.floor((l.card?.t ?? l.f.t) * 10) / 10, gap: { ahead: side(o[i - 1]), behind: side(o[i + 1]) }, wrong: l.wrong, back: l.off > .4 ? Math.ceil(OUT - l.off) : 0, draft: l.wake > .3, ghost: l.ghost && l.diff !== null && l.f.t > 3 ? Math.round(l.diff * 10) / 10 : null,
      dots: [...l.f.cars.map(r => part(l, r.p)), part(l, l.you.p)], hues: l.cars.map(c => c.hue!), card: l.phase === 'done' && l.done > 1.6 ? l.card : null, name: l.d.name }; const k = JSON.stringify(s); if (k !== this.shown) { this.shown = k; this.state.set(s); }
  }
}
/** Place on one lap or on the whole road, 0 to 1. */
const part = (l: Live, p: number) => { const m = l.c.loop ? l.c.len : l.total, q = l.c.loop ? ((p % m) + m) % m : p; return Math.round(Math.max(0, Math.min(1, q / m)) * 500) / 500; };
/** Wet road by the weather that was chosen. */
export const wetOf = (w: Weather) => w === 'storm' || w === 'rain' ? 1 : w === 'drizzle' ? .5 : 0;
export { clock, daily, fits };
