/** Five challenges on waste ground: boards on posts and empty cars, never people. What it needs is lent and taken back at the end. No three.js. */
import type { Agent } from '../../core/traffic';
import type { World } from '../../core/world';
import type { Lang } from '../api';
import { free, into, out, type Lot } from '../capers/lot';
import type { ArmId, Stock } from './arms';
import { bare, clear, known, PLOTS } from './sites';

export type DareId = 'boards' | 'grill' | 'parking' | 'cleaning' | 'valet';
export interface Dare { id: DareId; name: Record<Lang, string>; task: Record<Lang, string>; /** what is lent */ stock: Stock; arm: ArmId; secs: number; need: number; pay: number; what: 'shoot' | 'burn' | 'blow' | 'ram'; /** boards that stand at one time */ up: number }
export const DARES: readonly Dare[] = [
  { id: 'boards', name: { en: 'Karak Break', ar: 'استراحة الكرك', hi: 'कड़क ब्रेक' }, task: { en: 'Hit {n} boards in {s} seconds.', ar: 'أصب {n} لوحة خلال {s} ثانية.', hi: '{s} सेकंड में {n} तख़्ते गिराओ।' }, stock: { karak: [12, 60] }, arm: 'karak', secs: 50, need: 12, pay: 2000, what: 'shoot', up: 12 },
  { id: 'grill', name: { en: 'Open Flame Grill', ar: 'مشاوي على اللهب', hi: 'खुली आँच का ग्रिल' }, task: { en: 'Set {n} empty cars on fire in {s} seconds.', ar: 'أشعل {n} سيارات فارغة خلال {s} ثانية.', hi: '{s} सेकंड में {n} ख़ाली कारें जलाओ।' }, stock: { shamal: [1, 7] }, arm: 'shamal', secs: 60, need: 5, pay: 2500, what: 'burn', up: 0 },
  { id: 'parking', name: { en: 'Free Parking', ar: 'مواقف مجانية', hi: 'मुफ़्त पार्किंग' }, task: { en: 'Blow up {n} empty cars in {s} seconds.', ar: 'فجّر {n} سيارات فارغة خلال {s} ثانية.', hi: '{s} सेकंड में {n} ख़ाली कारें उड़ाओ।' }, stock: { halwa: [1, 6] }, arm: 'halwa', secs: 90, need: 5, pay: 3000, what: 'blow', up: 0 },
  { id: 'cleaning', name: { en: 'Spring Cleaning', ar: 'تنظيف الربيع', hi: 'बसंत की सफ़ाई' }, task: { en: 'The boards come back. Hit {n} in {s} seconds.', ar: 'اللوحات تعود. أصب {n} خلال {s} ثانية.', hi: 'तख़्ते लौट आते हैं। {s} सेकंड में {n} गिराओ।' }, stock: { samoom: [28, 140] }, arm: 'samoom', secs: 50, need: 24, pay: 3500, what: 'shoot', up: 5 },
  { id: 'valet', name: { en: 'Valet Service', ar: 'خدمة صف السيارات', hi: 'वैले सर्विस' }, task: { en: 'Drive over {n} boards in {s} seconds.', ar: 'ادهس {n} لوحة بسيارتك خلال {s} ثانية.', hi: '{s} सेकंड में {n} तख़्ते गाड़ी से गिराओ।' }, stock: {}, arm: 'fists', secs: 60, need: 14, pay: 2000, what: 'ram', up: 14 },
];
export const wordsOf = (d: Dare, l: Lang) => d.task[l].replace('{n}', String(d.need)).replace('{s}', String(d.secs));
/** A second win pays a fifth. */ export const darePay = (d: Dare, first: boolean) => first ? d.pay : Math.round(d.pay / 50) * 10;
/** A board on a post: middle, way it faces, and how far it has fallen, 0 to 1. */
export interface Board { x: number; y: number; z: number; h: number; down: boolean; fall: number; t: number }
/** Places in metres of the plot: a loose field for boards, two rows for cars. No two closer than 5 m. */
export const field = (n: number): [number, number][] => Array.from({ length: n }, (_, i) => { const a = i * 2.399963, r = 7 + 20 * Math.sqrt(i / Math.max(1, n - 1)); return [Math.cos(a) * r * 1.15, Math.sin(a) * r]; });
export const rows = (n: number): [number, number][] => Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * 13, i % 2 ? 9 : -9]);
const /** m from the middle: here it can begin, and from here on it is over */ IN = 34, AWAY = 95, /** m: a car knocks a board */ BUMP = 1.5;

export interface Yard { world: World; /** an empty car is put there, null = no room */ park(x: number, y: number, z: number, h: number, i: number): Agent | null; away(a: Agent): void; /** burning or blown */ state(a: Agent): 'whole' | 'burns' | 'blown' }
export type DareEvent = { t: 'hit'; b: Board } | { t: 'end'; d: Dare; won: boolean; left: number };
export class Dares {
  /** the plot you are on, -1 = none */ at = -1; /** what runs */ run: { d: Dare; t: number; n: number } | null = null; readonly boards: Board[] = []; readonly events: DareEvent[] = []; private cars: { a: Agent; done: boolean }[] = []; private shut = new Set<number>(); private look = 0;
  constructor(private y: Yard, private rnd: () => number = Math.random, private list: readonly Lot[] = PLOTS) {}
  /** One step. me = where you are, car = your car while you sit in it. */
  step(dt: number, me: { x: number; y: number }, car: { x: number; y: number; heading: number; v: number; len: number; wid: number } | null) {
    for (const b of this.boards) if (b.down) { b.fall = Math.min(1, b.fall + dt * 4); b.t += dt; }
    if ((this.look -= dt) <= 0) { this.look = .4; this.at = -1; for (let i = 0; i < this.list.length; i++) { const L = this.list[i]; if (this.shut.has(i) || Math.hypot(L.x - me.x, L.y - me.y) > IN || !known(this.y.world, L)) continue; if (!this.run && (!free(this.y.world, L, 2.8) || !bare(this.y.world, L, 1, true))) { this.shut.add(i); continue; } this.at = i; } if (!this.run && this.at < 0 && (this.cars.length || this.boards.length) && !this.nearAny(me, 160)) this.clear(); }
    const r = this.run; if (!r) return; r.t -= dt; const L = this.list[DARES.indexOf(r.d)];
    if (car && r.d.what === 'ram' && car.v > 3) { const C = Math.cos(car.heading), S = Math.sin(car.heading); for (const b of this.boards) { if (b.down) continue; const X = b.x - car.x, Y = b.y - car.y; if (Math.abs(X * C + Y * S) < car.len / 2 + .4 && Math.abs(Y * C - X * S) < car.wid / 2 + BUMP - 1) this.hit(b); } }
    for (const c of this.cars) if (!c.done) { const s = this.y.state(c.a); if (s === 'blown' || s === 'burns' && r.d.what === 'burn') { c.done = true; r.n++; } }
    if (r.d.up < r.d.need && r.d.what === 'shoot') for (const b of this.boards) if (b.down && b.t > .7) this.stand(b, L);
    if (r.n >= r.d.need) this.finish(true); else if (r.t <= 0 || Math.hypot(L.x - me.x, L.y - me.y) > AWAY) this.finish(false);
  }
  private nearAny(me: { x: number; y: number }, r: number) { return this.list.some(L => Math.hypot(L.x - me.x, L.y - me.y) < r); }
  private stand(b: Board, L: Lot) { let x = 0, y = 0; for (let i = 0; i < 12; i++) { const a = this.rnd() * 6.283, r = 8 + this.rnd() * 18; [x, y] = out(L, Math.cos(a) * r, Math.sin(a) * r); if (!this.y.world.solids.hit(x, y, this.y.world.terrain(x, y) + 1, .8) && this.boards.every(o => o === b || o.down || Math.hypot(o.x - x, o.y - y) > 5)) break; } b.x = x; b.y = y; b.z = this.y.world.terrain(x, y); b.h = Math.atan2(L.y - y, L.x - x); b.down = false; b.fall = b.t = 0; }
  begin(i = this.at): Dare | null {
    const d = DARES[i], L = this.list[i]; if (!d || !L || this.run) return null; this.clear(); const w = this.y.world; for (let a = -L.l / 2 + 6; a < L.l / 2; a += 11) for (let b = -L.w / 2 + 6; b < L.w / 2; b += 11) w.parked.keepClear(...out(L, a, b), 8);
    if (d.up) for (const [a, b] of field(d.up)) { const [x, y] = clear(w, ...out(L, a, b), .8); this.boards.push({ x, y, z: w.terrain(x, y), h: Math.atan2(L.y - y, L.x - x), down: false, fall: 0, t: 0 }); }
    else for (const [k, [a, b]] of rows(d.need + 1).entries()) { const [x, y] = clear(w, ...out(L, a, b), 2.6), c = this.y.park(x, y, w.terrain(x, y), L.h + Math.PI / 2 + (this.rnd() - .5) * .5, k); if (c) this.cars.push({ a: c, done: false }); }
    if (!d.up && this.cars.length < d.need) { this.clear(); return null; } this.run = { d, t: d.secs, n: 0 }; return d;
  }
  /** A board is hit by a shot or a car. */
  hit(b: Board) { if (b.down) return; b.down = true; b.t = 0; this.events.push({ t: 'hit', b }); if (this.run) this.run.n++; }
  private finish(won: boolean) { const r = this.run!; this.run = null; this.events.push({ t: 'end', d: r.d, won, left: Math.max(0, r.t) }); for (const b of this.boards) if (!b.down) { b.down = true; b.t = 0; } }
  /** You are out, caught, or the drive ends. */
  stop() { if (this.run) this.finish(false); }
  clear() { this.run = null; this.boards.length = 0; for (const c of this.cars) this.y.away(c.a); this.cars.length = 0; }
  /** metres to the middle of the plot you stand on, for the tests */ inside(x: number, y: number) { const L = this.list[this.at]; return L ? into(L, x, y) : null; }
}
