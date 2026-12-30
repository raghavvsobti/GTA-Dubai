/** Gangster mode: a drive of Explore Dubai with fists, a wallet of its own and every car of the street. This file ties the rules of this folder to the drive, the walk, the police and the screen. */
import { MODELS } from '../../core/models';
import { paintNo } from '../../core/paintNo';
import { Person, type Wish } from '../../core/person';
import { halfAt } from '../../core/tapers';
import { Footing, footing } from '../../core/footing';
import type { Box } from '../../core/ragdoll';
import type { Agent } from '../../core/traffic';
import { SPECS } from '../../core/vehicle';
import type { Ped } from '../../core/walkers';
import type { Mover } from '../../render/fleet';
import type { FootFigure } from '../../render/foot/figure';
import type { Action, Hud, Lang } from '../api';
import type { Drive } from '../drive';
import type { FootTrip, OnFoot, Rough } from '../foot/onFoot';
import type { Input } from '../input';
import type { Hit } from '../foot/down';
import { byOf } from '../khalas/causes';
import type { Fate } from '../khalas/ending';
import { toKerb } from '../khalas/kerb';
import { Solid } from '../../core/solids';
import type { World } from '../../core/world';
import { fineOf, type HeatEvent } from '../police/heat';
import { Brawl, type BrawlEvent } from './brawl';
import { bikeOf } from '../../core/bike';
import { cheats } from '../cheats/store';
import { change, haul, hold, lengthOf, likeOf, nearest, specOf, type Look, type Target } from './cars';
import { trailer } from '../cheats/bring';
import { GOALS, Goals, type Fact } from './goals';
import { Sheet, type Deed } from './heat';
import { FULL, TAKES, type Health } from './health';
import { HURT, PUSH, share, type Boom } from '../../core/blast';
import { Arsenal, ARMS, isGun, isThrown, ORDER, wares, type ArmId } from './arms';
import { finds, kerb, spots, type At, type Find } from './dealer';
import { Guns, type GunEvent, type Sight, type Stuff } from './guns';
import { gain, hospital, lose, pay } from './purse';
import { rankOf, RANKS } from './ranks';
import { Safe, type Spot } from './safe';
import { keepGang, loadGang, type GangSave, keepMode } from './save';
import { gangSound, type Noise } from './sound';
import { BITE, HOT, Reply, SCRATCH } from './reply';
import { Crews, crewName, STING } from './crews';
import { Extras } from './extras';
import type { Board } from './dares';
import { gw } from './text';
import { empty, man, Steal } from './steal';
import type { Theft, TheftEvent } from './theft';

export type OfferId = 'paint' | 'fix' | 'bed' | 'dare' | ArmId;
export interface Offer { id: OfferId; price: number; /** rounds for something you have */ more?: number; /** its own words, and nothing to pay */ name?: string }
/** keys for what can be bought here */ export const OFFER_KEYS = ['Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus'] as const;
export interface Pop { id: number; text: string; kind: 'cash' | 'lost' | 'news'; t: number }
/** What the screen reads, one object that changes in place. */
export interface GangView { on: boolean; health: number; cash: number; rank: number; guard: boolean; offers: Offer[]; pops: Pop[]; /** 0 = clear, 1 = black */ dark: number; /** in the hand, loaded and beside it */ arm: ArmId; loaded: number; beside: number; loading: boolean; aim: boolean; /** half width of the dot, part of the height of the picture */ cone: number; dot: 'person' | 'car' | null; /** something waits for the second press */ bomb: boolean; wheel: boolean; /** out of the car there is something to shoot with */ car: boolean; /** a challenge runs: hits and seconds, '' = none */ run: string }
export interface GangApi {
  readonly view: GangView; readonly save: GangSave; /** goals of today, how far they are, and which are done */ today(): { id: keyof typeof GOALS; at: number; done: boolean }[]; /** "I am 18 or older" */ grown(): void; play(): Promise<void>; /** the car you begin with */ start(car: string): void;
  /** the button for a blow or a shot */ trigger(on: boolean): void; punch(): void; guard(on: boolean): void; arms(): { id: ArmId; has: boolean; n: number }[]; hand(id: ArmId): void; wheel(on?: boolean): void; /** where the van is today */ van(): string; buy(id: OfferId): void; /** clicks into the street are blows now, the mouse stays with the game */ readonly holds: boolean;
}
/** What the pictures need, see render/gang/view.ts. */
export interface GangPicture { event(e: BrawlEvent | GunEvent, me: { x: number; y: number; z: number }): void; /** things on the ground and what is in the hand */ gear(l: readonly Gear[], g: Guns, arm: ArmId, aim: Aim | null): void; frame(b: Brawl, dt: number): void; pose(f: FootFigure, b: Brawl, p: { x: number; y: number; z: number; h: number }, dt: number): void; /** the player takes a car: hands, feet and hips */ steal?(f: FootFigure, t: Theft | null, p: { x: number; y: number; z: number; h: number }, dt: number): void; /** the open door of a car whose shape has none of its own, and glass or dust */ door?(q: Steal['last'], paint: string, dt: number): void; /** a puff of dust or bits of glass */ cloud?(x: number, y: number, z: number, n: number): void; /** boards that stand or fall, and the foot of a ramp */ yard(l: readonly Board[], ramp: { x: number; y: number; z: number; h: number } | null): void; /** the mode is over */ hide(): void }
export interface Gear { arm: ArmId; x: number; y: number; z: number; /** lies there to be found */ find: boolean }
/** the arm is up: which way, and how far 0 to 1 */ export interface Aim { yaw: number; pitch: number }
export interface GangHost {
  drive(): Drive | null; foot(): OnFoot; lang(): Lang; input(): Input; playing(): boolean; day(): number; places(kinds: readonly string[]): Spot[]; note(t: string, s: number): void; key(a: Action): string; go(o: { x: number; y: number } | null, car?: string): Promise<void>;
  car(id: string, colour: string): Promise<void>; /** paint of a car of the street, #rrggbb */ colour(l: Look): string; /** bare: the car of the player is drawn as one of the street, with this length, width and height */ body(size: { len: number; wid: number; h: number } | null): void; bare(on: boolean): void; extra(l: Mover[] | null): void; /** the eye on foot */ eye(): Sight | null; burst(what: Stuff, x: number, y: number, z: number, n: number): void; district(x: number, y: number): string; cockpit(): boolean;
  bus(): { c: AudioContext; out: GainNode } | null; bump(v: number): void; /** the eye comes nearer and lower, 0 to 1 */ close?(v: number): void; shake(s: number): void; blink(): void; picture(): GangPicture | null; /** the one health of the player */ health?: Health; /** points for the small map */ marks?(l: Hud['marks']): void; /** a note is on the screen */ noted?(): boolean; /** the last strength is gone: the stamp and the hospital take over and call risen() at the end */ khalas?(f: Fate): void;
}
const VANS = Math.max(0, MODELS.findIndex(m => m.id === 'van_panel')), VAN = MODELS[VANS]; const SHOPS = ['gas_station'], HOMES = ['apartments'], PAINT = 150, BED = 60, /** every how many houses one is yours */ SOME = 6, /** seconds until it is dark, dark at least, and until you see again */ DIM = .8, NIGHT = 1.1, DAWN = .7;
const NOISE: Partial<Record<TheftEvent, Noise>> = { latch: 'latch', locked: 'locked', glass: 'pane', creak: 'creak', gasp: 'gasp', yields: 'gasp', cloth: 'cloth', grunt: 'grunt', hit: 'thud', kick: 'heavy', thrown: 'shove', sill: 'sill', sit: 'cloth', shut: 'slam', passenger: 'gasp' };
const PAINTS = ['#101418', '#f3f1ea', '#7b1e22', '#12395f', '#caa24a', '#2d5a49', '#8c8f94', '#d8661c', '#5a3d7a', '#e8c9b8'];

export class Gang implements GangApi, Rough {
  readonly view: GangView = { on: false, health: FULL, cash: 0, rank: 0, guard: false, offers: [], pops: [], dark: 0, arm: 'fists', loaded: 0, beside: 0, loading: false, aim: false, cone: 0, dot: null, bomb: false, wheel: false, car: false, run: '' }; guns: Guns | null = null; save: GangSave = loadGang(); brawl: Brawl | null = null; /** how the car you sit in looks */ worn: Look = { model: 0, id: 1 };
  private d: Drive | null = null; private goals = new Goals(0); private sheet = new Sheet(); private safe: Safe | null = null; private shops: Spot[] = []; private homes: Spot[] = []; private t = 0; private z = 0; private boxes: Box[] = []; private pool: Box[] = []; private ids = 0; private hold0 = { key: false, mouse: false, touch: false, pad: false };
  private rear: { x: number; y: number; h: number; len: number } | null = null; private mover: Mover | null = null; private real = true; private run = 0; private went = 0; private offT = 0; private saveT = 0; private zero = -1; private lit = 0; private queue: BrawlEvent[] = []; private kept = { x: 0, y: 0, h: 0 }; private offerKey = '';
  private extras: Extras | null = null; /** share of the normal speed of the picture: slow while you fly off a ramp */ get pace() { return this.d && !this.h.foot().on ? this.extras?.pace ?? 1 : 1; }
  /** people who carry something too */ crews: Crews | null = null; private aimT = 0; private reply: Reply | null = null; private aimed = { x: 0, y: 0, z: 0, v: 0, foot: true }; private fire0 = { key: false, mouse: false, touch: false, pad: false, car: false }; private padWas = false; private softs = false; private news: GunEvent[] = []; private gear: Gear[] = []; private left: { f: Find; at: At | null; t: number }[] = []; private vans: { q: Spot; at: At | null }[] = []; private van0: (Mover & At) | null = null; private solid: World | null = null; private met = false; private more: Mover[] = []; private readonly from = { x: 460, y: 330 };
  constructor(private h: GangHost) {}
  get on() { return !!this.d; } get holds() { return this.on && this.h.foot().on; }

  // Begin and end ------------------------------------------------------------------------------------------------------
  grown() { this.save.adult = true; keepGang(this.save); }
  async play() { if (!this.save.adult) return; keepMode('gang'); await this.h.go(this.save.at, this.save.car || undefined); }
  /** The car you begin with. */ start(car: string) { this.save.car = car; keepGang(this.save); }
  private day() { const n = this.h.day(), s = this.save; if (s.day !== n) { s.day = n; s.done = []; s.found = []; } if (this.goals.day !== n) this.goals = new Goals(n, new Set(s.done)); }
  today() { this.day(); return this.goals.ids.map(id => ({ id, at: this.goals.done.has(id) ? GOALS[id].of : this.goals.at[id] ?? 0, done: this.goals.done.has(id) })); }
  /** The drive is there. id and colour = the car it began with. */
  begin(d: Drive, id: string, colour: string) {
    this.d = d; this.day(); const w = d.o.world, f = new Footing(w), out = footing(), me = new Person(w); this.safe ??= new Safe(this.h.places(['mosque', 'temple', 'church', 'school', 'hospital', 'college_university', 'university'])); if (!this.shops.length) { this.shops = this.h.places(SHOPS); this.homes = this.h.places(HOMES).filter((_, i) => i % SOME === 0); }
    const safe = this.safe, boxes = this.boxes; this.guns = null; this.brawl = new Brawl({ get peds() { return d.traffic.peds; }, get cops() { return d.police?.officers ?? []; }, ground: { floor: (x, y) => f.at(x, y, this.z, out, .3).z, solid: (x, y, z) => me.solid(x, y, z - .1, .06) || w.bed?.(x, y) != null && !w.surface(x, y, z).edge /* nobody is thrown or runs into the water */ }, boxes, peace: (x, y) => safe.at(x, y), rnd: Math.random, fear: (x, y, z, r, why) => { d.nerves?.panic(x, y, z, r, why); if (why === 'shot') { d.moods?.scare(x, y, z, r); this.crews?.heard(x, y); } } }, this.h.health);
    this.worn = { model: Math.max(0, MODELS.findIndex(m => m.id === id)), rgb: colour, id: 1, u: .5 }; this.rear = this.mover = null; this.real = true; this.run++; this.zero = -1; this.t = this.went = 0; this.queue.length = 0; this.sheet.clear(); this.hold0 = { key: false, mouse: false, touch: false, pad: false }; d.gang = this; this.theft = new Steal(d, this.brawl); this.guns = new Guns(d, this.brawl, new Arsenal(this.save.arms), (x, y) => safe.at(x, y)); d.fires = this.guns.fires; this.reply = new Reply(d.o.world, (o, r) => this.guns!.cars(o, r, false), (x, y) => safe.at(x, y)); this.fire0 = { key: false, mouse: false, touch: false, pad: false, car: false }; this.goods(d); this.crews = new Crews(d, this.brawl, (o, r) => this.guns!.cars(o, r, false), (x, y) => safe.at(x, y), this.h.day(), () => d.traffic.clock.hour); d.traffic.walkers.grown = true; for (const q of [...d.traffic.peds]) if (q.kid || q.kin) d.traffic.peds.splice(d.traffic.peds.indexOf(q), 1); if (d.police) d.police.grip = 3; this.extras = new Extras({ d, guns: this.guns, brawl: this.brawl, save: this.save, lang: () => this.h.lang(), note: (t, s) => this.h.note(t, s), pop: (t, k) => this.pop(t, k), earn: n => this.earn(n), feed: q => this.feed(q), want: l => d.police?.want(l), district: (x, y) => this.h.district(x, y), sound: k => gangSound(this.h.bus(), k) }); this.extras.fixer.tell('hello'); const v = this.view; v.on = true; v.offers = []; v.pops = []; v.dark = 0; this.h.body(null); this.h.bare(false); this.fill(); this.listen(true);
    if (!this.save.told) { this.save.told = true; keepGang(this.save); } const k = this.h.input().hands, L = this.h.lang(); this.h.note(k === 'pad' ? gw('pad', L) : k === 'touch' ? gw('touch', L) : gw('keys', L, { f: 'F', g: 'G', j: this.h.key('handbrake'), d: this.h.key('door') }), 8);
  }
  end() { if (!this.d) return; this.theft?.drop(this.h.foot().person); this.theft = null; this.extras?.end(); this.keep(); this.extras = null; this.crews?.clear(); this.crews = null; this.d.traffic.walkers.grown = false; this.h.marks?.(undefined); this.listen(false); this.d.fires = []; this.guns = null; this.view.wheel = this.view.aim = false; const p = this.h.foot().person, c = this.h.foot().cam; if (p) p.face = null; if (c) c.aim = 0; this.d.gang = null; this.d = null; this.brawl = null; this.run++; this.h.body(null); this.h.bare(false); this.h.extra(null); this.h.picture()?.hide(); this.mover = null; this.view.on = false; this.view.dark = 0; }
  private keep() { const s = this.save, d = this.d; if (!d) return; const p = this.h.foot().spot; this.kept.x = p?.x ?? d.car.x; this.kept.y = p?.y ?? d.car.y; this.kept.h = p?.heading ?? d.car.heading; if (this.zero < 0) s.at = { ...this.kept }; s.done = [...this.goals.done]; if (this.guns) s.arms = this.extras?.real ?? this.guns.arms.stock; keepGang(s); }

  // Buttons ------------------------------------------------------------------------------------------------------------
  punch() { const p = this.h.foot().person; if (!this.holds || !p || this.zero >= 0 || p.leap.on) return; this.brawl!.punch(p); }
  guard(on: boolean) { this.hold0.touch = on; }
  /** Down and up of the button. With empty hands or a bat each press is a blow. */
  trigger(on: boolean) { this.fire0.touch = on; if (on) this.press(); } private press() { if (this.holds && !this.armed) this.punch(); } /** something that is fired or thrown is in the hand */ private get armed() { const a = this.guns?.arms.now; return !!a && (isGun(a) || isThrown(a)); }
  arms() { const A = this.guns?.arms; return ORDER.map(id => ({ id, has: !!A?.has(id) || id === 'halwa' && !!this.guns?.bomb, n: ARMS[id].clip ? A?.left(id) ?? 0 : -1 })); }
  hand(id: ArmId) { const G = this.guns; if (!G) return; if (id === 'halwa' && G.bomb) G.arms.now = 'halwa'; else G.arms.take(id); this.wheel(false); this.fill(); gangSound(this.h.bus(), 'notes'); }
  wheel(on = !this.view.wheel) { if (!this.on || on && !this.h.foot().on) return; this.view.wheel = on; if (on) { this.free0(); if (typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock(); } }
  van() { const l = this.spotsOf(), q = l[0]; return q ? this.h.district(q.x, q.y) : ''; }
  private spotsOf() { return spots(this.h.day(), this.h.places(['parking']), this.from); } private free0() { const f = this.fire0, h = this.hold0; f.key = f.mouse = f.touch = f.pad = f.car = h.key = h.mouse = h.touch = h.pad = false; }
  /** Buttons of a controller. true = it belongs to the fight. */
  pad(a: Action, down: boolean): boolean { if (!this.on || !this.h.input().byPad) return false; if (!this.h.foot().on) { if (a === 'radioNext' && this.view.car) { this.fire0.car = down; return true; } return false; } if (a === 'radioNext') { this.fire0.pad = down; if (down) this.press(); return true; } if (a === 'gearDown') { if (down) this.h.foot().jump(); return true; } return false; }
  private listen(on: boolean) { const f = on ? 'addEventListener' : 'removeEventListener'; if (typeof window === 'undefined') return; for (const n of ['keydown', 'keyup'] as const) window[f](n, this.onKey as EventListener, true); for (const n of ['mousedown', 'mouseup'] as const) window[f](n, this.onMouse as EventListener); window[f]('contextmenu', this.onMenu); window[f]('blur', this.onBlur); }
  private onKey = (e: KeyboardEvent) => {
    /* a code is being typed: its letters are no keys of the fight, but a key let go is let go */ if (cheats.state.value.line) { if (e.type === 'keyup') { if (e.code === 'KeyG') this.hold0.key = false; if (e.code === 'KeyF' || e.code === 'KeyB') this.fire0.key = false; } return; }
    if (!this.on || !this.h.playing() || (e.target as HTMLElement)?.closest?.('input,textarea,select')) return; const down = e.type === 'keydown', mine = () => { e.preventDefault(); e.stopImmediatePropagation(); }, n = /^Digit([1-6])$/.exec(e.code), o = this.view.offers[OFFER_KEYS.indexOf(e.code as 'Digit7')];
    if (o) { mine(); if (down && !e.repeat) this.buy(o.id); return; } if (!down && e.code === 'KeyG') this.hold0.key = false; if (!down && (e.code === 'KeyF' || e.code === 'KeyB')) this.fire0.key = false; if (this.view.wheel && e.code === 'Escape') { mine(); if (down) this.wheel(false); return; } if (!this.h.foot().on) { if (e.code === 'KeyB' && this.view.car) { mine(); this.fire0.key = down; } return; } if (!this.holds) return; if (n) { mine(); if (down && !e.repeat && this.guns!.key(+n[1])) { this.view.wheel = false; this.fill(); } return; } if (e.code === 'KeyR' || e.code === 'KeyQ') { mine(); if (down && !e.repeat) { if (e.code === 'KeyQ') this.wheel(); else if (this.guns!.arms.reload()) gangSound(this.h.bus(), 'reload'); } return; }
    if (e.code === 'KeyF') { mine(); this.h.input().kind = 'keyboard'; this.fire0.key = down; if (down && !e.repeat) this.press(); } else if (e.code === 'KeyG') { mine(); this.hold0.key = down; }
  };
  private onMouse = (e: MouseEvent) => { if (e.type === 'mouseup') { if (e.button === 2) this.hold0.mouse = false; else if (e.button === 0) this.fire0.mouse = false; } if (!this.holds || !this.h.playing() || !document.pointerLockElement || e.type !== 'mousedown') return; if (e.button === 0) { this.fire0.mouse = true; this.press(); } else if (e.button === 2) this.hold0.mouse = true; };
  private onMenu = (e: Event) => { if (this.holds && this.h.playing()) e.preventDefault(); };
  private onBlur = () => { this.free0(); };

  // The walk, see Rough -------------------------------------------------------------------------------------------------
  pick(p: Person) { return this.d && this.zero < 0 ? nearest(this.d, p) : null; }
  hold(t: Target) { if (!this.d || this.zero >= 0) return false; if (this.theft?.leaves(t, this.t)) return false; return hold(this.d, t); }
  /** the movement of a theft, see steal.ts */ private theft: Steal | null = null;
  open(t: Target, p: Person): number { const n = this.theft!.begin(t, p); if (t.driver) { t.driver = false; this.deed('car', true); } return n; }
  steal(dt: number, wish: Wish, p: Person, quick: boolean) { const S = this.theft; return S ? S.step(dt, wish, p, quick) : 'off'; }
  drop() { this.theft?.drop(this.h.foot().person); }
  take(t: Target): boolean {
    const d = this.d!, was = this.rear, cash = t.agent, clean = !this.theft?.now; this.drop0(); const r = change(d, t, this.worn); if (!r) { this.h.note(gw('shut', this.h.lang()), 3); return false; } if (was && r.left) r.left.rear = { ...was, z: d.car.z } as unknown as Agent;
    this.worn = r.look; this.rear = r.rear; if (cash) this.extras?.van.taken(cash); const m = MODELS[r.look.model]; this.save.cars++; this.feed({ t: 'took', id: m.id, kind: m.kind }); d.police?.keep(); this.dress(); if (!clean) gangSound(this.h.bus(), 'fall'); this.keep(); return true;
  }
  /** The car is taken before the movement has ended: the driver lies beside it. */ private drop0() { const S = this.theft, T = S?.now; if (!S || !T) return; S.finish(); }
  /** Gives the player the picture of the car: his own model with this paint, or the one of the street. */
  /** where a shot of yours ends, see cheats */ lands: ((p: { x: number; y: number; z: number }) => void) | null = null;
  /** The car has been repaired by somebody else than the garage. */ mended() { if (!this.d) return; this.worn.dent = undefined; if (this.mover) this.mover.dent = 0; this.guns?.mended(); }
  /** Another car under you, where yours stands. */ wear(model: number) { const d = this.d; if (!d || model < 0) return; d.police?.keep(); this.worn = { model, id: 1, u: .5 }; this.rear = trailer(model, d.car); d.car.spec = specOf(model); d.car.damage = 0; d.burn.t = d.burn.blown = -1; d.car.place(d.car.x, d.car.y, d.car.heading, d.car.z); d.locate(); this.mended(); this.dress(); }
  private dress() {
    const l = this.worn, m = MODELS[l.model], two = bikeOf(m.id), own = !!two || !!SPECS[m.id] && m.kind !== 'taxi' /* the street has the right roof for it */, run = ++this.run, id = two ?? (own ? m.id : likeOf(l.model)); this.real = false; this.mover = { id: Math.max(1, Math.abs(l.id)), kind: m.kind, model: l.model, tint: l.tint, u: l.u ?? paintNo(l.id), rgb: l.rgb, dent: l.dent, ind: 0, crashed: 0, odo: 0, rear: null, braking: false, siren: false, pitch: 0 } as unknown as Mover;
    this.h.car(id, this.h.colour(l)).then(() => { if (run !== this.run) return; this.h.body(own ? null : { len: lengthOf(l.model), wid: m.wid, h: m.h }); this.real = own; }).catch(e => console.warn('car of the street', e));
  }
  lies(q: Ped) { const s = this.brawl?.of(q)?.state; return s === 'out' || s === 'fall'; }
  feet(w: { x: number; y: number; run: boolean }) {
    const b = this.brawl!, f = b.fists; const p = this.h.foot().person; if (p && !this.theft?.now) p.face = this.aiming ? this.h.foot().cam?.yaw ?? null : null; if (this.zero >= 0 || b.health.v <= 0) { w.x = w.y = 0; if (p) p.face = null; return; } if (this.aiming) { w.run = false; if (this.calm) { w.x *= .8; w.y *= .8; } return; } if (b.lunge.x || b.lunge.y) { w.x = b.lunge.x; w.y = b.lunge.y; w.run = true; return; } if (f.held > 0) { w.x = w.y = 0; return; } const k = f.move && f.move !== 'kick' ? .25 : f.guard ? .5 : 1; if (k < 1) { w.x *= k; w.y *= k; w.run = false; }
  }
  knocked(k?: Hit) { const B = this.brawl!; this.drop(); if (this.zero >= 0) return; B.shaken = Math.max(B.shaken, k?.blow === 'stumble' ? .3 : 1); if (B.health.hit(k?.hurt ?? 45, false, k?.from ?? null)) this.fate({ cause: 'runover', by: k && byOf(k.kind), kmh: k?.kmh }); }
  /** what it was that took the last strength */ private why: Fate | null = null;
  private fate(f: Fate) { if (this.zero >= 0) return; this.why = f; this.brawl!.events.push({ t: 'zero' }); }
  picture(f: FootFigure | null, dt: number) { const p = this.h.foot().person, P = this.h.picture(); if (f && p && P) { P.pose(f, this.brawl!, p, dt); P.steal?.(f, this.theft?.now ?? null, p, dt); } }

  // The street ----------------------------------------------------------------------------------------------------------
  /** Somebody has called the police and said where. */ called() { if (this.d && this.zero < 0) this.deed('blow', true); }
  /** Somebody will not put up with it. */ brave(q: Ped) { if (this.d && !this.safe?.at(q.x, q.y)) this.brawl!.dare(q); }
  /** A driver leaves the car where it stands and runs. */
  bail(a: Agent) {
    const d = this.d; if (!d || !d.traffic.agents.includes(a) || a.rear || a.tow) return; const e = d.o.world.edgesNear(a.x, a.y)[0]; if (!e) return; const c = Math.cos(a.h), s = Math.sin(a.h), w = a.wid / 2 + .55, x = a.x - s * w, y = a.y + c * w, z = d.o.world.surface(x, y, a.z + .3).z; if (Math.abs(z - a.z) > .8) return;
    empty(d, a); const q = man(d, x, y, z, a.h + Math.PI / 2); if (q) this.brawl!.flee(q);
  }
  // The drive -----------------------------------------------------------------------------------------------------------
  struck(q: Ped, c: { x: number; y: number; heading: number; vx: number }) { const ok = this.brawl!.struck(q, c.x, c.y, c.heading, c.vx); return ok; }
  blast(b: Boom) {
    this.brawl!.blast(b.x, b.y, b.z, b.size, b.mine); const R = PUSH * b.size; for (const u of this.d!.police?.units ?? []) { const l = Math.hypot(u.x - b.x, u.y - b.y); if (l >= R || Math.abs(u.z - b.z) > 4) continue; const k = share(l, R), a = Math.atan2(u.y - b.y, u.x - b.x); u.vx += Math.cos(a) * 9 * k; u.vy += Math.sin(a) * 9 * k; u.w += (Math.random() - .5) * 3 * k; u.knock = Math.max(u.knock, .4 + k); u.damage = Math.min(1, u.damage + .2 + k * 1.1); if (u.damage >= 1 && u.mode !== 'wreck') { u.mode = 'wreck'; u.siren = false; } }
    if (b.mine) this.deed('blast', true);
  }
  /** looks over the shoulder, and: the arm is up, also for a moment after a shot */ private get calm() { const H = this.hold0; return this.armed && (H.key || H.mouse || H.touch || H.pad); } private get aiming() { return this.holds && this.armed && this.zero < 0 && (this.calm || (this.guns?.up ?? 0) > 0) && !this.h.foot().person?.leap.on; }
  /** A blast reaches you: thrown over near by, and less strength the nearer it was. In the car that blew up it is the end. */
  felt(b: Boom) {
    const d = this.d, F = this.h.foot(), p = F.person, B = this.brawl; if (!d || !B || this.zero >= 0) return; const at = F.on && p ? p : d.car, l = Math.hypot(at.x - b.x, at.y - b.y), k = b.own && !F.on ? 1 : share(l, HURT * b.size); if (k <= 0 || Math.abs(at.z - b.z) > 4) return; if (F.on && k > .2) F.blast(Math.atan2(at.y - b.y, at.x - b.x)); B.shaken = 1; if (B.health.hit(TAKES.blast * k * (F.on || b.own ? 1 : .35), false, l > .5 ? Math.atan2(b.y - at.y, b.x - at.x) : null)) { this.why = { cause: b.own && !F.on ? 'burned' : 'blast' }; if (!F.on) F.blast(d.car.heading + Math.PI / 2); this.zero = 0; }
  }
  /** No strength left in the water, or still in the car when it went down. */
  drowned() { if (cheats.on('NOKHALAS')) return; if (this.d && this.zero < 0) { this.brawl!.health.hit(999); this.why = { cause: 'drowned' }; this.zero = 0; } }
  /** Ended by something that only the drive knows: a crash, a fall, the sun. */
  ended(f: Fate) { if (cheats.on('NOKHALAS')) return; if (this.d && this.zero < 0) { this.brawl!.health.hit(999); this.why = f; this.zero = 0; } }
  /** Off the bike, v = how hard it hit. */
  thrown(v: number) { const B = this.brawl; if (!this.d || !B || this.zero >= 0) return; B.shaken = 1; if (B.health.hit(Math.min(95, v * 3.2))) this.fate({ cause: 'crash', by: 'bike', kmh: v * 3.6 }); }
  private box(x: number, y: number, z: number, h: number, len: number, wid: number, top: number, v: number) { const b = this.pool[this.boxes.length] ??= {} as Box; b.x = x; b.y = y; b.z = z; b.h = h; b.len = len; b.wid = wid; b.top = top; b.vx = Math.cos(h) * v; b.vy = Math.sin(h) * v; this.boxes.push(b); }
  /** 30 a second, from Drive.watch. */
  step(dt: number, who: { x: number; y: number; z: number; h: number; v: number } | null) {
    const d = this.d!, c = d.car, B = this.brawl!, at = who ?? c, H = this.hold0; this.t += dt; this.z = at.z; const G = this.guns!, F = this.fire0; B.club = G.arms.now === 'bat' ? ARMS.bat.n : 0; B.guard(!!who && !this.armed && (H.key || H.mouse || H.touch || H.pad)); this.boxes.length = 0; this.box(c.x, c.y, c.z, c.heading, c.spec.length, c.spec.width, c.spec.length > 6 ? 2.6 : .95, c.vx);
    for (const a of d.traffic.agents) { if (this.boxes.length >= 8) break; if (Math.abs(a.x - at.x) + Math.abs(a.y - at.y) < 11 + a.len) this.box(a.x, a.y, a.z, a.h, a.len, a.wid, a.len > 6 ? 2.6 : .95, a.v); }
    B.step(dt, who, at, d.traffic.eye?.h ?? c.heading); for (const e of B.events) { this.told(e); this.queue.push(e); } B.events.length = 0; if (this.queue.length > 40) this.queue.splice(0, this.queue.length - 40);
    const trig = this.zero < 0 && B.health.v > 0 && !this.view.wheel && (F.key || F.mouse || F.touch || F.pad || F.car), I = this.h.input().kind; this.softs = I !== 'keyboard'; const eye = who ? this.h.eye() : null, was = G.arms.loading; if (!who || eye) G.step(dt, who ?? { x: c.x, y: c.y, z: c.z, h: c.heading }, eye, trig && (!who || this.armed && !this.h.foot().person?.leap.on), this.calm, this.softs); if (was < 0 && G.arms.loading >= 0) this.news.push({ t: 'click' }); for (const e of G.events) { if (e.t === 'deed') this.deed(e.what, e.seen); else if (e.t === 'peace') this.h.note(gw('peace', this.h.lang()), 3); else if (e.t === 'mark') this.extras?.dares.hit(e.b); this.news.push(e); } G.events.length = 0; if (this.news.length > 40) this.news.splice(0, this.news.length - 40);
    this.answer(dt, who, at); if (who) { const n = G.heatAt(who, dt); if (n && B.health.hit(n)) this.fate({ cause: 'burned' }); }
    this.corner(dt, who, at); if (this.zero < 0) this.extras?.step(dt, at, !!who, !d.police?.heat.on);
    if (!who) { if (this.rear) haul(this.rear, c, c.spec.length); this.went += Math.abs(c.vx) * dt; if (this.went > 25) { this.feed({ t: 'drove', m: this.went, kind: MODELS[this.worn.model].kind, heat: d.police?.heat.level ?? 0 }); this.went = 0; } }
  }
  /** The crews and guards near you, and what a drawn weapon does to those who see it. */
  private corner(dt: number, who: { v: number } | null, at: { x: number; y: number; z: number }) {
    const X = this.crews, B = this.brawl!, d = this.d!, c = d.car, a = this.aimed; if (!X) return; a.x = at.x; a.y = at.y; a.z = at.z; a.v = Math.abs(who ? who.v : c.vx); a.foot = !!who; const h = who ? this.h.foot().cam?.yaw ?? this.h.foot().person?.h ?? 0 : c.heading, up = !!who && this.aiming;
    if (up && (this.aimT -= dt) <= 0) { this.aimT = .9; d.nerves?.panic(at.x + Math.cos(h) * 5, at.y + Math.sin(h) * 5, at.z, 9, 'shot', 1); } const { hits, from } = X.step(dt, a, h, up, this.news); if (X.news) { this.h.note(gw('corner', this.h.lang(), { n: crewName(X.news.crew, this.h.lang()) }), 4); X.news = null; } if (!hits || this.zero >= 0) return;
    if (!who) { c.damage = Math.min(.95, c.damage + hits * SCRATCH); return; } B.shaken = .7; this.h.shake(.2); if (B.health.hit(hits * STING, false, from)) this.fate({ cause: 'shot' });
  }
  /** Officers shoot back. In a car the car takes it, on foot you do. */
  private answer(dt: number, who: { v: number } | null, at: { x: number; y: number; z: number }) {
    const P = this.d!.police, R = this.reply, B = this.brawl!; if (!P || !R || this.zero >= 0) return; const c = this.d!.car, a = this.aimed; a.x = at.x; a.y = at.y; a.z = at.z; a.v = Math.abs(who ? who.v : c.vx); a.foot = !!who; const n = R.step(dt, P.heat.level, P.heat.state === 'chase', !!who && this.armed, a, P.officers, this.news); for (const o of R.up) B.aims(o); if (!n) return;
    if (!who) { c.damage = Math.min(.95, c.damage + n * SCRATCH); return; } B.shaken = .7; this.h.shake(.2); if (B.health.hit(n * BITE, false, R.up.length ? Math.atan2(R.up[0].y - at.y, R.up[0].x - at.x) : null)) this.fate({ cause: 'shot', by: 'police' });
  }
  private told(e: BrawlEvent) {
    const L = this.h.lang(); if (e.t === 'cash') { this.earn(e.n); this.feed({ t: 'cash', n: e.n }); } else if (e.t === 'deed') this.deed(e.what, e.seen); else if (e.t === 'peace') this.h.note(gw('peace', L), 3); else if (e.t === 'zero' && this.zero < 0) this.zero = 0;
  }
  private deed(what: Deed, seen: boolean) { if (this.reply && (what === 'shot' || what === 'blast')) this.reply.hot = HOT; const l = this.sheet.add(what); /* on waste ground nobody minds */ if (seen && !this.extras?.busy) this.d?.police?.want(l); }
  private pop(text: string, kind: Pop['kind']) { const l = this.view.pops; if (l.length > 3) l.shift(); l.push({ id: ++this.ids, text, kind, t: this.t }); }
  private earn(n: number, word = true) { const s = this.save, r = rankOf(s.earned), L = this.h.lang(); gain(s, n); if (word) this.pop(gw('plus', L, { n: n.toLocaleString('en') }), 'cash'); const q = rankOf(s.earned); if (q > r) { s.best = Math.max(s.best, q); this.pop(gw('rankup', L, { n: RANKS[q].name[L] }), 'news'); this.extras?.fixer.tell('rank'); } keepGang(s); }
  private feed(f: Fact) { const L = this.h.lang(); for (const g of this.goals.feed(f, this.t)) { this.pop(gw('goal', L, { n: GOALS[g].text[L] }), 'news'); this.earn(GOALS[g].pay); } }
  /** What happens in a chase. Returns the fine. */
  police(e: { what: HeatEvent; level: number }): number { if (e.what === 'lost') { this.sheet.clear(); this.extras?.fixer.tell('free'); this.feed({ t: 'lost', level: e.level }); return 0; } if (e.what !== 'caught') return 0; this.extras?.stop(); this.sheet.clear(); this.drop(); this.brawl?.clear(); this.brawl?.health.full(); this.feed({ t: 'caught' }); const n = lose(this.save, fineOf(e.level, this.save.cash)); keepGang(this.save); return n; }

  // Spending ------------------------------------------------------------------------------------------------------------
  private look() {
    const d = this.d!, c = d.car, foot = this.h.foot().on, p = this.h.foot().person, l: Offer[] = []; this.around(foot && p ? p : c); if (foot && p && this.van0 && Math.hypot(p.x - this.van0.x, p.y - this.van0.y) < 6.5) { for (const w of wares(this.guns!.arms)) l.push({ id: w.arm, price: w.price, more: w.more ? ARMS[w.arm].pack : 0 }); if (!this.met) { this.met = true; this.h.note(gw('hello', this.h.lang()), 5); } } else this.met = false; const near = (list: Spot[], x: number, y: number, r: number) => list.some(q => Math.abs(q.x - x) < r && Math.abs(q.y - y) < r && Math.hypot(q.x - x, q.y - y) < r);
    if (!foot && Math.abs(c.vx) < 3 && near(this.shops, c.x, c.y, 45)) { l.push({ id: 'paint', price: PAINT }); if (c.damage > .02) l.push({ id: 'fix', price: 40 + Math.round(c.damage * 80) * 10 }); } else if (foot && p && near(this.homes, p.x, p.y, 28) && !l.length) l.push({ id: 'bed', price: BED }); const q = d.police?.heat.on ? null : this.extras?.offer(foot); if (q) l.unshift({ id: 'dare', price: 0, name: q.name[this.h.lang()] });
    const k = l.map(o => o.id + o.price + (o.more ?? '')).join(); if (k !== this.offerKey) { this.offerKey = k; this.view.offers = l; }
  }
  /** The van and what lies about, when you come near. */
  private goods(d: Drive) {
    this.vans = this.spotsOf().map(q => ({ q, at: null })); this.van0 = null; this.left = finds(this.save.day, this.h.places(['park'])).filter(f => !this.save.found.includes(f.id)).map(f => ({ f, at: null, t: 0 })); const w = d.o.world, L = this.h.lang();
    /* the first one lies near the place where you begin */ if (!this.save.arms.karak && !this.save.found.includes(-1)) this.left.unshift({ f: { x: NaN, y: NaN, kind: 'first', arm: 'karak', n: 24, id: -1 }, at: null, t: 0 });
    if (this.solid !== w) { this.solid = w; w.solids.add((x0, y0, x1, y1, put) => { const v = this.on && this.d?.o.world === w ? this.van0 : null; if (v && v.x > x0 - 4 && v.x < x1 + 4 && v.y > y0 - 4 && v.y < y1 + 4) put(v.x, v.y, v.h, VAN.len, VAN.wid, v.z, v.z + VAN.h, Solid.MODEL); }); } const n = this.van(); if (n && this.save.told) this.h.note(gw('dealer', L, { n }), 7);
  }
  private around(at: { x: number; y: number; z: number }) {
    const d = this.d!, w = d.o.world, g = d.o.graph, G = this.guns!, me = this.h.foot().person ?? (this.eyes ??= new Person(w)), free = (r: number) => (x: number, y: number, z: number) => !me.solid(x, y, z, r) && !w.parked.cars(x, y, r + 2.4).length;
    for (const v of this.vans) { const l = Math.hypot(v.q.x - at.x, v.q.y - at.y); if (!v.at && l < 260 && l > 12) v.at = kerb(w, g, v.q.x, v.q.y, free(1.2), [1.2, 1.8, 3]); if (v.at && l < 300) { if (this.van0?.x !== v.at.x) { this.van0 = { id: -7, kind: 'van', model: VANS, tint: undefined, u: .37, rgb: '#e9e6dc', ind: 0, crashed: 0, odo: 0, rear: null, braking: false, siren: false, pitch: 0, ...v.at } as unknown as Mover & At; w.solids.renew([v.at.x, v.at.y]); } break; } }
    let n = 0; this.gear.length = 0; const F = this.h.foot(); for (let i = this.left.length - 1; i >= 0; i--) { const q = this.left[i]; if (q.f.x !== q.f.x) { q.f.x = at.x + 38; q.f.y = at.y + 22; } const l = Math.hypot((q.at ?? q.f).x - at.x, (q.at ?? q.f).y - at.y); if (l > 150) continue; if (!q.at && (q.t -= .4) <= 0) { q.t = 3; q.at = kerb(w, g, q.f.x, q.f.y, free(.3), [2.1, 1.5, 3], 160); } if (!q.at) continue;
      if (F.on && l < 1.5 && Math.abs(q.at.z - at.z) < 1.5) { const L = this.h.lang(); if (!G.arms.add(q.f.arm, q.f.n)) { if (!this.met) this.h.note(gw('full', L), 3); } else { this.left.splice(i, 1); this.save.found.push(q.f.id); this.pop(gw('found', L, { n: ARMS[q.f.arm].name[L] }), 'news'); gangSound(this.h.bus(), 'notes'); if (G.arms.now === 'fists') { G.arms.take(q.f.arm); if (isGun(q.f.arm)) this.help(); } this.keep(); continue; } } if (n < 4) { n++; this.gear.push({ arm: q.f.arm, x: q.at.x, y: q.at.y, z: q.at.z, find: true }); } }
  }
  private eyes: Person | null = null; private helped = false; private help() { if (this.helped || this.h.input().hands !== 'keys') return; this.helped = true; this.h.note(gw('guns_keys', this.h.lang(), { g: 'G' }), 8); }
  buy(id: OfferId) {
    const o = this.view.offers.find(q => q.id === id), d = this.d, L = this.h.lang(), s = this.save; if (!o || !d || this.zero >= 0) return; const heat = d.police?.heat; if (heat?.state === 'caught') return; if (id === 'dare') { this.extras?.begin(); this.fill(); this.look(); return; } if (id in ARMS) { this.deal(id as ArmId, o); return; } if (heat?.state === 'chase') { this.h.note(gw('hot', L), 4); return; } if (!pay(s, o.price)) { this.h.note(gw('poor', L), 4); return; } this.pop(gw('minus', L, { n: o.price.toLocaleString('en') }), 'lost'); gangSound(this.h.bus(), 'notes');
    if (id === 'paint') { const list = PAINTS.filter(q => q !== this.worn.rgb); this.worn = { ...this.worn, rgb: list[Math.floor(Math.random() * list.length)] }; d.police?.keep(); this.h.blink(); this.dress(); this.h.note(gw('painted', L), 5); this.feed({ t: 'paint' }); } else if (id === 'fix') { d.car.damage = 0; d.burn.t = -1; this.worn.dent = undefined; if (this.mover) this.mover.dent = 0; this.h.blink(); this.h.note(gw('fixed', L), 4); }
    else { d.police?.quit(); this.sheet.clear(); this.brawl!.clear(); this.brawl!.health.full(); this.h.blink(); this.h.note(gw('slept', L), 5); this.feed({ t: 'slept' }); } this.keep(); this.look();
  }

  private deal(a: ArmId, o: Offer) { const G = this.guns!, L = this.h.lang(); if (this.save.cash < o.price) { this.h.note(gw('poor', L), 4); return; } if (!G.arms.add(a, o.more || (ARMS[a].clip ? ARMS[a].pack : 0))) { this.h.note(gw('full', L), 3); return; } pay(this.save, o.price); this.pop(gw('minus', L, { n: o.price.toLocaleString('en') }), 'lost'); gangSound(this.h.bus(), 'cash'); if (!o.more) { G.arms.take(a); if (isGun(a)) this.help(); } this.keep(); this.look(); this.fill(); }

  // Every picture -------------------------------------------------------------------------------------------------------
  private fill() { const v = this.view, s = this.save, b = this.brawl; v.run = this.extras?.line ?? ''; v.health = b ? Math.ceil(b.health.v) : FULL; v.cash = s.cash; v.rank = rankOf(s.earned); v.guard = !!b?.fists.guard; const G = this.guns; if (!G) return; const A = G.arms; v.arm = A.now; v.loaded = A.loaded; v.beside = A.beside; v.loading = A.loading >= 0; v.aim = this.aiming; v.cone = this.aiming ? A.cone(this.calm) : 0; v.dot = G.on; v.bomb = !!G.bomb; v.car = !this.h.foot().on && (v.bomb || (['samoom', 'karak'] as const).some(k => A.left(k) > 0)); }
  frame(dt: number, on: boolean) {
    const d = this.d, B = this.brawl; if (!d || !B) return; const foot = this.h.foot().on, V = this.view, pic = this.h.picture(), I = this.h.input();
    if (on) {
      this.hold0.pad = I.kind === 'gamepad' && !!([...navigator.getGamepads?.() ?? []].find(q => q?.connected)?.buttons[6]?.pressed); this.stick(foot); for (const e of this.news) this.seen(e, pic); this.news.length = 0; this.heard(pic); this.closeAt(this.brawl!, foot); for (const e of this.queue) this.show(e, pic); this.queue.length = 0; if ((this.offT -= dt) < 0) { this.offT = .4; this.look(); } if ((this.saveT -= dt) < 0) { this.saveT = 5; this.keep(); } for (let i = V.pops.length - 1; i >= 0; i--) if (this.t - V.pops[i].t > 3.6) V.pops.splice(i, 1); this.dim(dt); this.fill(); const X = this.extras; if (X) { this.h.marks?.(X.map()); const t = X.fixer.step(dt, this.zero < 0 && !d.police?.heat.on && !this.h.noted?.(), this.h.lang()); if (t) { this.h.note(t, 7); gangSound(this.h.bus(), 'notes'); } }
    }
    const J = this.extras?.jumps, R = J?.lot(); pic?.yard(this.extras?.dares.boards ?? [], R && J ? { x: R.x, y: R.y, z: J.z, h: R.h } : null); pic?.frame(B, on ? dt : 0); const Q = this.theft?.last; pic?.door?.(Q ?? null, Q ? this.doorPaint(Q) : '', on ? dt : 0); const bare = !this.real && !this.h.cockpit(), m = this.mover; this.h.bare(bare); const cam = this.h.foot().cam, G = this.guns!, aim = this.aiming; if (cam) { cam.aim = foot && aim ? this.calm ? 1 : .35 : 0; if (G.kick) { if (foot) cam.push(G.kick, (Math.random() - .5) * G.kick * .5); G.kick = 0; } if (foot && on && this.softs && this.calm) { const s = this.h.eye(), k = s && G.assist(s, .11); if (k) { const u = Math.min(1, dt * 4.5); cam.nudge(k.yaw * u, -k.pitch * u); } } } const s = foot && aim ? this.h.eye() : null; pic?.gear(this.gear, G, foot && this.zero < 0 ? G.arms.now : 'fists', s && { yaw: s.yaw, pitch: s.pitch }); const L = this.more; L.length = 0; if (this.van0) L.push(this.van0); if (!bare || !m) { this.h.extra(L.length ? L : null); return; }
    const c = d.car, w = c.wheels, hurt = c.damage; m.x = c.x; m.y = c.y; m.z = c.z; m.h = c.heading; m.id = foot ? -Math.abs(m.id) : Math.abs(m.id); /* nobody at the wheel */ m.pitch = Math.atan2((w[0] + w[1] - w[2] - w[3]) / 2, c.spec.wheelbase); if (on && !foot) m.odo += c.vx * dt; m.braking = !foot && d.last.brake > .03; m.ind = d.ind === 'left' ? -1 : d.ind === 'right' ? 1 : 0; m.crashed = d.ind === 'hazard' ? 1 : 0; m.dent = hurt > .12 ? 1 + Math.min(.85, hurt) : this.worn.dent ?? 0; m.stage = d.burn.stage(hurt); m.rear = this.rear as unknown as Agent; L.push(m); this.h.extra(L);
  }
  /** What a theft sounds like. */
  private closeAt(b: Brawl, on: boolean) { const p = this.h.foot().person; let v = 0; if (on && p && !this.aiming) { if (this.theft?.now) v = 1; else if (b.fists.move || b.fists.guard) v = .75; else if (b.cases.some(c => (c.state === 'fight' || c.state === 'hit') && Math.abs(c.q.x - p.x) + Math.abs(c.q.y - p.y) < 4)) v = .75; } this.h.close?.(v); }
  /** A body has flown against a car: a dent, and its alarm. */
  private dentAt(x: number, y: number) { const d = this.d; if (!d) return; for (const a of d.traffic.agents) { const X = x - a.x, Y = y - a.y, c = Math.cos(a.h), s = Math.sin(a.h); if (Math.abs(X * c + Y * s) > a.len / 2 + .4 || Math.abs(Y * c - X * s) > a.wid / 2 + .4) continue; /* which eighth from the nose to the right, and how deep, as in core/wrecks.ts */ { const at = (Math.round(Math.atan2(-(Y * c - X * s) / (a.wid / 2), (X * c + Y * s) / (a.len / 2)) / (Math.PI / 4)) + 8) % 8; if ((a.dent ?? 0) % 1 < .3) a.dent = at + .3; } a.hold = Math.max(a.hold, 2); break; } d.moods?.bump(x, y, 3, true); }
  private heard(pic: GangPicture | null) {
    const S = this.theft; if (!S) return; const b = this.h.bus(), p = this.h.foot().person; for (const e of S.news()) {
      const n = NOISE[e]; if (n) gangSound(b, n); if (e === 'hit') { this.brawl!.shaken = 1; this.h.shake(.3); this.h.bump(.9); if (this.brawl!.health.hit(TAKES.fist)) this.fate({ cause: 'fight' }); } else if (e === 'grunt' || e === 'glass' || e === 'kick') this.h.bump(e === 'grunt' ? .5 : .8); else if (e === 'thrown') { const q = S.him; if (q) pic?.cloud?.(q.x, q.y, q.z - .3, 10); }
      if (p && e === 'glass') { this.h.burst('glass', p.x + Math.cos(p.h) * .5, p.y + Math.sin(p.h) * .5, p.z + 1.2, 14); this.deed('car', true); } if (p && e === 'alarm') this.d?.moods?.bump(p.x, p.y, 4, true);
    }
  }
  private paints = { of: null as object | null, hex: '#888888' }; /** The paint of the car whose door is open. */ private doorPaint(q: NonNullable<Steal['last']>) { const P = this.paints; if (P.of !== q.car) { P.of = q.car; const t = this.theft?.target, a = t?.agent; P.hex = this.h.colour(a ? { model: a.model, tint: a.tint, u: a.u, rgb: a.rgb, id: a.id } : { model: q.car.model, id: 1, u: .5 }); } return P.hex; }
  private show(e: BrawlEvent, pic: GangPicture | null) {
    const b = this.h.bus(), me = this.h.foot().person ?? this.d!.car; pic?.event(e, me); if (e.t === 'swing' || e.t === 'miss') gangSound(b, 'swing'); else if (e.t === 'slip') { gangSound(b, 'swing'); gangSound(b, 'cloth'); } else if (e.t === 'shout') gangSound(b, 'shout'); else if (e.t === 'land') { gangSound(b, 'body'); pic?.cloud?.(e.x, e.y, e.z, 8); } else if (e.t === 'crash') { gangSound(b, e.car ? 'slam' : 'body'); gangSound(b, 'grunt'); this.h.bump(1.1); this.h.shake(.3); pic?.cloud?.(e.x, e.y, e.z, 6); if (e.car) this.dentAt(e.x, e.y); } else if (e.t === 'blow') { gangSound(b, e.shot ? 'thud' : e.mine && this.brawl!.club ? 'bat' : e.mine && this.brawl!.fists.move === 'shove' ? 'shove' : e.mine && ['body', 'knee', 'kick'].includes(this.brawl!.fists.move ?? '') ? 'body' : e.hard ? 'heavy' : 'thud'); if (!e.shot && e.hard) gangSound(b, 'grunt'); if (e.shot) return; this.h.bump(e.mine ? e.hard ? 1 : .55 : e.hard ? 1.2 : .4); this.h.shake(e.mine ? e.hard ? .3 : .16 : .35); } else if (e.t === 'down') gangSound(b, 'fall'); else if (e.t === 'drop') gangSound(b, 'notes'); else if (e.t === 'cash') gangSound(b, 'cash'); else if (e.t === 'scream') gangSound(b, 'gasp'); else if (e.t === 'zero') gangSound(b, 'dark');
  }
  /** Buttons of a controller that are held, and the next thing in the hand. */
  private stick(foot: boolean) { if (this.h.input().kind !== 'gamepad') { this.fire0.pad = this.padWas = false; return; } const b = [...navigator.getGamepads?.() ?? []].find(q => q?.connected)?.buttons; if (!b) return; if (!foot) return; const next = !!b[5]?.pressed; if (next && !this.padWas) this.guns!.arms.next(); this.padWas = next; if (this.armed) this.fire0.pad = !!b[7]?.pressed || !!b[2]?.pressed; }
  private seen(e: GunEvent, pic: GangPicture | null) {
    const b = this.h.bus(), me = this.h.foot().person ?? this.d!.car; pic?.event(e, me); if (e.t === 'shot') { if (e.mine) for (const q of e.to) this.lands?.(q); gangSound(b, e.arm as 'karak'); if (e.mine) this.h.shake(e.arm === 'haboob' ? .5 : .16); else gangSound(b, 'whizz'); } else if (e.t === 'spark') this.h.burst(e.what, e.x, e.y, e.z, e.n); else if (e.t === 'burst') gangSound(b, 'tyre'); else if (e.t === 'click' || e.t === 'throw' || e.t === 'stick') gangSound(b, e.t === 'click' && this.guns?.arms.loading !== undefined && this.guns.arms.loading >= 0 ? 'reload' : e.t); else if (e.t === 'flame') { gangSound(b, 'flame'); this.h.burst('glass', e.x, e.y, e.z, 16); }
  }
  /** Without strength: dark, then the kerb of the nearest hospital. */
  private dim(dt: number) {
    const V = this.view, F = this.h.foot(); if (this.zero < 0) { V.dark = Math.max(0, V.dark - dt / DAWN); return; } if (this.h.khalas) { /* the end has its own screen, see game/khalas */ if (this.zero === 0) { this.zero = 1e-3; this.sheet.clear(); this.h.khalas(this.why ?? { cause: 'fight' }); this.why = null; } return; } const was = this.zero; this.zero += dt; V.dark = Math.min(1, this.zero / DIM); if (was < DIM && this.zero >= DIM) this.wake(); if (this.zero > DIM + NIGHT && (!F.coming || this.zero > 12)) { this.zero = -1; this.h.note(gw('woke', this.h.lang(), { n: this.lit.toLocaleString('en') }), 6); this.keep(); }
  }
  private wake() {
    const d = this.d!, F = this.h.foot(), c = d.car; this.bill(); if (!F.on) return; const p = F.person; toKerb(F, d.o.world, d.o.graph, this.h.places(['hospital']), p ? { x: p.x, y: p.y, z: p.z, h: p.h } : { x: c.x, y: c.y, z: c.z, h: c.heading });
  }
  /** What the hospital and the night take: a tenth of the cash, and in the end with a scene the arms as well. Gives the cash. */
  bill(arms = false): number { const d = this.d!; this.lit = hospital(this.save); this.extras?.stop(); if (!arms) this.extras?.fixer.tell('woke'); d.police?.quit(); this.sheet.clear(); this.brawl!.clear(); this.brawl!.health.full(); if (arms && this.guns) { this.guns.arms.stock = {}; this.guns.arms.now = 'fists'; this.guns.bomb = null; } return this.lit; }
  /** You stand at the kerb again. */
  risen() { if (this.zero < 0) return; this.zero = -1; this.keep(); }
}
