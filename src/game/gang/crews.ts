/** Crews of this mode, all invented: a name, a colour of jacket and a corner. They carry something and leave you alone as long as you leave them alone. And guards who stand at shops. They hide behind a car, need a moment to aim, miss often and run when they have had enough. No nation, no faith, no real group stands behind any of them. */
import { shopsIn } from '../../core/fronts';
import { areaOf } from '../../core/areas';
import { hyp } from '../../core/hyp';
import { toLocal } from '../../core/geo';
import { halfAt } from '../../core/tapers';
import type { Ped } from '../../core/walkers';
import type { Lang } from '../api';
import type { Drive } from '../drive';
import type { Brawl } from './brawl';
import type { GunEvent, Target } from './guns';
import { part } from './rand';
import { chance, cover, shotAt, type Who } from './reply';
import type { V3 } from './shots';

export interface Crew { id: string; name: readonly [en: string, ar: string, hi: string]; /** the jacket, linear colour */ dye: readonly [number, number, number]; low: readonly [number, number, number] }
export const CREWS: readonly Crew[] = [
  { id: 'saffron', name: ['Saffron Row', 'صف الزعفران', 'सैफ़्रन रो'], dye: [.62, .22, .012], low: [.02, .02, .025] },
  { id: 'tide', name: ['Low Tide', 'الجزر', 'लो टाइड'], dye: [.012, .19, .19], low: [.03, .03, .035] },
  { id: 'ninth', name: ['Ninth Lane', 'الزقاق التاسع', 'नाइंथ लेन'], dye: [.17, .02, .1], low: [.02, .02, .025] },
];
const GUARD = { dye: [.016, .024, .05], low: [.012, .014, .02] } as const;
/** Their corners: lon, lat, crew. Back streets and yards by day and night, never at a school or a house of prayer (see safe.ts). A choice of the game, not data about a place. */
const AT: readonly { x: number; y: number; crew: number }[] = ([[55.3065, 25.2735, 0], [55.3185, 25.2665, 0], [55.3045, 25.2475, 1], [55.2738, 25.2335, 1], [55.2285, 25.1395, 2], [55.2395, 25.1305, 2], [55.3705, 25.2815, 0], [55.2625, 25.1865, 1], [55.1385, 25.0745, 2]] as const).map(([a, b, crew]) => { const [x, y] = toLocal(a, b); return { x, y, crew }; });
/** How likely a corner is taken: at night nearly always. */ export const taken = (hour: number) => hour >= 20 || hour < 4 ? .9 : hour >= 17 || hour < 6 ? .55 : .25;
const SIZE = 3, NEAR = 42, GONE = 150, /** m, a gun carried low is seen from here */ SHOW = 34, /** seconds: hand to the belt and up, between two shots, between two rows, and until they let it be */ DRAW = .8, GAP = .5, REST = 2.1, ROW = 2, CALM = 13;
/** Strength one shot takes off you. */ export const STING = 5;
export type Mood = 'idle' | 'draw' | 'cover' | 'aim' | 'run';
export interface Member { q: Ped; crew: number; /** -1 = a guard */ spot: number; mood: Mood; t: number; n: number; low: boolean; post: { x: number; y: number }; hp: number; back: { h: number; clip?: string } }

export class Crews {
  readonly list: Member[] = []; /** who drew first, once, for a line on the screen */ news: { t: 'drew'; crew: number } | null = null; private ask = 0; private t = 0; private hot = 0; private told = new Set<number>(); private shop = 9; private been = new Map<number, number>();
  constructor(private d: Drive, private b: Brawl, private cars: (o: V3, r: number) => Target[], private peace: (x: number, y: number) => boolean, private day: number, private hour: () => number, private rnd: () => number = Math.random) {}
  of(q: object) { return this.list.find(m => m.q === q); }

  /** Puts people on the pavement nearest to a place. Returns how many stand there. */
  put(x: number, y: number, crew: number, spot: number, n = SIZE, reach = 60): number {
    const w = this.d.o.world, W = this.d.traffic.walkers; let best: { e: Ped['e']; sd: number; s: number } | null = null, bd = reach; for (const e of [...w.edgesNear(x, y), ...w.edgesNear(x + 30, y), ...w.edgesNear(x - 30, y), ...w.edgesNear(x, y + 30), ...w.edgesNear(x, y - 30)]) { if (e.cls < 2 || e.cls > 7) continue; const p = w.project(e, x, y), g = hyp(Math.abs(p.lat) - halfAt(e, p.s, p.lat), p.over); if (g >= bd) continue; for (const sd of [Math.sign(p.lat) || 1, -(Math.sign(p.lat) || 1)]) { let ok = false; for (const k of [0, 5, -5, 12, -12, 20, -20]) { const s = Math.round(p.s + k); if (s < 4 || s > e.len - 4) continue; if ([-1, 0, 1].every(i => { const c = W.span(e, sd, s + i); return c && c.b - c.a > 1.2; })) { best = { e, sd, s }; bd = g; ok = true; break; } } if (ok) break; } }
    if (!best) return 0; const { e, sd, s } = best, C = crew < 0 ? GUARD : CREWS[crew]; let done = 0; const l: Ped[] = [];
    for (let i = 0; i < n; i++) { const at = s + [0, -1, 1][i % 3] * .75, c = W.span(e, sd, Math.round(at)); if (!c) continue; const q = W.stand(e, sd, at, c.b - (i ? .1 : .75 * (n > 1 ? 1 : .1)), { still: 1e9, clip: crew < 0 ? 'stand' : i ? 'listen' : 'talk', next: -1, firm: true, bag: false, gun: crew >= 0 && i % 3 === 2 ? 2 : 1, dye: { top: [...C.dye], low: [...C.low] }, figure: crew < 0 ? 7 : [10, 8, 12][i % 3], cap: i === 1 || crew < 0 }); if (this.peace(q.x, q.y)) { this.d.traffic.peds.splice(this.d.traffic.peds.indexOf(q), 1); continue; } l.push(q); done++; }
    const cx = l.reduce((a, q) => a + q.x, 0) / (l.length || 1), cy = l.reduce((a, q) => a + q.y, 0) / (l.length || 1); l.forEach((q, i) => { if (l.length > 1) q.h = Math.atan2(cy - q.y, cx - q.x); else q.h = w.at(e, 1, s, 0).h + (sd > 0 ? Math.PI / 2 : -Math.PI / 2); this.list.push({ q, crew, spot, mood: 'idle', t: 0, n: ROW, low: crew >= 0 && i > 0, post: { x: 0, y: 0 }, hp: 0, back: { h: q.h, clip: q.clip } }); }); return done;
  }
  /** Corners and shops come and go out of your sight. */
  private look(me: Who, h: number) {
    for (const m of [...this.list]) if (!this.d.traffic.peds.includes(m.q) || hyp(m.q.x - me.x, m.q.y - me.y) > GONE) { this.b.release(m.q); const i = this.d.traffic.peds.indexOf(m.q); if (i >= 0) this.d.traffic.peds.splice(i, 1); this.list.splice(this.list.indexOf(m), 1); }
    const unseen = (x: number, y: number) => { const dx = x - me.x, dy = y - me.y, d = hyp(dx, dy); return d < 135 && d > 34 && (d > 80 || dx * Math.cos(h) + dy * Math.sin(h) < 0); };
    AT.forEach((a, i) => { if (this.list.some(m => m.spot === i) || !unseen(a.x, a.y) || (this.been.get(i) ?? -1e9) > this.t - 120) return; this.been.set(i, this.t); if (part(this.day * 13 + i * 7 + Math.floor(this.hour() / 6), 31) < taken(this.hour())) this.put(a.x, a.y, a.crew, i); });
    if (--this.shop > 0 || this.list.filter(m => m.crew < 0).length > 1 || areaOf(me.x, me.y) === '') return; this.shop = 6;
    for (const t of this.d.o.world.tiles.values()) { if (Math.abs(t.ox + 500 - me.x) > 640 || Math.abs(t.oy + 500 - me.y) > 640) continue; const l = shopsIn(t), f = l[Math.floor(this.rnd() * l.length)]; if (!f) continue; const { x, y } = f, no = 1000 + Math.round(x) * 7 + Math.round(y); if (!unseen(x, y) || part(no, 32) > .35) continue; this.put(x, y, -1, no, 1, 9); return; }
  }
  /** Something of yours was loud here. */ heard(x: number, y: number) { for (const m of this.list) if (hyp(m.q.x - x, m.q.y - y) < (m.crew < 0 ? 16 : 30)) this.wake(m.spot); }
  /** Everybody of this corner. */
  private wake(spot: number) { this.hot = CALM; for (const m of this.list) if (m.spot === spot && m.mood === 'idle') { m.mood = 'draw'; m.t = DRAW + this.rnd() * .9; m.n = ROW; if (m.crew >= 0 && !this.told.has(m.crew)) { this.told.add(m.crew); this.news = { t: 'drew', crew: m.crew }; } } }

  /** One step, 30 a second. me = you, pointed = something that fires is up and points this way. Returns how many shots found you. */
  step(dt: number, me: Who, h: number, pointed: boolean, events: GunEvent[]): { hits: number; from: number | null } {
    this.t += dt; if ((this.ask -= dt) <= 0) { this.ask = 1; this.look(me, h); } this.hot = Math.max(0, this.hot - dt); let hits = 0, from: number | null = null; const B = this.b;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const m = this.list[i], q = m.q, dx = me.x - q.x, dy = me.y - q.y, d = hyp(dx, dy); if (!this.d.traffic.peds.includes(q)) { this.list.splice(i, 1); continue; } let c = B.of(q);
      if (c && (c.state === 'out' || c.state === 'run')) { if (c.state === 'out') { this.wake(m.spot); /* one down is enough for some */ for (const o of this.list) if (o !== m && o.spot === m.spot && o.mood !== 'run' && this.rnd() < .4) this.off(o); } this.list.splice(i, 1); continue; }
      /* a blow came before the hand was at the belt */ if (c && !c.pose) { c.pose = 'low'; c.n = { ...c.n, answer: 'fight' }; }
      if (c && c.hp < c.n.hp) { if (m.mood === 'idle') this.wake(m.spot); if (c.hp <= c.n.hp * .45 && c.state === 'armed') { this.off(m); this.list.splice(i, 1); continue; } }
      if (m.mood === 'idle') {
        if (pointed && d < 15 && Math.cos(Math.atan2(-dy, -dx) - h) > .93) { this.wake(m.spot); continue; } /* two of them hold it low, for everybody to see, the third has it at the belt */ if (m.low && d < SHOW && !c) c = B.arm(q); else if (m.low && c?.state === 'armed' && d > SHOW + 8) { B.release(q); q.still = 1e9; q.clip = m.back.clip; q.h = m.back.h; } if (m.low && c?.state === 'armed') { c.pose = 'low'; c.post = null; c.face = Math.atan2(dy, dx); } continue;
      }
      if (!c) c = B.arm(q); if (!c || c.state !== 'armed') continue; c.face = Math.atan2(dy, dx); m.t -= dt;
      if (this.hot <= 0 && d > 25 || d > NEAR + 25) { m.mood = 'idle'; B.release(q); q.still = 0; q.clip = undefined; q.v = 1.3; q.firm = false; m.spot = -9 - i; m.low = false; continue; }
      if (m.mood === 'draw') { c.pose = 'low'; c.post = null; if (m.t <= 0) { const t = this.hide(q, me); if (t) { m.post = t; m.mood = 'cover'; m.t = 3.4; } else { m.mood = 'aim'; m.t = .7 + this.rnd() * .7; } } continue; }
      if (m.mood === 'cover') { c.pose = 'walk'; c.post = m.post; if (hyp(m.post.x - q.x, m.post.y - q.y) < .55 || m.t <= 0) { m.mood = 'aim'; m.t = .8 + this.rnd() * .8; c.post = null; } continue; }
      if (m.mood === 'aim') { c.pose = 'aim'; c.post = null; if (d > NEAR || this.peace(me.x, me.y)) { c.pose = 'low'; continue; } if (m.t > 0) continue; if (m.n-- <= 0) { m.n = m.crew < 0 ? 1 : ROW; m.t = REST + this.rnd() * 1.4; continue; } m.t = GAP + this.rnd() * .2; if (shotAt(this.d.o.world, this.cars, this.rnd, q, me, d, this.rnd() < chance(d, me.v, 3) * .8, null, events)) { hits++; from = Math.atan2(-dy, -dx); } this.b.panic(q.x, q.y, q.z, 26); }
    } return { hits, from };
  }
  private off(m: Member) { m.mood = 'run'; this.b.quit(m.q); }
  /** Behind the nearest car, seen from you. */
  private hide(q: Ped, me: Who): { x: number; y: number } | null { let best: { x: number; y: number } | null = null, bd = 13; for (const t of this.cars({ x: q.x, y: q.y, z: q.z }, 14)) { if (t.own || t.a && t.a.v > .5) continue; const p = cover({ x: t.x, y: t.y, h: t.h, hw: t.wid / 2, hl: t.len / 2 }, me.x, me.y), d = hyp(p.x - q.x, p.y - q.y); if (d < bd && hyp(p.x - me.x, p.y - me.y) > 6 && !this.peace(p.x, p.y)) { bd = d; best = p; } } return best; }
  clear() { for (const m of this.list) this.b.release(m.q); this.list.length = 0; }
}
export const crewName = (i: number, l: Lang) => CREWS[i].name[l === 'ar' ? 1 : l === 'hi' ? 2 : 0];
