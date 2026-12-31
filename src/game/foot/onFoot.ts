/** The player gets out of the car, walks and runs, and gets in again. Knows no rules and no mode: the host says when it is allowed, so Explore and the story can both use it. */
import { Notice } from '../../render/foot/notice';
import { Vector3 } from 'three';
import { again } from '../../core/again';
import { Approach } from '../../core/approach';
import type { Block } from '../../core/arm';
import { BESIDE, exitAt, REACH, reach } from '../../core/door';
import { MODELS } from '../../core/models';
import { FOOT, Person, type Body, type Wish } from '../../core/person';
import { EF } from '../../core/types';
import type { Ped } from '../../core/walkers';
import { halfAt } from '../../core/tapers';
import { laneCentre } from '../../core/world';
import type { Cast } from '../../render/cast';
import { fromLook } from '../../render/castPeople';
import type { FootFigure } from '../../render/foot/figure';
import { FootCamera } from '../../render/foot/camera';
import type { Scene3 } from '../../render/scene';
import type { Action, Hud, Lang, Settings } from '../api';
import { SIM, type Drive } from '../drive';
import type { Input } from '../input';
import { gap, nameIn, type Sight } from '../sights';
import { adOf, lookedAt, PLACES } from '../../core/boardsAds';
import { photosIn } from '../photos';
import type { Look } from '../story/types';
import type { Target } from '../gang/cars';
import { footText, hello, type FootKey } from './text';
import { Down, type Hit } from './down';
import { outOver, Swim, SWIM, type SwimNews } from '../../core/swim';
import { shoreNear } from '../../core/water';

/** What the screen shows. can = you may get out now, near = the car is in reach. */
export interface FootHud { on: boolean; can: boolean; near: boolean; run: boolean; /** metres to the car, and where it stands */ dist: number; carX: number; carY: number; carH: number; /** a place that you stand in front of */ sight: { n: number; name: string; text: string; photo: boolean } | null; /** somebody greets you */ hello: string; /** a car is too near to step out */ held: boolean; /** strength of a swimmer 0 to 100, -1 = no need to know */ power?: number }
export interface FootApi { /** out of the car or in again, whatever is possible */ door(): void; /** the car on the nearest road beside you */ bring(): void; /** the stick on the screen, -1 to 1, y is ahead */ stick(x: number, y: number): void; run(on: boolean): void; /** off the ground, or over a low thing in the way */ jump(): void; /** nearer or further camera */ view(): void }
/** Where the person stood, for a reload. */
export interface FootTrip { x: number; y: number; z: number; h: number; yaw: number }

export interface FootHost {
  drive(): Drive | null; /** may the player leave the car in this drive? */ may(): boolean; scene(): Scene3; hud: Hud; lang(): Lang; settings(): Settings; input(): Input; hour(): number; look(): Look;
  /** the people of the game, with a group for them in the scene */ cast(): Promise<Cast>; /** where the clips for walking are */ clips: string;
  note(text: string, seconds: number): void; key(a: Action): string; /** clock, weather and light go on */ world(d: Drive, dt: number): void; sights(): Sight[]; seen(): string[]; /** the book of places goes on */ visit(dt: number, p: Person, yaw: number): void; focus(x: number, y: number): void;
  /** out: the car is seen from outside, so its inside, mirrors and drops on the glass rest */ out(on: boolean): void; /** back in the car */ back(): void; /** a short dark moment that covers a jump */ blink(): void; /** the view goes over to the car without a cut */ glide?(): void; step(kind: string, v: number, left: boolean): void; quiet(): void; roadText(edge: number, dir: 1 | -1): string; district(x: number, y: number): string; save(): void;
  /** in the water, and what a swimmer meets */ sea?(what: SwimNews | 'splash', p: Person): void;
  /** a car has hit you */ struck?(hit: Hit): void; /** a talk, a pick up or a scene keeps you still */ held?(): boolean;
  /** Gangster mode, null in every other drive */ rough?(): Rough | null;
}
const FAR = 26;
/** What Gangster mode adds to the way on foot, see gang/mode.ts. */
export interface Rough {
  /** the nearest car of the street whose door can be opened */ pick(p: Person): Target | null; /** it waits while you come; false = it is gone */ hold(t: Target): boolean; /** the door is open: seconds until the seat is free */ open(t: Target, p: Person): number; /** you sit in it now */ take(t: Target): boolean;
  /** somebody who lies there is no wall */ lies(q: Ped): boolean; /** a step into the blow, slow behind the guard, none without strength */ feet(w: Wish, p: Person): void; /** a car has hit you */ knocked(hit?: Hit): void; /** after the figure has its pose and the camera its place */ picture(f: FootFigure | null, dt: number): void;
  /** the movement of a theft goes on: it changes the wish. 'in' = he sits, 'off' = he has let go of it. quick = the button is held */ steal?(dt: number, wish: Wish, p: Person, quick: boolean): 'on' | 'in' | 'off'; /** nothing comes of it */ drop?(): void;
}

/** 0 by day, 1 when only lamps are left; half an hour of dusk and dawn between. */ export const darkness = (h: number) => { const q = ((h % 24) + 24) % 24, u = q > 12 ? (q - 17.8) / .9 : (6.3 - q) / .9, k = Math.max(0, Math.min(1, u)); return k * k * (3 - 2 * k); };
export class OnFoot implements FootApi {
  private down = new Down(); person: Person | null = null; cam: FootCamera | null = null; figure: FootFigure | null = null; private crew: Cast | null = null; private d: Drive | null = null; private fresh = true; private run0 = 0; private touch = { x: 0, y: 0, run: false }; private acc = 0; private pend: FootTrip | null = null; private hudT = 0; private sightT = 0; private saveT = 0; private stillT = 0;
  private greetT = 12; private lastHello = -1; private talk: { q: Ped; t: number } | null = null; private warned = false; private warm = false; private helped = false; private wish = { x: 0, y: 0, run: false }; /** the lower button of a controller is held */ private padRun = false; private loading: Promise<void> | null = null; private ind: Drive['ind'] = 'off';
  /** on the way to the door */ private to: Approach | null = null; /** the car of the street it belongs to, and seconds until its seat is free, -1 = the door is shut */ private prey: Target | null = null; private seatT = -1; private find: (() => FootTrip) | null = null;
  constructor(private h: FootHost) { h.hud.foot = this.hud; }
  readonly hud: FootHud = { on: false, can: false, near: false, run: false, dist: 0, carX: 0, carY: 0, carH: 0, sight: null, hello: '', held: false };
  get on() { return !!this.d; }
  private say(k: FootKey, s = 5, p: Record<string, string | number> = {}) { this.h.note(footText(k, this.h.lang(), p), s); }

  // The car ----------------------------------------------------------------------------------------------------------
  private own(d: Drive): Body { const c = d.car; return { x: c.x, y: c.y, z: c.z, h: c.heading, len: c.spec.length, wid: c.spec.width, v: 0 }; }
  /** Cars near a place that may move. */
  private cars(d: Drive, x: number, y: number, r: number): Body[] { const l: Body[] = []; for (const a of d.traffic.agents) if (Math.abs(a.x - x) + Math.abs(a.y - y) < r + a.len) l.push({ x: a.x, y: a.y, z: a.z, h: a.h, len: a.len, wid: a.wid, v: a.back > 0 ? -1.3 : a.v, kind: a.kind, kg: a.kind === 'trailer' || a.rear ? 14000 : undefined, of: a }); for (const a of d.traffic.extra) if (Math.abs(a.x - x) + Math.abs(a.y - y) < r + a.len) l.push({ x: a.x, y: a.y, z: a.z, h: a.h, len: a.len, wid: a.wid, v: a.v, kind: 'police' }); return l; }
  private can(d: Drive | null) { if (d?.afloat.on && !this.on && this.h.may()) return true; return !!d && !this.on && this.h.may() && Math.abs(d.car.kmh) < 3 && Math.abs(d.car.vx) < .9; }
  /** Seconds left in which the car brakes, because the player wants out while it rolls. */ private wantT = 0;
  /** The car stops for you: Enter at speed brakes, then you get out. */
  get leaving() { return this.wantT > 0; }
  door() { if (this.on) { this.getIn(); return; } const d = this.h.drive(); if (this.wantT > 0) { this.wantT = 0; return; } if (d && this.h.may() && !this.can(d)) { this.wantT = 9; return; } this.getOut(); }
  getOut(): boolean {
    const d = this.h.drive(); if (!d || this.on || !this.h.may()) return false; if (!this.can(d)) { this.say('moving', 3); return false; }
    if (d.afloat.on) return this.window(d); const c = this.own(d), w = this.h.scene().world, p = this.person?.w === w ? this.person : this.person = new Person(w), q = exitAt(p, c, this.cars(d, c.x, c.y, 90)); if (typeof q === 'string') { this.say(q, 5); return false; }
    this.begin(d, q.x, q.y, q.z, q.h, d.car.heading); if (!this.helped && !this.h.rough?.()) { this.helped = true; const k = this.h.input().hands, L = this.h.lang(); this.h.note(k === 'touch' ? footText('help_touch', L) : k === 'pad' ? footText('help_pad', L) : footText('help_keys', L, { m: (['throttle', 'left', 'brake', 'right'] as const).map(a => this.h.key(a)).join(' '), r: this.h.key('run').replace(/Left$|Right$/, ''), j: this.h.key('handbrake'), d: this.h.key('door') }), 9); }
    return true;
  }
  /** Out through the window of a car that floats. */
  private window(d: Drive): boolean { const c = d.car, w = this.h.scene().world, side = c.spec.width / 2 + .7; for (const s of [1, -1]) { const x = c.x - Math.sin(c.heading) * side * s, y = c.y + Math.cos(c.heading) * side * s; if (w.solids.inside(x, y, c.z + .5)) continue; const was = [c.vx, c.vy, c.yaw]; this.begin(d, x, y, c.z, c.heading, c.heading); [c.vx, c.vy, c.yaw] = was; this.h.sea?.('splash', this.person!); return true; } return false; }
  private notice = new Notice();
  /** strength in the water */ readonly swim = new Swim(); private pushT = 0;
  private water(dt: number, d: Drive, p: Person) {
    const s = this.swim, on = p.swimming, H = this.h; s.step(dt, on, this.wish.run && p.v > 1, on ? shoreNear(p.w, p.x, p.y).d : 0); for (const n of s.news) H.sea?.(n, p); s.news.length = 0; this.hud.power = s.shows ? Math.round(s.power * 100) : -1; if (this.cam) this.cam.floor = p.deep > .2 ? p.level + .3 : -1e9;
    /* against a wall: over it */ const go = Math.hypot(this.wish.x, this.wish.y) > .5; this.pushT = on && go && p.v < .35 ? this.pushT + dt : 0; if (this.pushT > .35) { this.pushT = 0; this.climb(p); } if (d.afloat.on) d.drift(dt);
  }
  private climb(p: Person) { const w = this.wish, o = outOver(p, Math.hypot(w.x, w.y) > .2 ? Math.atan2(w.y, w.x) : p.h, p.level); if (o && p.leap.start(o)) p.h = Math.atan2(o.y1 - o.y0, o.x1 - o.x0); }
  /** Back on dry land at the nearest place, for who has no strength left. */
  ashore() { const d = this.d, p = this.person; if (!d || !p) return; for (let r = 4; r < 1500; r += r < 60 ? 4 : 14) for (let i = 0, n = Math.ceil(r); i < n; i++) { const a = i / n * 6.283, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r; if (!p.w.tiles.has(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`)) continue; const z = p.w.surface(x, y, 2).z; if (!p.free(x, y, z, [], .4) || p.w.bed?.(x, y) != null) continue; this.swim.clear(); this.leave(); p.place(x, y, z, a); this.cam!.reset(a); this.cam!.floor = -1e9; this.fresh = true; this.h.blink(); this.h.save(); return; } }
  /** A blast. in = you sat in the car: you lie beside it, wherever there is room. away = the way it pushes. */
  blast(away: number): boolean {
    if (this.on) { const p = this.person!; if (this.pend) return true; this.leave(); this.down.throw(p, away); return true; } const d = this.h.drive(); if (!d || !this.h.may()) return false; const c = d.car, w = this.h.scene().world, p = this.person?.w === w ? this.person : this.person = new Person(w), all = this.cars(d, c.x, c.y, 60), me = this.own(d);
    for (const r of [4, 5.5, 7.5, 10]) for (let i = 0; i < 12; i++) { const a = away + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 6, x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r, z = w.surface(x, y, c.z).z; if (Math.abs(z - c.z) > 1.5 || p.solid(x, y, z + .1, .35) || [...all, me].some(b => { const X = x - b.x, Y = y - b.y, C = Math.cos(b.h), S = Math.sin(b.h); return Math.abs(X * C + Y * S) < b.len / 2 + .4 && Math.abs(Y * C - X * S) < b.wid / 2 + .4; })) continue; this.wantT = 0; this.begin(d, x, y, z, a + Math.PI, c.heading); this.down.throw(p, a); return true; } return false;
  }
  /** The person stands here now, the car waits. */
  private begin(d: Drive, x: number, y: number, z: number, h: number, yaw: number) {
    const c = d.car, w = this.h.scene().world, p = this.person?.w === w ? this.person : this.person = new Person(w); this.d = d; c.vx = c.vy = c.yaw = 0; c.steer = 0; this.ind = d.ind === 'hazard' ? 'hazard' : 'off'; d.ind = 'hazard'; p.swims = true; this.down.clear(); this.swim.clear(); this.hud.power = -1; p.place(x, y, z, h); this.cam ??= new FootCamera(this.h.scene()); this.cam.reset(yaw); this.fresh = true; this.hud.on = true; this.hud.hello = ''; this.hud.sight = null; this.greetT = 9; this.stillT = 0; this.h.input().release(); this.touch = { x: 0, y: 0, run: false }; this.padRun = false; this.h.hud.nav = null; this.h.hud.signal = null; this.h.blink(); this.h.quiet(); this.load(); this.h.save();
  }
  getIn(force = false, soft = false): boolean {
    const d = this.d, p = this.person; if (!d || !p || p.leap.on || p.swimming || d.afloat.on && !this.h.rough?.()) return false; if (this.prey && !force) return true; const c = this.own(d), l = reach(p, c), R = this.h.rough?.(), t = R && !force && !this.to ? R.pick(p) : null; if (R && t && reach(p, t) < l) { const q = exitAt(p, t, [...this.cars(d, t.x, t.y, 60).filter(a => Math.hypot(a.x - t.x, a.y - t.y) > .5), c]); if (typeof q === 'string') { this.say(q, 4); return false; } this.to = new Approach(p, t, q); this.prey = t; this.seatT = -1; this.talk = null; this.hud.hello = ''; return true; } if (l > REACH || Math.abs(c.z - p.z) > 2 || d.afloat.on) { this.say('away', 5, { n: Math.round(l) }); return false; }
    if (l > BESIDE && !force) { if (this.to) return true; const q = exitAt(p, c, this.cars(d, c.x, c.y, 90)); if (typeof q === 'string') { this.say(q, 5); return false; } this.to = new Approach(p, c, q); this.talk = null; this.hud.hello = ''; return true; }
    this.stop(); d.ind = this.ind === 'hazard' ? 'hazard' : 'off'; this.h.input().release(); if (soft && this.h.glide) this.h.glide(); else this.h.blink(); this.h.back(); this.h.save(); return true;
  }
  /** Ends the walk without the car, for example when the drive is over. */
  stop() { this.leave(); const d = this.d; this.d = null; this.pend = null; this.talk = null; this.hud.on = this.hud.near = this.hud.can = this.hud.run = this.hud.held = false; this.hud.sight = null; this.hud.hello = ''; if (d) { d.traffic.eye = null; d.traffic.guests.update(this.h.scene().world, null); } this.figure?.dispose(); this.figure = null; this.h.out(false); this.run0++; this.loading = null; }
  /** The drive is gone: so is the walk. */
  check() { if (this.d && (this.d !== this.h.drive() || this.d.done)) this.stop(); }
  bring() {
    const d = this.d, p = this.person; if (!d || !p) return; const w = this.h.scene().world, len = d.car.spec.length, wid = d.car.spec.width; let best: { x: number; y: number; h: number; z: number; e: number; d: number } | null = null; const seen = new Set<number>();
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (const e of w.edgesNear(p.x + i * 48, p.y + j * 48)) {
      if (seen.has(e.id)) continue; seen.add(e.id); if (e.len < len + 5 || e.flags & (EF.TUNNEL | EF.COVERED)) continue; const q = w.project(e, p.x, p.y);
      for (const o of [0, 7, -7, 14, -14, 22, -22]) { const s = Math.max(len / 2 + 2, Math.min(e.len - len / 2 - 2, q.s + o)); for (const dir of e.flags & EF.ONEWAY ? [1] as const : q.lat > 0 ? [1, -1] as const : [-1, 1] as const) {
        const n = dir === 1 ? e.lf : e.lb; if (!n) continue; const m = w.at(e, dir, dir === 1 ? s : e.len - s, laneCentre(e, dir, n - 1)), D = Math.hypot(m.x - p.x, m.y - p.y), cost = D + (e.cls < 2 ? 70 : 0) + (dir === -1 !== q.lat <= 0 ? 6 : 0) + (Math.abs(m.o) > 1 ? 30 : 0) + Math.abs(m.z - p.z) * 4; if (D < 3.4 || D > 190 || best && best.d <= cost) continue;
        const b: Body = { ...m, len: len + 1.5, wid: wid + .4, v: 0 }; if (this.cars(d, m.x, m.y, 14).some(a => Math.hypot(a.x - m.x, a.y - m.y) < (a.len + b.len) / 2 + Math.abs(a.v) * 1.5)) continue; best = { x: m.x, y: m.y, h: m.h, z: m.z, e: e.id, d: cost };
      } }
    }
    if (!best) { this.say('noroad', 5); return; } const c = d.car; w.parked.keepClear(best.x, best.y, 9); c.place(best.x, best.y, best.h, best.z); if (d.afloat.on) { d.afloat.clear(); c.power = 1; } if (c.power === 0) c.damage = 0; /* the burnt one is replaced */ d.locate(); d.ind = 'hazard'; this.say('brought', 6, { n: Math.round(Math.hypot(c.x - p.x, c.y - p.y)) }); this.h.save();
  }

  /** The stick is stronger than the way to the door. */
  /** the button of the door is held down */ private quick = false; private leave() { if (!this.to) return; this.h.rough?.()?.drop?.(); this.figure?.f.reach('L', null); this.figure?.f.reach('R', null); this.to = null; this.prey = null; this.seatT = -1; }
  /** Walks to the door, puts a hand on it and gets in. true = you sit in the car. */
  private walkIn(dt: number, p: Person): boolean {
    const a = this.to, R = this.h.rough?.(), t = this.prey; if (!a) return false; if (R && t) { if (!R.hold(t)) { this.leave(); return false; } if (this.seatT >= 0 && R.steal) { const r = R.steal(dt, this.wish, p, this.quick); if (r === 'on') return false; if (r === 'off') { this.leave(); return false; } const ok = R.take(t); this.leave(); return ok && this.getIn(true, true); } if (this.seatT >= 0) { this.wish.x = this.wish.y = 0; if ((this.seatT -= dt) > 0) return false; this.seatT = 0; const ok = R.take(t); this.leave(); return ok && this.getIn(true); } } if (Math.hypot(this.wish.x, this.wish.y) > .2) { this.leave(); return false; } let r = a.step(p, dt); if (R && t) { if (R.steal && a.state === 'open') r = 'in'; if (r === 'lost' && reach(p, t) <= BESIDE) r = 'in'; if (r === 'in') { this.wish.x = this.wish.y = 0; this.seatT = R.open(t, p); return false; } } if (r === 'lost') { this.leave(); if (reach(p, a.c) <= BESIDE) return this.getIn(true); this.say('away', 5, { n: Math.round(reach(p, a.c)) }); return false; } if (r === 'in') return this.getIn(true); Object.assign(this.wish, a.wish);
    if (a.state === 'open' && this.figure && a.to.side) { const q = a.handle(), S = this.h.scene(), v = () => new Vector3(), at = (x: number, y: number, z: number) => { const o = v(); S.p(x, y, z, o); return o; }, o = at(p.x, p.y, p.z), dir = (x: number, y: number, z: number) => at(p.x + x, p.y + y, p.z + z).sub(o), c = Math.cos(p.h), s = Math.sin(p.h); this.figure.f.reach(q.hand, { to: at(q.x, q.y, a.c.z + .98), fingers: dir(c * .8, s * .8, .25), palm: dir(c * .25, s * .25, -1) }); }
    return false;
  }

  // Controls ---------------------------------------------------------------------------------------------------------
  stick(x: number, y: number) { this.h.input().kind = 'touch'; this.touch.x = x; this.touch.y = y; } run(on: boolean) { this.touch.run = on; }
  jump() { const d = this.d, p = this.person; if (!d || !p || this.pend || this.down.t >= 0) return; this.leave(); if (p.swimming) { this.climb(p); return; } p.jump([...this.cars(d, p.x, p.y, 60), this.own(d)]); }
  view() { if (this.cam) this.cam.near = !this.cam.near; }
  /** A key or a button. true = it belongs to the walk. */
  action(a: Action, down: boolean): boolean {
    if (a === 'door') { this.quick = down; if (down) this.door(); return true; } if (!this.on) return false; const pad = this.h.input().byPad;
    /* Space jumps, only Shift runs. On a controller the lower button is held to run and the left one jumps. */ if (a === 'handbrake' && pad) { this.padRun = down; return true; }
    if (a === 'map') return false; if (!down) return true; if (a === 'handbrake' || a === 'radioNext' && pad) { this.jump(); return true; } if (a === 'camera') this.view(); else if (a === 'reset' && !this.h.rough?.()) this.bring(); return true;
  }
  orbit(dx: number, dy: number, zoom: number) { this.cam?.orbit(dx, dy, zoom); }
  private read() {
    const I = this.h.input(), H = I.held, s = this.h.settings(), w = this.wish; I.read(1 / 60, 0); let x = (H.has('right') ? 1 : 0) - (H.has('left') ? 1 : 0), y = (H.has('throttle') ? 1 : 0) - (H.has('brake') ? 1 : 0), run = H.has('run') || this.padRun || this.touch.run; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    if (Math.hypot(this.touch.x, this.touch.y) > l) { x = this.touch.x; y = this.touch.y; } if (s.input !== 'keyboard' && s.input !== 'touch') { const g = [...navigator.getGamepads?.() ?? []].find(q => q?.connected); if (g) { const X = g.axes[0] ?? 0, Y = -(g.axes[1] ?? 0), m = Math.hypot(X, Y); if (m > .18 && m > Math.hypot(x, y)) { const k = Math.min(1, (m - .18) / .75) / m; x = X * k; y = Y * k; if (I.kind !== 'wheel') I.kind = 'gamepad'; } } }
    const a = this.cam!.yaw; w.x = Math.cos(a) * y + Math.sin(a) * x; w.y = Math.sin(a) * y - Math.cos(a) * x; w.run = run;
  }

  // Every picture ----------------------------------------------------------------------------------------------------
  /** Before you get out: the button, and the figure loads while the car stands. */
  private wait(dt: number) { const d = this.h.drive(), can = this.can(d); if (this.wantT > 0) { this.wantT -= dt; if (!d || !this.h.may() || this.h.input().held.has('throttle')) this.wantT = 0; else if (can) { this.wantT = 0; this.getOut(); return; } } this.hud.can = can; this.stillT = can ? this.stillT + dt : 0; if (this.stillT > .8 && !this.warm) { this.warm = true; this.load(); } }
  /** Moves the person and the streets. true = you are on foot, so nothing drives. */
  step(dt: number): boolean {
    this.check(); const d = this.d, p = this.person; if (!d || !p) { this.wait(dt); return false; } const S = this.h.scene(), at = this.pend ?? p; if (!S.ready(at.x, at.y, 60, true)) { this.say('loading', 1); return true; }
    if (this.pend) { const q = this.find?.() ?? this.pend; this.find = null; this.pend = null; p.place(q.x, q.y, q.z, q.h); this.fresh = true; }
    const R = this.h.rough?.() ?? null; this.read(); if (this.walkIn(dt, p)) return false; R?.feet(this.wish, p); this.h.world(d, dt); const own = this.own(d), bodies = [...this.cars(d, p.x, p.y, 95), own], peds: Ped[] = []; for (const q of d.traffic.peds) if (!q.seat && Math.abs(q.x - p.x) < 7 && Math.abs(q.y - p.y) < 7 && !R?.lies(q)) peds.push(q);
    if (d.police?.holds) this.wish.x = this.wish.y = 0; const D = this.down, up = D.t < 0 && D.trip <= 0, still = !!d.police?.holds || !!this.h.held?.(); d.traffic.strikes = !still && !p.swimming && D.safe <= 0 && D.t < 0; if (D.step(p, dt, p.swimming ? [] : bodies, still)) { p.leap.stop(); if (up) { if (R) R.knocked(D.last); else this.h.struck?.(D.last); } } else for (let left = Math.min(dt, .1); left > 1e-5; left -= 1 / 30) { const fly = p.lift > .4 && p.foot.water; p.step(Math.min(left, 1 / 30), this.wish, bodies, peds); if (fly && !p.leap.air) this.h.sea?.('splash', p); } this.water(dt, d, p);
    if (!d.afloat.on) d.car.vx = d.car.vy = d.car.yaw = 0; d.back(); for (this.acc = Math.min(.1, this.acc + dt); this.acc >= SIM; this.acc -= SIM) { const T = d.traffic; T.eye = { x: p.x, y: p.y, h: this.cam!.yaw }; T.guests.update(S.world, { x: p.x, y: p.y, z: p.z, h: p.h, v: p.v }); d.t += SIM; d.mark(); T.step(SIM, d.player()); d.watch(SIM, p); }
    if (d.freed) { d.freed = false; const c = this.own(d), q = exitAt(p, c, this.cars(d, c.x, c.y, 90)); if (typeof q !== 'string') { p.place(q.x, q.y, q.z, q.h); this.cam!.reset(d.car.heading); this.fresh = true; this.h.blink(); } }
    d.show(this.acc, false);
    this.h.visit(dt, p, this.cam!.yaw); if (!R) this.meet(dt, d, p, peds); if ((this.saveT -= dt) < 0) { this.saveT = 4; this.h.save(); } this.fill(dt, d, p, own); return true;
  }
  /** Somebody on the pavement looks at you and says hello, now and then. */
  private meet(dt: number, d: Drive, p: Person, near: Ped[]) {
    const k = this.talk; if (k) { k.t -= dt; const a = Math.atan2(p.y - k.q.y, p.x - k.q.x) - k.q.h, e = Math.atan2(Math.sin(a), Math.cos(a)); if (k.q.still > 0) k.q.h += Math.max(-4 * dt, Math.min(4 * dt, e)); if (k.t <= 0 || Math.hypot(k.q.x - p.x, k.q.y - p.y) > 9) { this.talk = null; this.hud.hello = ''; } return; }
    if ((this.greetT -= dt) > 0 || p.v > 2.4) return; const yaw = this.cam!.yaw, q = near.find(q => { const x = q.x - p.x, y = q.y - p.y, l = Math.hypot(x, y); return l > .9 && l < 4.2 && !q.cross && !q.mate && !q.n && (x * Math.cos(yaw) + y * Math.sin(yaw)) / l > .55 && Math.cos(q.h - Math.atan2(-y, -x)) > -.2 && Math.abs(q.z - p.z) < 1; }); if (!q) return;
    this.greetT = 22 + Math.random() * 30; const t = hello(this.h.lang(), this.h.hour(), Math.random(), this.lastHello); this.lastHello = t.i; this.hud.hello = t.text; this.talk = { q, t: 3.4 }; if (q.still <= 0) { q.still = 3; q.clip = 'talk'; q.now = 0; q.sure = false; } void d;
  }
  private fill(dt: number, d: Drive, p: Person, own: Body) {
    const h = this.h.hud, f = this.hud, L = this.h.lang(); h.speed = 0; h.x = p.x; h.y = p.y; h.heading = this.cam!.yaw; h.indicator = d.ind; f.run = this.wish.run && p.v > 2; f.held = p.held > 0 && (this.wish.x !== 0 || this.wish.y !== 0); if ((this.hudT -= dt) > 0) return; this.hudT = .12; const l = reach(p, own), R = this.h.rough?.(), other = !!R && !this.to && !!R.pick(p); f.dist = l; f.near = other || !d.afloat.on && l < REACH && Math.abs(own.z - p.z) < 2; f.carX = own.x; f.carY = own.y; f.carH = own.h;
    h.traffic = d.traffic.agents.map(a => ({ x: a.x, y: a.y, h: a.h })); h.district = this.h.district(p.x, p.y); h.clock = this.h.hour(); const w = this.h.scene().world; let near = 60, e = p.foot.edge, dir: 1 | -1 = 1; if (!e) for (const q of w.edgesNear(p.x, p.y)) { const k = w.project(q, p.x, p.y), g = Math.abs(k.lat) - halfAt(q, k.s, k.lat) + k.over + (q.name < 0 ? 12 : 0); if (g < near && Math.abs(w.at(q, 1, k.s, 0).z - p.z) < 4) { near = g; e = q; dir = q.flags & EF.ONEWAY || k.lat > 0 ? 1 : -1; } } if (e) { h.road = this.h.roadText(e.id, dir); h.roadNamed = e.name >= 0; h.roadRef = ''; }
    if ((this.sightT -= .12) > 0) return; this.sightT = .5; let s: Sight | null = null, bd = 55; for (const q of this.h.sights()) { const g = gap(q, p.x, p.y), a = Math.atan2(q.y - p.y, q.x - p.x) - this.cam!.yaw, inside = Math.hypot(q.x - p.x, q.y - p.y) < q.r; if (g < bd && (inside || Math.cos(a) > .4 && this.open(p, q))) { bd = g; s = q; } } const i = { en: 0, ar: 1, hi: 2 }[L]; f.sight = s && { n: s.n, name: nameIn(s, L), text: s.look[i] || s.look[0] || '', photo: !photosIn(this.h.seen()).has(s.n) }; /* a billboard is nearer than a place: its card tells what it is about */ const ad = lookedAt(PLACES, p.x, p.y, this.cam!.yaw); if (ad && (ad.k === 'city' || !s)) { const { app, line } = adOf(ad.k === 'city' && Math.cos(ad.h - this.cam!.yaw) < 0 ? ad.l[1] ?? ad.l[0] : ad.l[0]); f.sight = { n: -1 - PLACES.indexOf(ad), name: app.name, text: `${(L === 'ar' ? line.ar : line.en).join(' ')}\n${app.about[L]}`, photo: false }; }
  }
  /** No house stands between the eyes and a place, up to 45 m. */
  private open(p: Person, s: Sight) { const w = this.h.scene().world, l = Math.hypot(s.x - p.x, s.y - p.y), end = Math.min(45, l - s.r - 5); for (let d = 1.5; d < end; d += 1.5) if (w.solids.inside(p.x + (s.x - p.x) / l * d, p.y + (s.y - p.y) / l * d, p.z + 1.7)) return false; return true; }
  /** The figure, the camera and the city around the person. false = you sit in the car. */
  show(dt: number, playing: boolean): boolean {
    this.check(); const d = this.d, p = this.person, c = this.cam; if (!d || !p || !c) return false; this.h.out(true); const S = this.h.scene(), at = this.pend ?? p; if (this.pend) { p.x = at.x; p.y = at.y; p.z = at.z; } const F = this.figure, t = playing ? dt : 0;
    const L = this.h.input().look, dz = (v: number) => Math.abs(v) < .14 ? 0 : Math.sign(v) * (Math.abs(v) - .14) / .86, own = this.own(d), blocks: Block[] = [{ ...own, high: 1.6 }]; for (const q of S.world.parked.cars(p.x, p.y, 9)) blocks.push({ x: q.x, y: q.y, z: q.z, h: q.h, len: q.len, wid: q.wid, high: MODELS[q.model]?.h ?? 2 }); for (const a of d.traffic.agents) if (Math.abs(a.x - p.x) + Math.abs(a.y - p.y) < 9 + a.len) blocks.push({ x: a.x, y: a.y, z: a.z, h: a.h, len: a.len, wid: a.wid, high: MODELS[a.model]?.h ?? 2 });
    if (F) { const k = this.talk?.q; const o = k || t <= 0 || p.swimming || p.leap.on || F.busy || F.firm || this.to || this.down.t >= 0 ? null : this.notice.step(t, p.x, p.y, p.h, p.v, [...d.traffic.agents.filter(a => Math.abs(a.x - p.x) + Math.abs(a.y - p.y) < 34).map(a => ({ x: a.x, y: a.y, z: a.z, v: Math.abs(a.v), car: true })), ...d.traffic.peds.filter(q => !q.seat && Math.abs(q.x - p.x) + Math.abs(q.y - p.y) < 7).map(q => ({ x: q.x, y: q.y, z: q.z, v: 0, car: false }))]); F.f.looks = !!k || !!o; F.f.hears = !!k; if (k) S.p(k.x, k.y, k.z + 1.55, F.f.look); else if (o) S.p(o.x, o.y, o.z + (o.car ? 1.1 : 1.55), F.f.look); F.update(p, t, this.fresh); if (this.down.lies) F.f.root.rotateX(-1.5 * this.down.lies); }
    c.reduced = this.h.settings().reduceMotion;
    const seen = c.update(p.swimming ? { x: p.x, y: p.y, z: p.level - .72, h: p.h, v: p.v } : p.lift ? { x: p.x, y: p.y, z: p.z + p.lift * .5, h: p.h, v: p.v } : p, blocks, dt, playing ? { x: dz(L.x), y: dz(L.y) } : { x: 0, y: 0 }, !playing, this.h.input().held.has('lookBack') ? Math.PI : 0); if (F) { F.f.root.visible = seen; this.crew?.street?.(S.camera.position, F.f.root.position, darkness(this.h.hour())); } this.fresh = false; this.h.rough?.()?.picture(F, t); this.h.focus(p.x, p.y); S.update(p.x, p.y, Math.cos(p.h) * p.v * 3, Math.sin(p.h) * p.v * 3, dt); return true;
  }
  /** Loads the figure and its clips, once. */
  private load() {
    if (this.figure || this.loading) return; const run = this.run0; this.loading = (async () => {
      const [cast, m] = await Promise.all([this.h.cast(), again(() => import('../../render/foot/figure'))]), clips = await m.footClips(this.h.clips); if (run !== this.run0 || !this.d) return; cast.addClips(clips.clips); this.crew = cast; const S = this.h.scene(), p = this.person!, f = cast.person(fromLook(this.h.look()), 5, 'hero'); f.setPose('stand'); f.root.visible = false; await f.ready; if (run !== this.run0 || !this.d) { f.dispose(); return; }
      this.figure = new m.FootFigure(f, clips, (x, y, z, o) => { S.p(x, y, z, o); }, (x, y, z) => p.ground.at(x, y, z, undefined, FOOT.step + .1).z); this.figure.onStep = (left, v) => this.h.step(p.deep > .08 ? 'water' : p.foot.on, v, left); this.fresh = true;
    })().catch(e => { if (!this.warned) { this.warned = true; console.warn('figure on foot', e); } }).finally(() => { this.loading = null; });
  }

  /** Gangster mode: you wake up somewhere else. at = about where, find = the exact place once the street is there. */
  wake(at: FootTrip, find: () => FootTrip) { if (!this.d) { const q = this.h.drive(); if (!q || !this.h.may()) return; this.begin(q, at.x, at.y, at.z, at.h, at.yaw); } this.leave(); this.down.clear(); this.swim.clear(); this.hud.power = -1; if (this.cam) this.cam.floor = -1e9; this.person?.leap.stop(); this.pend = { ...at }; this.find = find; this.cam?.reset(at.yaw); this.fresh = true; this.h.input().release(); }
  /** You lie and do not get up here. */ fall(away: number) { const p = this.person; if (!this.d || !p) return; this.leave(); if (!p.swimming) this.down.throw(p, away); this.down.out = true; this.talk = null; this.hud.hello = ''; }
  /** the street around you is not there yet */ get coming() { return !!this.pend; }

  // A reload ---------------------------------------------------------------------------------------------------------
  keep(): FootTrip | undefined { const p = this.pend ?? this.person; return this.d && p ? { x: p.x, y: p.y, z: p.z, h: p.h, yaw: this.cam?.yaw ?? p.h } : undefined; }
  restore(t: FootTrip | undefined) { const d = this.h.drive(); if (!t || !d || ![t.x, t.y, t.z, t.h].every(Number.isFinite) || !this.h.may() || Math.hypot(t.x - d.car.x, t.y - d.car.y) > 6000) return; this.begin(d, t.x, t.y, t.z, t.h, Number.isFinite(t.yaw) ? t.yaw : t.h); this.pend = { ...t }; this.helped = true; }
  /** the place of the person for others: photos, distances */ get spot() { const p = this.person; return this.d && p ? { x: p.x, y: p.y, z: p.z, vx: 0, heading: p.h } : null; }
}
export { FAR };
