/** What is beside the fights: the cash van, the ramps, the challenges and the notes of the fixer. Ties their rules to the drive for mode.ts. */
import { MODELS } from '../../core/models';
import type { Hud, Lang } from '../api';
import { groundOf } from '../capers/ground';
import type { Drive } from '../drive';
import type { ArmId, Stock } from './arms';
import type { Brawl } from './brawl';
import { CashVan, heap, LOAD, PACKS } from './cashVan';
import { DARES, darePay, Dares, wordsOf } from './dares';
import { Fixer } from './fixer';
import type { Fact } from './goals';
import type { Guns } from './guns';
import { flightPay, Jumps, slow } from './jumps';
import type { GangSave } from './save';
import { JUMPS, PLOTS } from './sites';
import { gw } from './text';

export interface ExtrasHost { d: Drive; guns: Guns; brawl: Brawl; save: GangSave; lang(): Lang; note(t: string, s: number): void; pop(t: string, kind: 'cash' | 'news' | 'lost'): void; earn(n: number): void; feed(f: Fact): void; want(level: number): void; district(x: number, y: number): string; sound(k: 'cash' | 'notes' | 'bat' | 'reload'): void }
type Mark = NonNullable<Hud['marks']>[number];
const VAN = Math.max(0, MODELS.findIndex(m => m.id === 'van_panel')), EMPTY = ['corolla', 'sunny', 'camry', 'patrol', 'hiace'].map(id => MODELS.findIndex(m => m.id === id)).filter(i => i >= 0), PAINT = '#2f6d55', ALL = 3000, /** seconds between two hints of the fixer where to go */ TIP = 280;

export class Extras {
  readonly jumps = new Jumps(); readonly dares: Dares; readonly van: CashVan; readonly fixer = new Fixer(); /** what you carry yourself, while something is lent */ real: Stock | null = null; private hand: ArmId = 'fists'; private tip = 60; private been = -1; private marks: Mark[] = []; private markT = 0; private ids = 9e5;
  constructor(private h: ExtrasHost) {
    const d = h.d, w = d.o.world, G = groundOf(d); this.jumps.begin(w);
    this.van = new CashVan({ send: (at, to) => G.cast({ model: 'van_panel', at, to, hue: PAINT } as Parameters<typeof G.cast>[0]) as ReturnType<CashVan['r']['send']>, lead: (a, to) => G.lead(a, to), body: a => d.wrecks.cars.find(q => q.a === a) ?? null, on: a => d.traffic.agents.includes(a) });
    this.dares = new Dares({ world: w, park: (x, y, z, k, i) => d.wrecks.leave(EMPTY[i % Math.max(1, EMPTY.length)] ?? VAN, x, y, z, k, 0, -1, 200), away: a => { d.wrecks.take(a); }, state: a => { const q = d.wrecks.cars.find(c => c.a === a); return !q || q.burn.blown >= 0 ? 'blown' : q.burn.t >= 0 ? 'burns' : 'whole'; } }); h.guns.marks = this.dares.boards;
  }
  get busy() { return !!this.dares.run; }
  /** share of the normal speed of the picture */ get pace() { return slow(this.jumps.air); }
  /** What the screen shows instead of the cash: how many, and the seconds left. */ get line() { const r = this.dares.run; return r ? `${r.n} / ${r.d.need} · ${Math.ceil(Math.max(0, r.t))}` : ''; }
  /** The challenge that can begin here. */
  offer(foot: boolean) { const d = DARES[this.dares.at]; return d && !this.busy && (d.what === 'ram') !== foot ? d : null; }
  begin() { const h = this.h, G = h.guns, d = this.dares.begin(); if (!d) return; if (d.what !== 'ram') { this.real = G.arms.stock; this.hand = G.arms.now; G.arms.stock = Object.fromEntries(Object.entries(d.stock).map(([k, v]) => [k, [...v!]])) as Stock; G.arms.now = d.arm; G.arms.loading = -1; } h.note(wordsOf(d, h.lang()), 5); h.sound('reload'); }
  private back() { if (!this.real) return; const A = this.h.guns.arms; A.stock = this.real; this.real = null; A.loading = -1; A.now = A.has(this.hand) ? this.hand : 'fists'; }
  step(dt: number, at: { x: number; y: number; z: number }, foot: boolean, quiet: boolean) {
    const h = this.h, c = h.d.car, L = h.lang(), s = h.save; const f = this.jumps.step(dt, at, foot ? null : c); if (f?.ok) this.landed(f.id, f.m);
    this.dares.step(dt, at, foot ? null : { x: c.x, y: c.y, heading: c.heading, v: c.speed, len: c.spec.length, wid: c.spec.width }); for (const e of this.dares.events) { if (e.t === 'hit') h.sound('bat'); else { this.back(); if (e.won) { const first = !s.dares.includes(e.d.id); if (first) s.dares.push(e.d.id); h.pop(gw('dare_won', L, { n: e.d.name[L] }), 'news'); h.earn(darePay(e.d, first)); h.feed({ t: 'dare' }); this.fixer.tell('won', {}, true); } else { h.note(gw('dare_ends', L), 3); this.fixer.tell('lost'); } } } this.dares.events.length = 0;
    const p = this.dares.at; if (p !== this.been) { this.been = p; const d = DARES[p]; if (d && !this.busy && quiet) h.note(`${d.name[L]}. ${wordsOf(d, L)}${this.offer(foot) ? '' : ' ' + gw(foot ? 'by_car' : 'by_foot', L)}`, 7); }
    this.van.step(dt, at, quiet && !this.busy); for (const e of this.van.events) if (e.t === 'sent') this.fixer.tell('van', { n: h.district(e.x, e.y) }, true); else if (e.t === 'open') { const w = h.d.o.world; for (const q of heap(e.x, e.y, e.h, MODELS[VAN].len)) h.brawl.notes.push({ ...q, z: w.surface(q.x, q.y, e.z + .3).z, n: LOAD / PACKS, t: 0, id: ++this.ids }); h.sound('notes'); h.feed({ t: 'haul' }); h.want(2); this.fixer.tell('open', {}, true); } this.van.events.length = 0;
    if ((this.tip -= dt) <= 0 && quiet && !this.busy) { this.tip = TIP; const q = this.goal(at); if (q) this.fixer.tell(q.plot ? 'plot' : 'ramp', { n: h.district(q.x, q.y) }); }
    if ((this.markT -= dt) <= 0) { this.markT = .25; this.chart(at); }
  }
  private landed(id: number, m: number) {
    const h = this.h, s = h.save, first = id >= 0 && !s.jumps.includes(id), M = Math.round(m); if (first) s.jumps.push(id); h.pop(gw('flown', h.lang(), { m: M }), 'news'); h.earn(flightPay(m, first)); h.feed({ t: 'jump', m }); if (first && s.jumps.length === JUMPS.length) { h.earn(ALL); this.fixer.tell('jumps', {}, true); } else if (first) this.fixer.tell('jump', { m: M });
  }
  /** The nearest place that you have not done yet, else the nearest. */
  private goal(at: { x: number; y: number }) { const s = this.h.save, l = [...JUMPS.map((L, i) => ({ x: L.x, y: L.y, plot: false, done: s.jumps.includes(i) })), ...PLOTS.map((L, i) => ({ x: L.x, y: L.y, plot: true, done: s.dares.includes(DARES[i].id) }))], d = (q: { x: number; y: number }) => Math.hypot(q.x - at.x, q.y - at.y); return l.filter(q => !q.done).sort((a, b) => d(a) - d(b))[0] ?? null; }
  private chart(at: { x: number; y: number }) {
    const l = this.marks = [] as Mark[], v = this.van.a, g = v ? null : this.goal(at), put = (x: number, y: number, kind: Mark['kind'], on: boolean) => { if (on || Math.abs(x - at.x) < 900 && Math.abs(y - at.y) < 900) l.push({ x, y, kind, active: on }); };
    for (const q of JUMPS) put(q.x, q.y, 'stamp', q.x === g?.x && q.y === g.y); for (const q of PLOTS) put(q.x, q.y, 'caper', q.x === g?.x && q.y === g.y); if (v) put(v.x, v.y, 'goal', true);
  }
  /** Points for the small map; the van moves between two of them. */ map() { const v = this.van.a, l = this.marks, m = l[l.length - 1]; if (v && m?.kind === 'goal') { m.x = v.x; m.y = v.y; } return l; }
  /** You are out or caught. */ stop() { this.dares.stop(); this.back(); this.dares.events.length = 0; }
  end() { this.stop(); this.dares.clear(); this.jumps.end(); this.van.end(); this.fixer.end(); this.h.guns.marks = []; }
}
