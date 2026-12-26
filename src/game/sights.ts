import type { Vector3 } from 'three';
import { Store } from '../core/store';
import { inside } from '../core/vehicle';
import type { World } from '../core/world';
import type { Scene3 } from '../render/scene';
import type { Hud, Lang, Mission, PlacePoint, Profile } from './api';
import { levelFor } from './content';
import { norm } from './places';
import { AWARDS, inLang, SAY, TOURS, tourMissions, type Award } from './sightsText';

export type SightTag = 'towers' | 'old' | 'beach' | 'park' | 'mall' | 'museum' | 'nature';
export type SightStatus = 'open' | 'closed' | 'moved' | 'unverified';
/** A row of public/world/sights.json, written by pipeline/12_sights.py. */
export interface Sight {
  n: number; id: string; group: string; name: string; ar: string; hi: string; kind: string; tags: SightTag[]; district: string;
  /** middle of the place */ x: number; y: number; /** height and half width, metres */ h: number; r: number;
  /** where a drive to the place ends, on a public road, and the metres from there on foot */ ax: number; ay: number; walk: number;
  /** building it is in, in three languages */ inside?: [en: string, ar: string, hi: string]; model: string | null;
  status: SightStatus; /** day we checked the state, '' if nobody did */ checked: string; /** latest date the source names: a day, a month or a year, or '' */ dated: string; status_src: string; src: string;
  /** what you see, in one sentence. English first, then Arabic and Hindi when they are there */ look: string[];
}
export interface SightsFile { total: number; /** numbers without a row yet */ missing: number[]; places: Sight[] }
export interface SightsApi {
  readonly list: Store<Sight[]>; /** numbers in the list of places, finished or not */ readonly total: number;
  /** the place that the camera circles now */ readonly view: Store<{ n: number; ready: boolean; night: boolean; failed?: boolean } | null>;
  /** Shows a place in the real 3D scene, or goes back to the menu scene with null. Works while no drive is running. */ show(n: number | null, night?: boolean): Promise<void>;
  canShow(): boolean; /** where distances are measured from: the car, or home */ from(): { x: number; y: number };
}

/** Entry of a seen place in profile.discovered. That list merges between devices as a union. */
export const seenKey = (n: number) => `sight:${n}`;
export const seenIn = (discovered: string[]) => new Set(discovered.filter(k => k.startsWith('sight:')).map(k => +k.slice(6)));
export const nameIn = (s: Pick<Sight, 'name' | 'ar' | 'hi'>, l: Lang) => l === 'ar' && s.ar || l === 'hi' && s.hi || s.name;
/** End of a drive to a place. */
export const endPoint = (s: Sight): PlacePoint => ({ name: s.name, ar: s.ar || undefined, hi: s.hi || undefined, x: s.ax, y: s.ay, kind: s.kind, district: s.district } as PlacePoint);
/** People often leave out the dot below a Hindi letter and write one nasal sign for the other. */
export const fold = (s: string) => norm(s).replace(/\u093c/g, '').replace(/\u0901/g, '\u0902');
export function findSights(list: Sight[], q: string): Sight[] {
  const k = fold(q); if (!k) return list; const w = k.split(' '); return list.filter(s => { if (String(s.n) === k) return true; const t = ` ${fold(s.name)} | ${fold(s.ar)} | ${fold(s.hi)} | ${fold(s.district)} `; return w.every(z => t.includes(' ' + z) || z.length > 3 && t.includes(z)); });
}
/** Metres to the edge of a place or to its arrival point, whichever is nearer. */
export const gap = (s: Sight, x: number, y: number) => Math.min(Math.max(0, Math.hypot(s.x - x, s.y - y) - s.r), Math.hypot(s.ax - x, s.ay - y));
/** How far away a place still counts when you drive by: 150 m for a small house, 800 m for a tall tower. */
export const sightRange = (s: Sight) => Math.max(150, Math.min(800, 90 + s.h * 1.2));

/** Is there a line of sight from a point to the upper half of a place? Buildings on the way block it, except those of the place itself. */
export function clearView(w: Pick<World, 'terrain' | 'buildingsNear'>, x: number, y: number, eye: number, s: Pick<Sight, 'x' | 'y' | 'h' | 'r'>, part = .8): boolean {
  const D = Math.hypot(s.x - x, s.y - y), end = D - Math.max(30, s.r * 1.1); if (end < 12) return true; const top = w.terrain(s.x, s.y) + s.h * part;
  for (let d = 10; d < end; d += 10) { const k = d / D, X = x + (s.x - x) * k, Y = y + (s.y - y) * k, z = eye + (top - eye) * k, g = w.terrain(X, Y); for (const { t, b } of w.buildingsNear(X, Y)) { const u = X - t.ox, v = Y - t.oy; if (z < g + b.h && u > b.minx && u < b.maxx && v > b.miny && v < b.maxy && inside(b.rings[0], u, v)) return false; } } return true;
}

export interface Mark { id: string; x: number; y: number; rot: number; size?: number[]; height?: number; /** a field, a track or a ring of houses: the outline is no solid block */ open?: boolean }
type Ground = Pick<World, 'terrain' | 'buildingsNear'>;
/** The map buildings plus the landmark models, which stand in none of the map tiles. Models narrow towards the top, so their boxes are a little smaller than their outline. The place itself never hides itself. */
export class Blocks {
  private box: { id: string; x: number; y: number; far: number; it: ReturnType<World['buildingsNear']>[number] }[] = [];
  constructor(marks: Mark[]) {
    for (const m of marks) { if (!m.size || !m.height) continue; const [l, w = l] = m.size; if (m.open) continue; const a = m.rot * Math.PI / 180, c = Math.cos(a) * .4, q = Math.sin(a) * .4, ring = new Float32Array([[-l, -w], [l, -w], [l, w], [-l, w]].flatMap(([u, v]) => [u * c - v * q, u * q + v * c])), X = ring.filter((_, i) => !(i & 1)), Y = ring.filter((_, i) => i & 1);
      this.box.push({ id: m.id, x: m.x, y: m.y, far: Math.hypot(l, w) / 2 + 8, it: { t: { ox: m.x, oy: m.y }, b: { h: m.height * .9, minx: Math.min(...X), maxx: Math.max(...X), miny: Math.min(...Y), maxy: Math.max(...Y), rings: [ring] } } as never }); }
  }
  ground(w: Ground, s: Pick<Sight, 'x' | 'y' | 'r' | 'model'>, reach: number): Ground {
    const near = this.box.filter(b => b.id !== s.model && Math.hypot(b.x - s.x, b.y - s.y) < reach + b.far && Math.hypot(b.x - s.x, b.y - s.y) > s.r * .9); if (!near.length) return w;
    return { terrain: (x, y) => w.terrain(x, y), buildingsNear: (x, y) => { const l = near.filter(b => Math.abs(b.x - x) < b.far && Math.abs(b.y - y) < b.far); return l.length ? [...w.buildingsNear(x, y), ...l.map(b => b.it)] : w.buildingsNear(x, y); } };
  }
}

/** What the rule needs to know about the car. cls and lane come from the road under it, null beside the roads. */
export interface Passer { x: number; y: number; z: number; heading: number; /** m/s */ v: number; /** km/h, 0 when unknown */ limit: number; road: { cls: number; lane: number } | null }
export const RULE = { /** seconds the car stands */ stop: 3, /** metres to the place when you stop */ near: 250, /** seconds the place is in view while you pass */ pass: 2.5, /** km/h over the limit that still count as normal */ over: 3, /** km/h under which nothing counts as passing */ slow: 8, /** metres driven before anything counts */ first: 150, /** half of the view ahead, radians */ view: 1.2, /** metres: this close, the houses of an old quarter hide nothing */ beside: 40 };

/** Decides when a place counts as seen. Two ways: stop near it where stopping is allowed, or pass it within its range, ahead of you, with a clear view, at or under the limit.
 *  Speed never helps: above the limit the time in view starts again. */
export class SightRule {
  private held = new Map<number, number>(); private still = 0; private acc = 0; private driven = 0;
  constructor(private list: Sight[], private blocks = new Blocks([])) {}
  reset() { this.held.clear(); this.still = this.acc = this.driven = 0; }
  /** Side streets and car parks are fine for a stop. The lanes of a main road are not, and a highway never is. */
  static mayStop(c: Passer) { return !c.road || c.road.cls >= 4 || c.road.cls >= 2 && c.road.lane < 0; }
  step(dt: number, c: Passer, seen: Set<number>, w: Pick<World, 'terrain' | 'buildingsNear'> | null): Sight[] {
    const v = Math.abs(c.v); this.driven += v * dt; this.still = v < .3 ? this.still + dt : 0; if ((this.acc += dt) < .4) return []; const t = this.acc; this.acc = 0; if (this.driven < RULE.first) return [];
    const out: Sight[] = [], stop = this.still >= RULE.stop && SightRule.mayStop(c), kmh = v * 3.6, calm = kmh >= RULE.slow && c.v > 0 && (!c.limit || kmh <= c.limit + RULE.over);
    for (const s of this.list) {
      if (seen.has(s.n) || Math.abs(s.x - c.x) > 6000 || Math.abs(s.y - c.y) > 6000) continue; const d = gap(s, c.x, c.y);
      if (stop && d < RULE.near) { out.push(s); continue; }
      const a = Math.atan2(s.y - c.y, s.x - c.x) - c.heading, by = calm && (d < RULE.beside || d < sightRange(s) && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < RULE.view && (!w || clearView(this.blocks.ground(w, s, sightRange(s) + s.r), c.x, c.y, c.z + 1.4, s))); if (!by) { this.held.delete(s.n); continue; }
      const q = (this.held.get(s.n) ?? 0) + t; if (q < RULE.pass) this.held.set(s.n, q); else { this.held.delete(s.n); out.push(s); }
    }
    return out;
  }
  /** The end of a drive to a place counts at once. */
  arrived(x: number, y: number, seen: Set<number>) { return this.list.filter(s => !seen.has(s.n) && gap(s, x, y) < 60); }
}

export const awardDone = (a: Award, seen: Set<number>) => a.of ? a.of.every(n => seen.has(n)) : seen.size >= a.any!;
export const awardCount = (a: Award, seen: Set<number>): [number, number] => a.of ? [a.of.filter(n => seen.has(n)).length, a.of.length] : [Math.min(seen.size, a.any!), a.any!];

/** A camera on a slow arc around a place. It looks for the widest arc without a building in the way, on the side of the road if there is a choice. */
export class ArcCamera {
  private az = 0; private el = .3; private dist = 100; private half = Math.PI; private t = 0; private hand = 0; private turn = 0; private lift = 0; private zoom = 1; private asp = 0;
  constructor(readonly s: Sight) {}
  /** aspect = width / height of the picture, fov in degrees from top to bottom */
  aim(w: Pick<World, 'terrain' | 'buildingsNear'>, aspect: number, fov: number) {
    const s = this.s, t = Math.tan(fov * Math.PI / 360), h = t * Math.min(1.6, aspect), v = t * .64; this.asp = aspect; this.dist = Math.max(45, Math.min(1500, Math.max(s.h * .62 / v, s.r * 1.05 / h) + s.r * .35)); const home = Math.atan2(s.ay - s.y, s.ax - s.x), N = 36;
    for (this.el = s.h > 120 ? .16 : s.h > 40 ? .28 : .42; ; this.el += .12) {
      const ok = Array.from({ length: N }, (_, i) => this.free(w, i / N * Math.PI * 2)); if (ok.every(Boolean)) { this.az = home; this.half = Math.PI; break; }
      let best = 0, mid = 0, bd = 9; for (let i = 0; i < N; i++) { if (!ok[i] || ok[(i + N - 1) % N]) continue; let n = 0; while (ok[(i + n) % N]) n++; const m = (i + (n - 1) / 2) / N * Math.PI * 2, d = Math.abs(Math.atan2(Math.sin(m - home), Math.cos(m - home))); if (n > best + 2 || n > best - 3 && d < bd && n > 5) { best = n; mid = m; bd = d; } }
      if (best * 10 >= 110 || this.el > 1) { this.az = best ? mid : home; this.half = Math.max(.15, (best - 2) / N * Math.PI); break; }
    }
    this.t = 0; this.turn = this.lift = this.hand = 0; this.zoom = 1;
  }
  private free(w: Pick<World, 'terrain' | 'buildingsNear'>, a: number) { const s = this.s, c = this.dist * Math.cos(this.el), x = s.x + Math.cos(a) * c, y = s.y + Math.sin(a) * c, z = this.floor(w, x, y, this.dist * Math.sin(this.el)); for (const { t, b } of w.buildingsNear(x, y)) { const u = x - t.ox, v = y - t.oy; if (z < w.terrain(x, y) + b.h + 4 && u > b.minx - 4 && u < b.maxx + 4 && v > b.miny - 4 && v < b.maxy + 4) return false; } return clearView(w, x, y, z, s, .45); }
  private floor(w: Pick<World, 'terrain'>, x: number, y: number, up: number) { return Math.max(w.terrain(this.s.x, this.s.y) + this.s.h * .3 + up, w.terrain(x, y) + 2.2); }
  orbit(dx: number, dy: number, zoom = 0) { this.hand = 8; this.turn -= dx * .005; this.lift += dy * .004; this.zoom = Math.max(.45, Math.min(2.2, this.zoom * Math.pow(.9, zoom))); }
  get aspect() { return this.asp; }
  /** Next position and target, map metres. still = no movement of its own. */
  step(dt: number, w: Pick<World, 'terrain'>, still = false): { x: number; y: number; z: number; tx: number; ty: number; tz: number } {
    const s = this.s; if (this.hand > 0) this.hand -= dt; else if (!still) this.t += dt * .07 * Math.min(1, -this.hand + .2); if (this.hand <= 0 && this.hand > -1) this.hand -= dt;
    const own = this.half >= Math.PI ? this.t : this.half * Math.sin(this.t / this.half), a = this.az + own + this.turn, el = Math.max(.03, Math.min(1.45, this.el + this.lift)), d = this.dist * this.zoom, c = d * Math.cos(el), x = s.x + Math.cos(a) * c, y = s.y + Math.sin(a) * c;
    return { x, y, z: this.floor(w, x, y, d * Math.sin(el)), tx: s.x, ty: s.y, tz: w.terrain(s.x, s.y) + s.h * (s.h > 40 ? .46 : .3) };
  }
}

/** What the book of places needs from the game around it. */
export interface SightHost {
  profile(): Store<Profile>; hud: Hud; lang(): Lang; scene(): Scene3; /** the car while a drive runs, else null */ car(): { x: number; y: number } | null; home(): { x: number; y: number }; /** true in a drive where nothing is won: a place is written into the book, without XP, money or an award */ plain?(): boolean;
  note(text: string, seconds: number): void; /** a line of the tour guide: shown and spoken */ guide(text: string): void;
  /** Moves the streets to a point and waits for them. */ visit(x: number, y: number): Promise<void>; /** Gives the scene back to the menu. */ leave(): void; sky(hour: number): void;
}

/** Everything the game does with the 99 places: the data, what the player has seen, the rewards, the tours and the camera of the Places screen. */
export class SightBook implements SightsApi {
  list = new Store<Sight[]>([]); view = new Store<{ n: number; ready: boolean; night: boolean; failed?: boolean } | null>(null); total = 99;
  private rule = new SightRule([]); private blocks = new Blocks([]); private arc: ArcCamera | null = null; private run = 0; private tour: { stops: Sight[]; said: Set<number>; say: (typeof TOURS)[number]['say'] } | null = null; private wait: string[] = []; private waitT = 0; private P: Vector3 | null = null; private Q: Vector3 | null = null;
  constructor(private h: SightHost) {}
  /** Takes the file and returns the tours that its places allow. */
  load(f: SightsFile, marks: Mark[] = []): Mission[] { this.total = f.total; this.list.set(f.places); this.blocks = new Blocks(marks); this.rule = new SightRule(f.places, this.blocks); return tourMissions(n => { const s = this.at(n); return s ? endPoint(s) : null; }); }
  at(n: number) { return this.list.value.find(s => s.n === n) ?? null; }
  from() { return this.h.car() ?? this.h.home(); }
  /** Is this point at one of the places? Then the book tells about it. */
  covers(p: { x: number; y: number }) { return this.list.value.some(s => gap(s, p.x, p.y) < 200); }

  private memo: { of: string[]; set: Set<number> } = { of: [], set: new Set() };
  private seen() { const of = this.h.profile().value.discovered; if (this.memo.of !== of) this.memo = { of, set: seenIn(of) }; return this.memo.set; }

  // On the road
  begin(mission: string | null) { this.rule.reset(); this.wait = []; const t = TOURS.find(q => q.id === mission), stops = t?.stops.map(n => this.at(n)); this.tour = t && stops!.every(Boolean) ? { stops: stops as Sight[], said: new Set(), say: t.say } : null; }
  drive(dt: number, c: Passer) {
    const seen = this.seen(); this.mark(this.rule.step(dt, c, seen, this.h.scene().world), seen); if (this.tour) this.guide(c); if (this.wait.length && (this.waitT -= dt) <= 0) { this.h.note(this.wait.shift()!, 6); this.waitT = 6; }
  }
  arrived(x: number, y: number) { const seen = this.seen(); if (this.tour) this.guide({ x, y }); this.mark(this.rule.arrived(x, y, seen), seen); }
  private mark(l: Sight[], had: Set<number>) {
    if (!l.length) return; const seen = new Set(had), p = this.h.profile().value, L = this.h.lang(), now = new Date().toISOString(), before = this.wait.length; for (const s of l) { seen.add(s.n); this.wait.push(inLang(SAY.seen, L, { n: nameIn(s, L), i: seen.size, of: this.total })); }
    const plain = !!this.h.plain?.(), won = plain ? [] : AWARDS.filter(a => !p.achievements[a.name.en] && awardDone(a, seen)); for (const a of won) this.wait.push(inLang(SAY.award, L, { n: a.name[L], m: a.money.toLocaleString('en') })); if (!before) this.waitT = 0;
    const xp = p.xp + (plain ? 0 : l.length * 15) + won.reduce((n, a) => n + a.xp, 0); this.h.profile().patch({ discovered: [...new Set([...p.discovered, ...l.map(s => seenKey(s.n))])], ...(won.length ? { achievements: { ...p.achievements, ...Object.fromEntries(won.map(a => [a.name.en, now])) }, money: p.money + won.reduce((n, a) => n + a.money, 0) } : {}), xp, level: Math.max(p.level, levelFor(xp)), updated: now });
  }
  private guide(c: { x: number; y: number }) {
    const t = this.tour!, L = this.h.lang(), i = t.stops.findIndex((s, k) => !t.said.has(k) && (Math.hypot(s.ax - c.x, s.ay - c.y) < 140 || gap(s, c.x, c.y) < 40)); if (i >= 0) { t.said.add(i); this.h.guide(t.say[i][L]); }
    const next = t.stops.findIndex((_, k) => !t.said.has(k)); if (next >= 0) this.h.hud.objective = inLang(SAY.stop, L, { n: nameIn(t.stops[next], L), i: next + 1, of: t.stops.length });
  }

  // On the Places screen
  canShow() { return !this.h.car(); }
  async show(n: number | null, night = false) {
    const id = ++this.run, s = n === null ? null : this.at(n), v = this.view.value;
    if (!s || !this.canShow()) { if (v) { this.arc = null; this.view.set(null); if (this.canShow()) this.h.leave(); } return; }
    if (v?.n === n && v.ready) { this.h.sky(night ? 20 : 16); this.view.set({ ...v, night }); return; }
    this.arc = null; this.view.set({ n: s.n, ready: false, night }); this.h.sky(night ? 20 : 16);
    try { await this.h.visit(s.x, s.y); if (id !== this.run) return; this.arc = new ArcCamera(s); this.view.set({ n: s.n, ready: true, night }); } catch (e) { console.warn('place view', e); if (id === this.run) this.view.set({ n: s.n, ready: false, night, failed: true }); }
  }
  orbit(dx: number, dy: number, zoom = 0) { this.arc?.orbit(dx, dy, zoom); }
  /** One frame of the place view. Returns false when the menu scene has the camera. */
  frame(dt: number, still: boolean): boolean {
    if (!this.view.value) return false; const S = this.h.scene(), s = this.at(this.view.value.n)!, c = S.camera; S.update(s.x, s.y, 0, 0, dt); if (!this.arc) return true; const f = c.aspect < 1 ? 50 : 42; if (Math.abs(this.arc.aspect - c.aspect) > .05) this.arc.aim(this.blocks.ground(S.world, s, 2200), c.aspect, f);
    const q = this.arc.step(dt, S.world, still), P = this.P ??= c.position.clone(), Q = this.Q ??= c.position.clone(); /* The plate covers the lower part of the screen. */ c.setViewOffset(c.aspect * 1000, 1000, 0, 130, c.aspect * 1000, 1000); S.p(q.x, q.y, q.z, P); S.p(q.tx, q.ty, q.tz, Q); c.position.copy(P); c.up.set(0, 1, 0); c.lookAt(Q); if (c.fov !== f) { c.fov = f; c.updateProjectionMatrix(); } return true;
  }
}
