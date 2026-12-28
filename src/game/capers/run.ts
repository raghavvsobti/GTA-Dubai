/** One running caper: its script, its props, its voices, its goal and its bar. No drawing and no page here, so a test plays it from start to end. */
import type { RoadGraph } from '../../core/graph';
import { boxHit, type Vehicle } from '../../core/vehicle';
import type { Rail } from '../../core/rail';
import type { World } from '../../core/world';
import type { Circuit } from '../play/track';
import { into, out, type Lot } from './lot';
import type { Choice, Def, Goal, Meter, Over, Place, Play, Prop, T3, View } from './types';

export interface Ground {
  car: Vehicle; world: World; graph: RoadGraph;
  /** the driver presses the horn */ horn(): boolean;
  /** another car for the player, at the place where the old one stood. False while it comes */ lend(car: string, colour?: string): Promise<void>;
  traffic: { agents: { x: number; y: number; h: number; v: number; len: number; wid: number; id: number }[] } | null;
  /** a car with a part to play in the traffic, that goes along these arcs */ cast(o: { model: string; hue?: string; at: { x: number; y: number }; to: { x: number; y: number }; f?: number }): Actor | null;
  /** where that car goes next. Called again and again: it finds its way back when the traffic took it elsewhere */ lead(a: Actor, to: { x: number; y: number }): void;
  /** the right lane of the road at a place */ lane(x: number, y: number): Place;
  /** the race track of the map */ circuit?(): Circuit | null; /** metro and tram with their timetable, and their clock in seconds of the day */ metro?(): { rail: Rail; time(): number; set(s: number): void } | null; /** speed limit here, m/s */ limit?(): number | null;
  /** hour of the game */ hour(): number; sky?(hour: number | null, weather: string | null): void;
}
export interface Actor { x: number; y: number; z: number; h: number; v: number; /** share of the speed limit it drives, 0 = it stands */ f: number; id: number; ind: -1 | 0 | 1 }
export interface Ramp { x: number; y: number; l: number; w: number; h: number; /** 1 = rises along x, -1 = falls along x */ dir: 1 | -1 }
export const fill = (t: T3, p: Record<string, string | number | T3>): T3 => t.map((s, i) => s.replace(/\{(\w+)\}/g, (_, k: string) => { const v = p[k]; return typeof v === 'object' ? v[i] : String(v ?? ''); })) as unknown as T3;
export const hyp = Math.hypot, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), lim = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Seconds a line stays: time to read it at a glance while driving. */
export const reading = (t: T3) => lim(1.3 + t[0].length * .052, 2.2, 6);

export class Run {
  t = 0; dt = 0; props: Prop[] = []; goal: Goal | null = null; task: T3 | null = null; meter: Meter | null = null; choice: Choice | null = null; view: View | null = null; over: Over | null = null;
  /** a number in the corner: orders done, seconds left */ count: { n: number; of: number } | null = null; clock: number | null = null;
  line: { who: string; text: T3; left: number; n: number } | null = null; /** things to hear: the runtime plays them */ sounds: string[] = []; /** the picture goes black for a moment */ cuts = 0;
  /** the horn went down in this frame */ honk = false; /** knocks against something solid, and how hard the last one was */ knocks = 0; last = 0; /** closed ground under this caper */ lot: Lot | null = null; ramps: Ramp[] = [];
  /** goes up when props come or go */ rev = 0; /** a picture for the card is wanted now */ snap = false; /** the picture turns a little towards this while you drive */ gaze: { x: number; y: number } | null = null;
  private script: Play; private ids = 0; private queue: { who: string; text: T3 }[] = []; private lines = 0; private every_ = new Set<(dt: number) => void>(); private horned = false; private damage: number; private rs: number; private busy = false;
  constructor(readonly g: Ground, readonly def: Def, seed = 7) { this.rs = seed; this.damage = g.car.damage; this.script = def.play(this); }
  get car() { return this.g.car; }
  /** The same for the same seed. */
  rnd() { this.rs = this.rs + 0x6d2b79f5 | 0; let t = Math.imul(this.rs ^ this.rs >>> 15, 1 | this.rs); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }

  step(dt: number) {
    if (this.over && !this.view) return; this.t += dt; this.dt = dt; const h = this.g.horn(); this.honk = h && !this.horned; this.horned = h;
    const c = this.car; if (c.damage > this.damage + .004) { this.knocks++; this.last = c.damage - this.damage; } this.damage = c.damage;
    if (this.line && (this.line.left -= dt) <= 0) this.line = null; if (!this.line && this.queue.length) { const q = this.queue.shift()!; this.line = { ...q, left: reading(q.text), n: ++this.lines }; this.sounds.push('talk'); }
    if (this.choice && this.choice.of && (this.choice.left -= dt) <= 0) this.answer(0);
    for (const f of this.every_) f(dt); if (!this.busy && !this.over) this.script.next(); this.carry();
  }
  dispose() { this.props = []; this.rev++; this.unlay(); }

  // Words ------------------------------------------------------------------------------------------------------------------
  say(who: string, text: T3) { this.queue.push({ who, text }); }
  /** Something that cannot wait: the lines in the queue are dropped. */ shout(who: string, text: T3) { this.queue = []; this.line = null; this.say(who, text); }
  get quiet() { return !this.line && !this.queue.length; }
  *talk(who: string, ...l: T3[]): Play { for (const t of l) this.say(who, t); yield; while (!this.quiet) yield; }
  // Time -------------------------------------------------------------------------------------------------------------------
  *wait(s: number): Play { const end = this.t + s; while (this.t < end) yield; }
  /** Until it is true. False when the time ran out first. */
  *until(f: () => boolean, s = Infinity): Generator<void, boolean, void> { const end = this.t + s; while (!f()) { if (this.t >= end) return false; yield; } return true; }
  /** Runs in every frame beside the script, until the returned function is called. */
  every(f: (dt: number) => void) { this.every_.add(f); return () => { this.every_.delete(f); }; }

  // Things -----------------------------------------------------------------------------------------------------------------
  add(kind: string, x: number, y: number, h = 0, more: Partial<Prop> = {}): Prop { const p: Prop = { id: ++this.ids, kind, x, y, z: null, h, pitch: 0, roll: 0, s: 1, on: true, hits: 0, n: {}, ...more }; this.props.push(p); this.rev++; return p; }
  drop(...l: (Prop | null | undefined)[]) { this.props = this.props.filter(p => !l.includes(p)); this.rev++; }
  sound(s: string) { this.sounds.push(s); }
  /** Things that ride on the car stay on it. */
  private carry() { const c = this.car, k = Math.cos(c.heading), s = Math.sin(c.heading); for (const p of this.props) if (p.ride) { const { a, l, u } = p.ride; p.x = c.x + k * a - s * l; p.y = c.y + s * a + k * l; p.z = c.z + u - Math.sin(c.pitch) * a; p.h = c.heading; } }
  far(p: { x: number; y: number }) { return hyp(p.x - this.car.x, p.y - this.car.y); }
  /** Angle to a place, 0 = straight ahead, left is positive. */
  side(p: { x: number; y: number }) { return wrap(Math.atan2(p.y - this.car.y, p.x - this.car.x) - this.car.heading); }
  height(x: number, y: number) { const w = this.g.world; return w.overlay?.(x, y) ?? w.surface(x, y, w.terrain(x, y)).z; }
  /** Called inside the step of the car: walls stop it, cones fall over. */
  touch(c: Vehicle) {
    for (const p of this.props) {
      if (!p.on || !p.solid || p.fell !== undefined || Math.abs(p.x - c.x) + Math.abs(p.y - c.y) > 14 + p.solid.l || p.z !== null && c.z > p.z + 1.4) continue;
      if (!p.n.high && c.airborne && c.z > this.height(p.x, p.y) + (p.n.top ?? 1.2)) continue;
      const b = boxHit(c.x, c.y, c.heading, c.spec.length, c.spec.width, p.x, p.y, p.h, p.solid.l, p.solid.w); if (!b) continue;
      if (p.light) { p.fell = Math.atan2(-b.ny, -b.nx); p.hits++; this.sound('cone'); continue; }
      const v = c.hit(b.nx, b.ny, b.d + .005, c.x - b.nx * c.spec.width / 2, c.y - b.ny * c.spec.width / 2, 'vehicle'); if (v > .3) p.hits++;
    }
  }
  boxes() { return this.props.filter(p => p.on && p.solid && p.fell === undefined).map(p => ({ x: p.x, y: p.y, h: p.h, len: p.solid!.l, wid: p.solid!.w })); }

  // Places -----------------------------------------------------------------------------------------------------------------
  /** Closed ground over an empty plot, with its ramps. */
  lay(lot: Lot, ramps: Ramp[] = []) {
    const w = this.g.world; let hi = -1e9; for (let a = -lot.l / 2; a <= lot.l / 2; a += 6) for (let b = -lot.w / 2; b <= lot.w / 2; b += 6) hi = Math.max(hi, w.terrain(...out(lot, a, b)));
    this.lot = { ...lot, z: hi + .07 }; this.ramps = ramps; w.overlay = (x, y) => { const L = this.lot!, [a, b] = into(L, x, y); return Math.abs(a) > L.l / 2 || Math.abs(b) > L.w / 2 ? null : L.z + this.rise(a, b); };
    for (let a = -lot.l / 2 + 6; a < lot.l / 2; a += 11) for (let b = -lot.w / 2 + 6; b < lot.w / 2; b += 11) w.parked.keepClear(...out(lot, a, b), 8); this.rev++;
  }
  private unlay() { if (!this.lot) return; this.g.world.overlay = null; this.g.world.parked.release(); this.lot = null; }
  rise(a: number, b: number) { let z = 0; for (const r of this.ramps) { const u = (a - r.x) / r.l + .5, k = r.dir === 1 ? u : 1 - u; if (u >= 0 && u <= 1 && Math.abs(b - r.y) <= r.w / 2) z = Math.max(z, r.h * k * k * (1.6 - .6 * k)); } return z; }
  /** A point of the closed ground on the map. */
  spot(x: number, y: number, h = 0): Place { const [X, Y] = out(this.lot!, x, y); return { x: X, y: Y, h: wrap(this.lot!.h + h) }; }
  /** The car stands somewhere else after a cut, as in a film. */
  put(p: Place) { const c = this.car; c.place(p.x, p.y, p.h, this.height(p.x, p.y)); this.cuts++; this.damage = c.damage; }
  /** Another car for the player. */
  *lend(id: string, colour?: string): Play { let ok = false; void this.g.lend(id, colour).then(() => { ok = true; }, () => { ok = true; }); while (!ok) yield; this.damage = this.car.damage; }
  /** Drive there. stop = the car has to stand. */
  *goTo(p: { x: number; y: number }, name: T3, o: { r?: number; stop?: boolean; way?: boolean; post?: boolean; end?: () => boolean } = {}): Generator<void, boolean, void> {
    const r = o.r ?? 14, G = this.goal = { x: p.x, y: p.y, r, name, way: o.way ?? true, post: o.post ?? true }; let ok = true;
    while (!(this.far(p) < r && (o.stop === false || this.car.speed < .8))) { if (o.end?.()) { ok = false; break; } yield; } if (this.goal === G) this.goal = null; if (ok) this.sound('good'); return ok;
  }
  *pick(q: T3, list: T3[], s = 12): Generator<void, number, void> { this.choice = { q, list, left: s, of: s }; this.said = -1; while (this.said < 0) yield; return this.said; } private said = -1;
  answer(i: number) { if (!this.choice || i < 0 || i >= this.choice.list.length) return; this.choice = null; this.said = i; }

  // The end ----------------------------------------------------------------------------------------------------------------
  /** The last picture: the camera goes round it, the card follows. */
  *win(stars: 1 | 2 | 3, bonus: boolean, who: string, line: T3, o: { view?: View; title?: T3; hold?: number } = {}): Play {
    const c = this.car; this.goal = null; this.task = null; this.choice = null; this.view = o.view ?? { x: c.x, y: c.y, z: c.z + 1, h: c.heading, az: Math.PI - .7, el: .12, dist: 8.5, turn: .05 };
    this.sound('win'); yield* this.wait(o.hold ?? 1.1); this.snap = true; yield* this.wait(.5); this.over = { won: true, stars, bonus, who, line, title: o.title ?? this.def.name };
  }
  *lose(who: string, line: T3, view?: View): Play { const c = this.car; this.goal = null; this.choice = null; this.queue = []; this.view = view ?? { x: c.x, y: c.y, z: c.z + 1, h: c.heading, az: Math.PI + .6, el: .2, dist: 9, turn: .08 }; this.sound('bad'); yield* this.wait(.7); this.over = { won: false, stars: 0, bonus: false, who, line, title: this.def.name }; }
}

/** What the car does to a load: how hard it pulls along and across, m/s², without the noise of the road. */
export class Pull { along = 0; across = 0; jolt = 0; private v: number | null = null; step(dt: number, c: { vx: number; yaw: number }) { const a = this.v === null ? 0 : (c.vx - this.v) / Math.max(dt, 1e-3), k = 1 - Math.exp(-dt * 7), was = this.along; this.v = c.vx; this.along += (lim(a, -25, 25) - this.along) * k; this.across += (lim(c.vx * c.yaw, -25, 25) - this.across) * k; this.jolt = Math.abs(this.along - was) / Math.max(dt, 1e-3); } }
