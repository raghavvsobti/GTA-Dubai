/** Gangster mode: a drive of Explore Dubai with fists, a wallet of its own and every car of the street. This file ties the rules of this folder to the drive, the walk, the police and the screen. */
import { MODELS } from '../../core/models';
import { paintNo } from '../../core/paintNo';
import { Person } from '../../core/person';
import { halfAt } from '../../core/tapers';
import { Footing, footing } from '../../core/footing';
import type { Box } from '../../core/ragdoll';
import type { Agent } from '../../core/traffic';
import { SPECS } from '../../core/vehicle';
import type { Ped } from '../../core/walkers';
import type { Mover } from '../../render/fleet';
import type { FootFigure } from '../../render/foot/figure';
import type { Action, Lang } from '../api';
import type { Drive } from '../drive';
import type { FootTrip, OnFoot, Rough } from '../foot/onFoot';
import type { Input } from '../input';
import { fineOf, type HeatEvent } from '../police/heat';
import { Brawl, type BrawlEvent } from './brawl';
import { change, haul, hold, lengthOf, likeOf, nearest, type Look, type Target } from './cars';
import { GOALS, Goals, type Fact } from './goals';
import { Sheet, type Deed } from './heat';
import { FULL, TAKES } from './health';
import { HURT, share, type Boom } from '../../core/blast';
import { gain, hospital, lose, pay } from './purse';
import { rankOf, RANKS } from './ranks';
import { Safe, type Spot } from './safe';
import { keepGang, loadGang, type GangSave } from './save';
import { gangSound } from './sound';
import { gw } from './text';

export type OfferId = 'paint' | 'fix' | 'bed';
export interface Offer { id: OfferId; price: number }
export interface Pop { id: number; text: string; kind: 'cash' | 'lost' | 'news'; t: number }
/** What the screen reads, one object that changes in place. */
export interface GangView { on: boolean; health: number; cash: number; rank: number; guard: boolean; offers: Offer[]; pops: Pop[]; /** 0 = clear, 1 = black */ dark: number }
export interface GangApi {
  readonly view: GangView; readonly save: GangSave; /** goals of today, how far they are, and which are done */ today(): { id: keyof typeof GOALS; at: number; done: boolean }[]; /** "I am 18 or older" */ grown(): void; play(): Promise<void>;
  punch(): void; guard(on: boolean): void; buy(id: OfferId): void; /** clicks into the street are blows now, the mouse stays with the game */ readonly holds: boolean;
}
/** What the pictures need, see render/gang/view.ts. */
export interface GangPicture { event(e: BrawlEvent, me: { x: number; y: number; z: number }): void; frame(b: Brawl, dt: number): void; pose(f: FootFigure, b: Brawl, p: { x: number; y: number; z: number; h: number }, dt: number): void; /** the mode is over */ hide(): void }
export interface GangHost {
  drive(): Drive | null; foot(): OnFoot; lang(): Lang; input(): Input; playing(): boolean; day(): number; places(kinds: readonly string[]): Spot[]; note(t: string, s: number): void; key(a: Action): string; go(o: { x: number; y: number } | null): Promise<void>;
  car(id: string, colour: string): Promise<void>; /** paint of a car of the street, #rrggbb */ colour(l: Look): string; /** bare: the car of the player is drawn as one of the street, with this length, width and height */ body(size: { len: number; wid: number; h: number } | null): void; bare(on: boolean): void; extra(m: Mover | null): void; cockpit(): boolean;
  bus(): { c: AudioContext; out: GainNode } | null; bump(v: number): void; shake(s: number): void; blink(): void; picture(): GangPicture | null;
}
const SHOPS = ['gas_station'], HOMES = ['apartments'], PAINT = 150, BED = 60, /** every how many houses one is yours */ SOME = 6, /** seconds until it is dark, dark at least, and until you see again */ DIM = .8, NIGHT = 1.1, DAWN = .7;
const PAINTS = ['#101418', '#f3f1ea', '#7b1e22', '#12395f', '#caa24a', '#2d5a49', '#8c8f94', '#d8661c', '#5a3d7a', '#e8c9b8'];

export class Gang implements GangApi, Rough {
  readonly view: GangView = { on: false, health: FULL, cash: 0, rank: 0, guard: false, offers: [], pops: [], dark: 0 }; save: GangSave = loadGang(); brawl: Brawl | null = null; /** how the car you sit in looks */ worn: Look = { model: 0, id: 1 };
  private d: Drive | null = null; private goals = new Goals(0); private sheet = new Sheet(); private safe: Safe | null = null; private shops: Spot[] = []; private homes: Spot[] = []; private t = 0; private z = 0; private boxes: Box[] = []; private pool: Box[] = []; private ids = 0; private hold0 = { key: false, mouse: false, touch: false, pad: false };
  private rear: { x: number; y: number; h: number; len: number } | null = null; private mover: Mover | null = null; private real = true; private run = 0; private went = 0; private offT = 0; private saveT = 0; private zero = -1; private lit = 0; private queue: BrawlEvent[] = []; private kept = { x: 0, y: 0, h: 0 }; private offerKey = '';
  constructor(private h: GangHost) {}
  get on() { return !!this.d; } get holds() { return this.on && this.h.foot().on; }

  // Begin and end ------------------------------------------------------------------------------------------------------
  grown() { this.save.adult = true; keepGang(this.save); }
  async play() { if (this.save.adult) await this.h.go(this.save.at); }
  private day() { const n = this.h.day(), s = this.save; if (s.day !== n) { s.day = n; s.done = []; } if (this.goals.day !== n) this.goals = new Goals(n, new Set(s.done)); }
  today() { this.day(); return this.goals.ids.map(id => ({ id, at: this.goals.done.has(id) ? GOALS[id].of : this.goals.at[id] ?? 0, done: this.goals.done.has(id) })); }
  /** The drive is there. id and colour = the car it began with. */
  begin(d: Drive, id: string, colour: string) {
    this.d = d; this.day(); const w = d.o.world, f = new Footing(w), out = footing(), me = new Person(w); this.safe ??= new Safe(this.h.places(['mosque', 'temple', 'church', 'school', 'hospital', 'college_university', 'university'])); if (!this.shops.length) { this.shops = this.h.places(SHOPS); this.homes = this.h.places(HOMES).filter((_, i) => i % SOME === 0); }
    const safe = this.safe, boxes = this.boxes; this.brawl = new Brawl({ get peds() { return d.traffic.peds; }, get cops() { return d.police?.officers ?? []; }, ground: { floor: (x, y) => f.at(x, y, this.z, out, .3).z, solid: (x, y, z) => me.solid(x, y, z - .1, .06) }, boxes, peace: (x, y) => safe.at(x, y), rnd: Math.random });
    this.worn = { model: Math.max(0, MODELS.findIndex(m => m.id === id)), rgb: colour, id: 1, u: .5 }; this.rear = this.mover = null; this.real = true; this.run++; this.zero = -1; this.t = this.went = 0; this.queue.length = 0; this.sheet.clear(); this.hold0 = { key: false, mouse: false, touch: false, pad: false }; d.gang = this; if (d.police) d.police.grip = 3; const v = this.view; v.on = true; v.offers = []; v.pops = []; v.dark = 0; this.h.body(null); this.h.bare(false); this.fill(); this.listen(true);
    if (!this.save.told) { this.save.told = true; keepGang(this.save); } const k = this.h.input().kind, L = this.h.lang(); this.h.note(k === 'gamepad' ? gw('pad', L) : k === 'touch' || k === 'tilt' || globalThis.matchMedia?.('(pointer: coarse)').matches ? gw('touch', L) : gw('keys', L, { f: 'F', g: 'G', j: this.h.key('handbrake'), d: this.h.key('door') }), 11);
  }
  end() { if (!this.d) return; this.keep(); this.listen(false); this.d.gang = null; this.d = null; this.brawl = null; this.run++; this.h.body(null); this.h.bare(false); this.h.extra(null); this.h.picture()?.hide(); this.mover = null; this.view.on = false; this.view.dark = 0; }
  private keep() { const s = this.save, d = this.d; if (!d) return; const p = this.h.foot().spot; this.kept.x = p?.x ?? d.car.x; this.kept.y = p?.y ?? d.car.y; this.kept.h = p?.heading ?? d.car.heading; if (this.zero < 0) s.at = { ...this.kept }; s.done = [...this.goals.done]; keepGang(s); }

  // Buttons ------------------------------------------------------------------------------------------------------------
  punch() { const p = this.h.foot().person; if (!this.holds || !p || this.zero >= 0 || p.leap.on) return; this.brawl!.punch(p); }
  guard(on: boolean) { this.hold0.touch = on; }
  /** Buttons of a controller. true = it belongs to the fight. */
  pad(a: Action, down: boolean): boolean { if (!this.holds || !this.h.input().byPad) return false; if (a === 'radioNext') { if (down) this.punch(); return true; } if (a === 'gearDown') { if (down) this.h.foot().jump(); return true; } return false; }
  private listen(on: boolean) { const f = on ? 'addEventListener' : 'removeEventListener'; if (typeof window === 'undefined') return; for (const n of ['keydown', 'keyup'] as const) window[f](n, this.onKey as EventListener, true); for (const n of ['mousedown', 'mouseup'] as const) window[f](n, this.onMouse as EventListener); window[f]('contextmenu', this.onMenu); window[f]('blur', this.onBlur); }
  private onKey = (e: KeyboardEvent) => {
    if (!this.on || !this.h.playing() || (e.target as HTMLElement)?.closest?.('input,textarea,select')) return; const down = e.type === 'keydown', mine = () => { e.preventDefault(); e.stopImmediatePropagation(); }, n = /^Digit([1-3])$/.exec(e.code), o = n && this.view.offers[+n[1] - 1];
    if (o) { mine(); if (down && !e.repeat) this.buy(o.id); return; } if (!down && e.code === 'KeyG') this.hold0.key = false; if (!this.holds) return;
    if (e.code === 'KeyF') { mine(); this.h.input().kind = 'keyboard'; if (down && !e.repeat) this.punch(); } else if (e.code === 'KeyG') { mine(); this.hold0.key = down; }
  };
  private onMouse = (e: MouseEvent) => { if (e.button === 2 && e.type === 'mouseup') this.hold0.mouse = false; if (!this.holds || !this.h.playing() || !document.pointerLockElement || e.type !== 'mousedown') return; if (e.button === 0) this.punch(); else if (e.button === 2) this.hold0.mouse = true; };
  private onMenu = (e: Event) => { if (this.holds && this.h.playing()) e.preventDefault(); };
  private onBlur = () => { this.hold0.key = this.hold0.mouse = this.hold0.touch = false; };

  // The walk, see Rough -------------------------------------------------------------------------------------------------
  pick(p: Person) { return this.d && this.zero < 0 ? nearest(this.d, p) : null; }
  hold(t: Target) { return !!this.d && this.zero < 0 && hold(this.d, t); }
  open(t: Target, p: Person): number {
    gangSound(this.h.bus(), 'swing'); if (!t.driver) return .12; t.driver = false; const d = this.d!, e = d.o.world.edgesNear(p.x, p.y)[0]; this.deed('car', true); if (!e) return .4; const out = p.h + Math.PI, ch = Math.cos(t.h), sh = Math.sin(t.h), x = p.x - ch * .95 + Math.cos(out) * .1, y = p.y - sh * .95 + Math.sin(out) * .1;
    const q: Ped = { x, y, z: d.o.world.surface(x, y, p.z).z, h: out, variant: Math.floor(Math.random() * 10), v: 1.3, phase: 0, cross: null, e, lat: 0, to: 0, s: 0, dir: 1, waitT: -1, last: null, own: .5, now: 0, still: 0, mate: null, slot: 0, bag: false, next: 1e9, want: 0, think: 0, file: 0, held: 0, n: 0 }; d.traffic.peds.push(q); this.brawl!.pulled(q, out); return 1.15;
  }
  take(t: Target): boolean {
    const d = this.d!, was = this.rear, r = change(d, t, this.worn); if (!r) { this.h.note(gw('shut', this.h.lang()), 3); return false; } if (was && r.left) r.left.rear = { ...was, z: d.car.z } as unknown as Agent;
    this.worn = r.look; this.rear = r.rear; const m = MODELS[r.look.model]; this.save.cars++; this.feed({ t: 'took', id: m.id, kind: m.kind }); d.police?.keep(); this.dress(); gangSound(this.h.bus(), 'fall'); this.keep(); return true;
  }
  /** Gives the player the picture of the car: his own model with this paint, or the one of the street. */
  private dress() {
    const l = this.worn, m = MODELS[l.model], own = !!SPECS[m.id] && m.kind !== 'taxi' /* the street has the right roof for it */, run = ++this.run, id = own ? m.id : likeOf(l.model); this.real = false; this.mover = { id: Math.max(1, Math.abs(l.id)), kind: m.kind, model: l.model, tint: l.tint, u: l.u ?? paintNo(l.id), rgb: l.rgb, dent: l.dent, ind: 0, crashed: 0, odo: 0, rear: null, braking: false, siren: false, pitch: 0 } as unknown as Mover;
    this.h.car(id, this.h.colour(l)).then(() => { if (run !== this.run) return; this.h.body(own ? null : { len: lengthOf(l.model), wid: m.wid, h: m.h }); this.real = own; }).catch(e => console.warn('car of the street', e));
  }
  lies(q: Ped) { const s = this.brawl?.of(q)?.state; return s === 'out' || s === 'fall'; }
  feet(w: { x: number; y: number; run: boolean }) {
    const b = this.brawl!, f = b.fists; if (this.zero >= 0 || b.health.v <= 0) { w.x = w.y = 0; return; } if (b.lunge.x || b.lunge.y) { w.x = b.lunge.x; w.y = b.lunge.y; w.run = true; return; } if (f.held > 0) { w.x = w.y = 0; return; } const k = f.move && f.move !== 'kick' ? .25 : f.guard ? .5 : 1; if (k < 1) { w.x *= k; w.y *= k; w.run = false; }
  }
  knocked() { if (this.brawl!.health.hit(45)) this.brawl!.events.push({ t: 'zero' }); }
  picture(f: FootFigure | null, dt: number) { const p = this.h.foot().person; if (f && p) this.h.picture()?.pose(f, this.brawl!, p, dt); }

  // The drive -----------------------------------------------------------------------------------------------------------
  struck(q: Ped, c: { x: number; y: number; heading: number; vx: number }) { const ok = this.brawl!.struck(q, c.x, c.y, c.heading, c.vx); return ok; }
  blast(b: Boom) { this.brawl!.blast(b.x, b.y, b.z, b.size); }
  /** A blast reaches you: thrown over near by, and less strength the nearer it was. In the car that blew up it is the end. */
  felt(b: Boom) {
    const d = this.d, F = this.h.foot(), p = F.person, B = this.brawl; if (!d || !B || this.zero >= 0) return; const at = F.on && p ? p : d.car, l = Math.hypot(at.x - b.x, at.y - b.y), k = b.own && !F.on ? 1 : share(l, HURT * b.size); if (k <= 0 || Math.abs(at.z - b.z) > 4) return; if (F.on && k > .2) F.blast(Math.atan2(at.y - b.y, at.x - b.x)); B.shaken = 1; if (B.health.hit(TAKES.blast * k * (F.on || b.own ? 1 : .35))) { if (!F.on) F.blast(d.car.heading + Math.PI / 2); this.zero = 0; }
  }
  private box(x: number, y: number, z: number, h: number, len: number, wid: number, top: number, v: number) { const b = this.pool[this.boxes.length] ??= {} as Box; b.x = x; b.y = y; b.z = z; b.h = h; b.len = len; b.wid = wid; b.top = top; b.vx = Math.cos(h) * v; b.vy = Math.sin(h) * v; this.boxes.push(b); }
  /** 30 a second, from Drive.watch. */
  step(dt: number, who: { x: number; y: number; z: number; h: number; v: number } | null) {
    const d = this.d!, c = d.car, B = this.brawl!, at = who ?? c, H = this.hold0; this.t += dt; this.z = at.z; B.guard(!!who && (H.key || H.mouse || H.touch || H.pad)); this.boxes.length = 0; this.box(c.x, c.y, c.z, c.heading, c.spec.length, c.spec.width, c.spec.length > 6 ? 2.6 : .95, c.vx);
    for (const a of d.traffic.agents) { if (this.boxes.length >= 8) break; if (Math.abs(a.x - at.x) + Math.abs(a.y - at.y) < 11 + a.len) this.box(a.x, a.y, a.z, a.h, a.len, a.wid, a.len > 6 ? 2.6 : .95, a.v); }
    B.step(dt, who, at, d.traffic.eye?.h ?? c.heading); for (const e of B.events) { this.told(e); this.queue.push(e); } B.events.length = 0; if (this.queue.length > 40) this.queue.splice(0, this.queue.length - 40);
    if (!who) { if (this.rear) haul(this.rear, c, c.spec.length); this.went += Math.abs(c.vx) * dt; if (this.went > 25) { this.feed({ t: 'drove', m: this.went, kind: MODELS[this.worn.model].kind, heat: d.police?.heat.level ?? 0 }); this.went = 0; } }
  }
  private told(e: BrawlEvent) {
    const L = this.h.lang(); if (e.t === 'cash') { this.earn(e.n); this.feed({ t: 'cash', n: e.n }); } else if (e.t === 'deed') this.deed(e.what, e.seen); else if (e.t === 'peace') this.h.note(gw('peace', L), 3); else if (e.t === 'zero' && this.zero < 0) this.zero = 0;
  }
  private deed(what: Deed, seen: boolean) { const l = this.sheet.add(what); if (seen) this.d?.police?.want(l); }
  private pop(text: string, kind: Pop['kind']) { const l = this.view.pops; if (l.length > 3) l.shift(); l.push({ id: ++this.ids, text, kind, t: this.t }); }
  private earn(n: number, word = true) { const s = this.save, r = rankOf(s.earned), L = this.h.lang(); gain(s, n); if (word) this.pop(gw('plus', L, { n: n.toLocaleString('en') }), 'cash'); const q = rankOf(s.earned); if (q > r) { s.best = Math.max(s.best, q); this.pop(gw('rankup', L, { n: RANKS[q].name[L] }), 'news'); } keepGang(s); }
  private feed(f: Fact) { const L = this.h.lang(); for (const g of this.goals.feed(f, this.t)) { this.pop(gw('goal', L, { n: GOALS[g].text[L] }), 'news'); this.earn(GOALS[g].pay); } }
  /** What happens in a chase. Returns the fine. */
  police(e: { what: HeatEvent; level: number }): number { if (e.what === 'lost') { this.sheet.clear(); this.feed({ t: 'lost', level: e.level }); return 0; } if (e.what !== 'caught') return 0; this.sheet.clear(); this.brawl?.clear(); this.brawl?.health.full(); this.feed({ t: 'caught' }); const n = lose(this.save, fineOf(e.level, this.save.cash)); keepGang(this.save); return n; }

  // Spending ------------------------------------------------------------------------------------------------------------
  private look() {
    const d = this.d!, c = d.car, foot = this.h.foot().on, p = this.h.foot().person, l: Offer[] = [], near = (list: Spot[], x: number, y: number, r: number) => list.some(q => Math.abs(q.x - x) < r && Math.abs(q.y - y) < r && Math.hypot(q.x - x, q.y - y) < r);
    if (!foot && Math.abs(c.vx) < 3 && near(this.shops, c.x, c.y, 45)) { l.push({ id: 'paint', price: PAINT }); if (c.damage > .02) l.push({ id: 'fix', price: 40 + Math.round(c.damage * 80) * 10 }); } else if (foot && p && near(this.homes, p.x, p.y, 28)) l.push({ id: 'bed', price: BED });
    const k = l.map(o => o.id + o.price).join(); if (k !== this.offerKey) { this.offerKey = k; this.view.offers = l; }
  }
  buy(id: OfferId) {
    const o = this.view.offers.find(q => q.id === id), d = this.d, L = this.h.lang(), s = this.save; if (!o || !d || this.zero >= 0) return; const heat = d.police?.heat; if (heat?.state === 'caught') return; if (heat?.state === 'chase') { this.h.note(gw('hot', L), 4); return; } if (!pay(s, o.price)) { this.h.note(gw('poor', L), 4); return; } this.pop(gw('minus', L, { n: o.price.toLocaleString('en') }), 'lost'); gangSound(this.h.bus(), 'notes');
    if (id === 'paint') { const list = PAINTS.filter(q => q !== this.worn.rgb); this.worn = { ...this.worn, rgb: list[Math.floor(Math.random() * list.length)] }; d.police?.keep(); this.h.blink(); this.dress(); this.h.note(gw('painted', L), 5); this.feed({ t: 'paint' }); } else if (id === 'fix') { d.car.damage = 0; d.burn.t = -1; this.worn.dent = undefined; if (this.mover) this.mover.dent = 0; this.h.blink(); this.h.note(gw('fixed', L), 4); }
    else { d.police?.quit(); this.sheet.clear(); this.brawl!.clear(); this.brawl!.health.full(); this.h.blink(); this.h.note(gw('slept', L), 5); this.feed({ t: 'slept' }); } this.keep(); this.look();
  }

  // Every picture -------------------------------------------------------------------------------------------------------
  private fill() { const v = this.view, s = this.save, b = this.brawl; v.health = b ? Math.ceil(b.health.v) : FULL; v.cash = s.cash; v.rank = rankOf(s.earned); v.guard = !!b?.fists.guard; }
  frame(dt: number, on: boolean) {
    const d = this.d, B = this.brawl; if (!d || !B) return; const foot = this.h.foot().on, V = this.view, pic = this.h.picture(), I = this.h.input();
    if (on) {
      this.hold0.pad = I.kind === 'gamepad' && !!([...navigator.getGamepads?.() ?? []].find(q => q?.connected)?.buttons[6]?.pressed); for (const e of this.queue) this.show(e, pic); this.queue.length = 0; if ((this.offT -= dt) < 0) { this.offT = .4; this.look(); } if ((this.saveT -= dt) < 0) { this.saveT = 5; this.keep(); } for (let i = V.pops.length - 1; i >= 0; i--) if (this.t - V.pops[i].t > 3.6) V.pops.splice(i, 1); this.dim(dt); this.fill();
    }
    pic?.frame(B, on ? dt : 0); const bare = !this.real && !this.h.cockpit(), m = this.mover; this.h.bare(bare); if (!bare || !m) { this.h.extra(null); return; }
    const c = d.car, w = c.wheels, hurt = c.damage; m.x = c.x; m.y = c.y; m.z = c.z; m.h = c.heading; m.id = foot ? -Math.abs(m.id) : Math.abs(m.id); /* nobody at the wheel */ m.pitch = Math.atan2((w[0] + w[1] - w[2] - w[3]) / 2, c.spec.wheelbase); if (on && !foot) m.odo += c.vx * dt; m.braking = !foot && d.last.brake > .03; m.ind = d.ind === 'left' ? -1 : d.ind === 'right' ? 1 : 0; m.crashed = d.ind === 'hazard' ? 1 : 0; m.dent = hurt > .12 ? 1 + Math.min(.85, hurt) : this.worn.dent ?? 0; m.stage = d.burn.stage(hurt); m.rear = this.rear as unknown as Agent; this.h.extra(m);
  }
  private show(e: BrawlEvent, pic: GangPicture | null) {
    const b = this.h.bus(), me = this.h.foot().person ?? this.d!.car; pic?.event(e, me); if (e.t === 'swing') gangSound(b, 'swing'); else if (e.t === 'blow') { gangSound(b, e.hard ? 'heavy' : 'thud'); this.h.bump(e.mine ? e.hard ? 1 : .55 : e.hard ? 1.2 : .4); this.h.shake(e.mine ? e.hard ? .3 : .16 : .35); } else if (e.t === 'down') gangSound(b, 'fall'); else if (e.t === 'drop') gangSound(b, 'notes'); else if (e.t === 'cash') gangSound(b, 'cash'); else if (e.t === 'scream') gangSound(b, 'gasp'); else if (e.t === 'zero') gangSound(b, 'dark');
  }
  /** Without strength: dark, then the kerb of the nearest hospital. */
  private dim(dt: number) {
    const V = this.view, F = this.h.foot(); if (this.zero < 0) { V.dark = Math.max(0, V.dark - dt / DAWN); return; } const was = this.zero; this.zero += dt; V.dark = Math.min(1, this.zero / DIM); if (was < DIM && this.zero >= DIM) this.wake(); if (this.zero > DIM + NIGHT && (!F.coming || this.zero > 12)) { this.zero = -1; this.h.note(gw('woke', this.h.lang(), { n: this.lit.toLocaleString('en') }), 6); this.keep(); }
  }
  private wake() {
    const d = this.d!, F = this.h.foot(), p = F.person, w = d.o.world, g = d.o.graph; this.lit = hospital(this.save); d.police?.quit(); this.sheet.clear(); this.brawl!.clear(); this.brawl!.health.full(); if (!p || !F.on) return; let best: Spot | null = null, bd = 1e12; for (const q of this.h.places(['hospital'])) { const r = (q.x - p.x) ** 2 + (q.y - p.y) ** 2; if (r < bd) { bd = r; best = q; } }
    const s = best && g.snap(best.x, best.y, { radius: 500 }); if (!s) return; const at = { x: s.x, y: s.y, z: p.z, h: p.h, yaw: p.h };
    F.wake(at, () => { const e = w.edges.get(s.edge); if (!e) return { ...at, z: w.surface(at.x, at.y, w.terrain(at.x, at.y)).z }; const q = w.project(e, s.x, s.y); for (const off of [1.3, 2.2, .7]) for (const side of [q.lat < 0 ? -1 : 1, q.lat < 0 ? 1 : -1]) for (const along of [0, 6, -6, 14, -14]) { const S = Math.max(2, Math.min(e.len - 2, q.s + along)), m = w.at(e, 1, S, side * (halfAt(e, S, side) + off)); if (!p.solid(m.x, m.y, m.z + .1, .35)) return { x: m.x, y: m.y, z: m.z + .15, h: m.h, yaw: m.h }; } const m = w.at(e, 1, q.s, 0); return { x: m.x, y: m.y, z: m.z, h: m.h, yaw: m.h }; });
  }
}
