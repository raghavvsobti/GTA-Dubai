/** The things to do in Explore Dubai in a running game: which are near, the one that is on, its route, its markers and its pay. All optional, nothing has a rule. */
import type { RoadGraph } from '../../core/graph';
import { again } from '../../core/again';
import { Store } from '../../core/store';
import type { World } from '../../core/world';
import { FunMarks, type Mark, type MarkKind } from '../../render/funMarks';
import type { Scene3 } from '../../render/scene';
import type { Hud, Lang, PlacePoint, Profile } from '../api';
import { photosIn } from '../photos';
import { nameIn, type Sight } from '../sights';
import { districtAt, districtKey, districtsOf, exploredIn, nextFirst, Surprise, XP } from './city';
import { levelFor } from '../content';
import { jobKey, Job, topPay, type Car, type Done, type Kind, type Spot } from './job';
import { REWARDS, type Reward } from './rewards';
import { fw, three } from './words';
import { cheats } from '../cheats/store';

export interface Moment { kind: 'district' | 'gift' | 'double'; title: string; line: string; /** number of the place whose picture stands for the district */ picture?: number }
export interface FunItem { id: string; kind: Kind | 'stamp' | 'goal'; /** this job pays double now */ lucky?: boolean; title: string; /** metres, in steps */ dist: number; /** the most it pays, 0 for a stamp */ pay: number; done: boolean }
export interface FunJob { kind: Kind | 'stamp'; title: string; text: string; dist: number; /** degrees to the target, 0 = ahead, clockwise */ turn: number; /** percent of coffee */ cup: number | null; stars: number | null; jolts: number }
export interface FunState { on: boolean; near: FunItem[]; job: FunJob | null; result: (Done & { kind: Kind; title: string }) | null; stamp: { n: number; name: string; count: number; of: number; reward: Reward | null } | null; moment: Moment | null }
export interface FunApi {
  readonly state: Store<FunState>;
  /** Starts a thing to do with a route line: a spot id, or sight:n. */ start(id: string): void;
  /** Leaves the job. Costs nothing. */ leave(): void; dismiss(): void;
  /** Points of the things to do, for the big map. */ pins(): { id: string; kind: Kind; x: number; y: number; title: string }[];
}
export interface FunHost {
  profile(): Store<Profile>; hud: Hud; lang(): Lang; graph(): RoadGraph; scene(): Scene3; world(): World; sights(): Sight[]; reduced(): boolean;
  /** turn by turn guidance to a place with signs and voice, null = none. Called when the goal changes. */ guide(to: PlacePoint | null): void; /** a route is shown now */ guiding(): boolean;
  note(text: string, seconds: number): void; /** district at a point, english name */ district(x: number, y: number): string; districtName(n: string): string; chime(good: boolean): void; stampSound(): void; jolt(): void;
}
const EMPTY: FunState = { on: false, near: [], job: null, result: null, stamp: null, moment: null };
/** Spots that get a marker in the street: this near, this many. */
const SHOW = 450, MARKS = 7;

export class Fun implements FunApi {
  state = new Store<FunState>(EMPTY);
  private spots: Spot[] = []; private loading = false; private marks: FunMarks | null = null;
  private job: Job | null = null; /** a place of the book that the player drives to */ private sight: Sight | null = null;
  /** jobs that begin by themselves when the car stops there */ private waiting = new Map<string, Job>(); /** spots the car has to leave first */ private shut: Set<string> | null = null;
  private car: Car = { x: 0, y: 0, h: 0, v: 0, yaw: 0, len: 4.5, wid: 1.8, limit: 0 };
  private routeT = 0; private uiT = 0; private shown = ''; private on = false; private damage = 0; private jolts = 0;
  private result: FunState['result'] = null; private resultT = 0; private stamp: FunState['stamp'] = null; private stampT = 0;
  private surprise = new Surprise(); private lucky = ''; private moment: Moment | null = null; private momentT = 0; private here = ''; private hereT = 0; private cityT = 0;
  constructor(private h: FunHost) {}

  /** Money and experience go to the one profile of the player: cars, homes and going out are bought with them. */
  private earn(money: number, xp: number, key?: string) {
    const p = this.h.profile(), v = p.value, all = v.xp + (cheats.used ? 0 : xp);
    p.patch({ money: v.money + money, xp: all, level: Math.max(v.level, levelFor(all)), discovered: !key || v.discovered.includes(key) ? v.discovered : [...v.discovered, key], updated: new Date().toISOString() });
  }
  private show(m: Moment) { this.moment = m; this.momentT = 7; this.h.chime(true); this.uiT = 0; }
  /** A district counts as explored after a short time in it. Now and then something nice happens. */
  private city(dt: number) {
    const L = this.h.lang(), c = this.car;
    if (this.moment && (this.momentT -= dt) <= 0) { this.moment = null; this.uiT = 0; }
    if ((this.cityT += dt) >= 1) {
      const t = this.cityT; this.cityT = 0; const d = districtAt(this.h.sights(), c.x, c.y) || this.h.district(c.x, c.y); if (d !== this.here) { this.here = d; this.hereT = 0; } this.hereT += t;
      const all = districtsOf(this.h.sights()), info = all.get(d), seen = exploredIn(this.h.profile().value.discovered);
      if (info && this.hereT >= 6 && !seen.has(d) && !this.moment) {
        this.earn(0, XP.district, districtKey(d));
        this.show({ kind: 'district', title: fw('d_new', L, { n: this.h.districtName(d) }), line: fw('d_count', L, { k: [...all.keys()].filter(n => n === d || seen.has(n)).length, n: all.size, p: info.places.length }), picture: info.picture });
      }
    }
    const g = !this.moment && !this.result && !this.stamp ? this.surprise.step(dt) : null; if (!g) return;
    if (g.kind === 'gift') { this.earn(g.aed, 0); this.show({ kind: 'gift', title: fw('earned', L, { n: g.aed }), line: fw(`gift_${g.who as 0 | 1 | 2}`, L) }); return; }
    const s = this.spots.filter(q => !this.done(q.id) && q.id !== this.job?.spot.id).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
    if (s) { this.lucky = s.id; this.show({ kind: 'double', title: fw('double', L), line: this.title(s) }); }
  }

  private async load() { if (this.loading || this.spots.length) return; this.loading = true; this.spots = (await again(() => import('./spots.json'))).default as unknown as Spot[]; this.loading = false; this.uiT = 0; }
  private done(id: string) { return this.h.profile().value.discovered.includes(jobKey(id)); }
  private title(s: Spot) { const L = this.h.lang(), t = s.to.at(-1); return t ? `${fw(`k_${s.k}`, L)} ${fw('to', L, { n: three([t[2], t[3], t[4]], L) })}` : `${fw(`k_${s.k}`, L)} ${fw('at', L, { n: three(s.at, L) })}`; }

  /** One frame of a running drive. on = Explore Dubai itself, not the story. */
  step(dt: number, c: { x: number; y: number; heading: number; vx: number; yaw: number; damage: number; spec: { length: number; width: number } }, limit: number, on: boolean) {
    if (this.stamp && (this.stampT -= dt) <= 0) { this.stamp = null; this.uiT = 0; }
    this.on = on; if (!on) { this.publish(dt); return; } void this.load();
    Object.assign(this.car, { x: c.x, y: c.y, h: c.heading, v: c.vx, yaw: c.yaw, len: c.spec.length, wid: c.spec.width, limit });
    if (this.result && (this.resultT -= dt) <= 0) { this.result = null; this.uiT = 0; }
    if (!this.spots.length) return;
    const near = (s: { x: number; y: number }, m: number) => Math.hypot(s.x - c.x, s.y - c.y) < m;
    this.shut ??= new Set(this.spots.filter(s => near(s, 30)).map(s => s.id));
    for (const id of this.shut) { const s = this.spots.find(q => q.id === id); if (!s || !near(s, 35)) this.shut.delete(id); }
    const j = this.job;
    if (c.damage > this.damage + .005) { j?.bump(); this.surprise.crash(); } this.damage = c.damage;
    if (j) {
      const e = j.step(dt, this.car);
      if (j.ride.jolts > this.jolts && j.phase === 'carry' && j.spot.k !== 'parcel') this.h.jolt(); this.jolts = j.ride.jolts;
      if (e) this.event(j, e.t === 'done' ? e.result : null, e.t);
    } else if (!this.sight) {
      // Whoever stops at a spot, or parks in a marked bay, has begun it: no list is needed.
      for (const s of this.spots) {
        if (!near(s, 30) || this.shut.has(s.id)) { this.waiting.delete(s.id); continue; }
        let w = this.waiting.get(s.id); if (!w) this.waiting.set(s.id, w = new Job(s, this.done(s.id)));
        const e = w.step(dt, this.car); if (e) { this.job = w; this.waiting.clear(); this.jolts = 0; this.event(w, e.t === 'done' ? e.result : null, e.t); break; }
      }
    }
    if (this.sight || this.job) this.again(dt);
    this.city(dt); this.draw(dt); this.publish(dt);
  }
  private event(j: Job, result: Done | null, t: string) {
    const L = this.h.lang(), k = j.spot.k;
    if (t === 'loaded') { this.h.chime(true); this.h.note(fw(`l_${k as 'fare'}`, L), 4); }
    else if (t === 'leg') { this.h.chime(true); this.h.note(fw('leg', L), 4); }
    else if (t === 'spilt') { this.h.chime(false); this.h.note(fw('spilt', L), 7); this.end1(); return; }
    else if (result) {
      if (this.lucky === j.spot.id) { this.lucky = ''; result = { ...result, pay: result.pay * 2 }; }
      this.earn(result.pay, result.again ? XP.job / 4 : XP.job, jobKey(j.spot.id));
      this.result = { ...result, kind: k, title: this.title(j.spot) }; this.resultT = 9; this.h.chime(true); this.end1(); return;
    }
    this.routeT = 4; this.uiT = 0; this.lead();
  }
  /** The job is over, left or finished. The spot it began at and the one the car stands on wait until the car has been away. */
  private end1() { this.job = null; this.sight = null; this.shut = null; this.waiting.clear(); this.h.guide(null); this.h.hud.parking = null; this.uiT = 0; }

  /** Tells the guidance of the game where to go now. */
  private lead() {
    const t = this.target(), j = this.job; if (!t) return; const L = this.h.lang(), to = j && j.phase !== 'go' && j.spot.k !== 'park' ? j.spot.to[j.leg] : null;
    this.h.guide({ name: to ? three([to[2], to[3], to[4]], L) : j ? three(j.spot.at, L) : nameIn(this.sight!, L), x: t.x, y: t.y, kind: 'point' });
  }
  private target(): { x: number; y: number } | null { return this.job?.target ?? (this.sight ? { x: this.sight.ax, y: this.sight.ay } : null); }
  /** The guidance ends when the car arrives. Who drives on past a goal that is still open is shown the way again. */
  private again(dt: number) {
    const t = this.target(); if (!t || (this.routeT -= dt) > 0) return; this.routeT = 4; if (!this.h.guiding() && Math.hypot(t.x - this.car.x, t.y - this.car.y) > 60) this.lead();
  }

  start(id: string) {
    if (!this.on) return; this.result = null; this.end1(); this.jolts = 0;
    if (id.startsWith('district:')) { const d = id.slice(9), p = this.car; this.sight = this.h.sights().filter(s => s.district === d).sort((a, b) => Math.hypot(a.ax - p.x, a.ay - p.y) - Math.hypot(b.ax - p.x, b.ay - p.y))[0] ?? null; }
    else if (id.startsWith('sight:')) this.sight = this.h.sights().find(s => s.n === +id.slice(6)) ?? null;
    else { const s = this.spots.find(q => q.id === id); if (s) this.job = new Job(s, this.done(s.id)); }
    this.routeT = 4; this.lead(); this.publish(1);
  }
  leave() { this.end1(); this.publish(1); }
  dismiss() { this.result = null; this.stamp = null; this.moment = null; this.publish(1); }
  pins() { return this.on ? this.spots.map(s => ({ id: s.id, kind: s.k, x: s.x, y: s.y, title: this.title(s) })) : []; }

  /** A photo of one of the 99 places was taken: its stamp goes into the book. fresh = the first of this place. */
  stamped(n: number, fresh: boolean) {
    if (!fresh) return; const s = this.h.sights().find(q => q.n === n); if (!s) return; const count = photosIn(this.h.profile().value.discovered).size;
    this.stamp = { n, name: nameIn(s, this.h.lang()), count, of: 99, reward: REWARDS.find(r => r.at === count) ?? null }; this.stampT = 6; this.earn(0, XP.stamp); if (this.sight?.n === n) this.end1(); this.h.stampSound(); this.publish(1);
  }

  /** Where the person, the parcels or the cup of a spot stand: on the pavement to the right of the road, when the streets are loaded. */
  private beside(x: number, y: number): [number, number] {
    const w = this.h.world(); let best: { e: ReturnType<World['edgesNear']>[number]; s: number; lat: number; d: number } | null = null;
    for (const e of w.edgesNear(x, y)) { const p = w.project(e, x, y), d = Math.abs(p.lat) + p.over; if (!best || d < best.d) best = { e, s: p.s, lat: p.lat, d }; }
    if (!best || best.d > 14) return [x, y]; const q = w.at(best.e, 1, best.s, best.e.hw + 1.3); return [q.x, q.y];
  }
  private draw(dt: number) {
    const c = this.car, j = this.job, list: Mark[] = [];
    const add = (id: string, kind: MarkKind, x: number, y: number, active: boolean, s?: Spot) => { const [px, py] = kind === 'park' ? [x, y] : this.beside(x, y); list.push({ id, kind, x, y, px, py, h: s?.h ?? 0, active, w: s?.w, l: s?.l }); };
    if (j) { if (j.spot.k === 'park') add(j.spot.id, 'park', j.spot.x, j.spot.y, true, j.spot); else if (j.phase === 'go') add(j.spot.id, j.spot.k, j.spot.x, j.spot.y, true, j.spot); else add('goal', 'goal', j.target.x, j.target.y, true); }
    else if (this.sight) add('goal', 'stamp', this.sight.ax, this.sight.ay, true);
    for (const { s } of this.spots.map(s => ({ s, d: Math.hypot(s.x - c.x, s.y - c.y) })).filter(q => q.d < SHOW && q.s.id !== j?.spot.id).sort((a, b) => a.d - b.d).slice(0, j ? 2 : MARKS)) add(s.id, s.k, s.x, s.y, false, s);
    const w = this.h.world(); (this.marks ??= new FunMarks(this.h.scene())).update(list, c, (x, y) => w.edgesNear(x, y).length ? w.surface(x, y, w.terrain(x, y)).z : null, dt, this.h.reduced());
  }

  /** The small map and the parking panel. */
  private drew = false; fill() {
    const h = this.h.hud, j = this.job; if (!this.on) { /* points of another mode stay */ if (this.drew) { h.marks = undefined; this.drew = false; } return; } if (j?.spot.k === 'park') h.parking = j.bay;
    const t = this.target(), l: NonNullable<Hud['marks']> = []; for (const s of this.spots) if (Math.abs(s.x - h.x) < 900 && Math.abs(s.y - h.y) < 900 && s.id !== j?.spot.id) l.push({ x: s.x, y: s.y, kind: s.k, active: false });
    if (t) l.push({ x: t.x, y: t.y, kind: j && j.phase === 'go' ? j.spot.k : this.sight ? 'stamp' : j?.spot.k === 'park' ? 'park' : 'goal', active: true }); h.marks = l; this.drew = true;
  }

  private list(): FunItem[] {
    const c = this.car, L = this.h.lang(), round = (d: number) => Math.round(d / 10) * 10, far = (x: number, y: number) => Math.hypot(x - c.x, y - c.y), v = this.h.profile().value;
    const jobs = this.spots.map(s => ({ s, d: far(s.x, s.y) })).filter(q => q.d < 6000).sort((a, b) => a.d - b.d);
    const item = ({ s, d }: { s: Spot; d: number }): FunItem => ({ id: s.id, kind: s.k, title: this.title(s), dist: round(d), pay: topPay(s) * (s.id === this.lucky ? 2 : 1), done: this.done(s.id), lucky: s.id === this.lucky || undefined });
    const sights = this.h.sights(), have = photosIn(v.discovered), sight = sights.filter(s => !have.has(s.n)).map(s => ({ s, d: far(s.ax, s.ay) })).sort((a, b) => a.d - b.d)[0];
    const seen = exploredIn(v.discovered), town = sights.filter(s => s.district && !seen.has(s.district) && s.district !== this.here).map(s => ({ s, d: far(s.ax, s.ay) })).sort((a, b) => a.d - b.d)[0];
    const lucky = jobs.find(q => q.s.id === this.lucky), open = lucky ?? jobs.find(q => !this.done(q.s.id));
    const job = open && item(open), stamp: FunItem | undefined = sight && sight.d < 8000 ? { id: `sight:${sight.s.n}`, kind: 'stamp', title: `${fw('k_stamp', L)}: ${nameIn(sight.s, L)}`, dist: round(sight.d), pay: 0, done: false } : undefined;
    const area: FunItem | undefined = town && town.d < 12000 ? { id: districtKey(town.s.district), kind: 'goal', title: fw('d_go', L, { n: this.h.districtName(town.s.district) }), dist: round(town.d), pay: 0, done: false } : undefined;
    // The next goal first, a different sort after each one done. Below it the nearest job of every kind, then whatever is nearest.
    const goals = lucky ? [job!, ...[stamp, area].filter(q => !!q)] : nextFirst(v.discovered.filter(k => /^(job|photo|district):/.test(k)).length, [job, stamp, area]);
    const first = (['fare', 'parcel', 'park', 'cup'] as const).map(k => jobs.find(q => q.s.k === k)).filter(q => !!q), rest = jobs.filter(q => !first.includes(q)).slice(0, 3);
    return [...goals, ...[...first, ...rest].filter(q => q.s.id !== job?.id).map(item)];
  }
  private view(): FunJob | null {
    const j = this.job, s = this.sight, t = this.target(), c = this.car, L = this.h.lang(); if (!t) return null;
    const d = Math.hypot(t.x - c.x, t.y - c.y), a = c.h - Math.atan2(t.y - c.y, t.x - c.x), base = { dist: d < 100 ? Math.round(d / 5) * 5 : Math.round(d / 10) * 10, turn: Math.round(Math.atan2(Math.sin(a), Math.cos(a)) * 180 / Math.PI / 15) * 15 };
    if (s) return { ...base, kind: 'stamp', title: nameIn(s, L), text: fw('go_stamp', L), cup: null, stars: null, jolts: 0 };
    const k = j!.spot.k, go = j!.phase === 'go', to = go ? null : j!.spot.to[j!.leg];
    return { ...base, kind: k, title: this.title(j!.spot), text: go ? j!.spot.shop ? fw('go_cafe', L, { n: three(j!.spot.at, L) }) : fw(`go_${k}`, L) : fw(`c_${k as 'fare'}`, L, { n: three([to![2], to![3], to![4]], L) }), cup: k === 'cup' && !go ? Math.round(j!.ride.cup) : null, stars: k === 'fare' && !go ? j!.ride.stars() : null, jolts: go ? 0 : j!.ride.jolts };
  }
  private publish(dt: number) {
    if ((this.uiT -= dt) > 0) return; this.uiT = .2;
    const v: FunState = { on: this.on, near: this.on && !this.job && !this.sight ? this.list() : [], job: this.on ? this.view() : null, result: this.on ? this.result : null, stamp: this.stamp, moment: this.on ? this.moment : null }, k = JSON.stringify(v);
    if (k !== this.shown) { this.shown = k; this.state.set(v); }
  }
  /** The drive is over. */ end() { this.marks?.dispose(); this.marks = null; if (this.job || this.sight) this.h.guide(null); this.job = null; this.sight = null; this.shut = null; this.waiting.clear(); this.result = null; this.stamp = null; this.moment = null; this.here = ''; this.on = false; this.damage = 0; this.h.hud.marks = undefined; this.shown = ''; this.uiT = 0; this.state.set(EMPTY); }
}
