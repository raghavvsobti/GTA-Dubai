/** The capers in a running game: who waves or rings, the one that is on, its picture, its pay. The scripts know nothing of this file. */
import * as THREE from 'three';
import { Store } from '../../core/store';
import type { Controls } from '../../core/vehicle';
import type { Actors } from '../../render/actors';
import { NEEDS } from '../../render/caperNeeds';
import { CaperView } from '../../render/capers';
import { FunMarks, type Mark } from '../../render/funMarks';
import type { CameraRig } from '../../render/rig';
import type { Scene3 } from '../../render/scene';
import { MODELS } from '../../core/models';
import type { Action, Hud, Lang, PlacePoint, Profile, Weather } from '../api';
import type { Drive } from '../drive';
import type { Circuit } from '../play/track';
import { groundOf } from './ground';
import { CALLER, caper, CAPERS } from './list';
import { best, paidFor, worth } from './pay';
import { hyp, Run, wrap } from './run';
import type { Def, Meter, Over } from './types';
import { VOICES } from './voices';
import { at3 } from './words';

export interface CaperCard { won: boolean; stars: number; bonus: boolean; who: string; line: string; title: string; pay: number; item: string | null; picture: string | null; best: number }
export interface CaperState {
  /** id of the caper that is on */ id: string | null; call: { who: string; name: string; hue: string; text: string; n: number } | null; task: string; goal: { name: string; dist: number; turn: number } | null;
  meter: { kind: Meter['kind']; label: string; v: number; layers?: number[]; a?: number; b?: number; marks?: string[] } | null; count: { n: number; of: number } | null; clock: number | null;
  choice: { q: string; list: string[]; left: number } | null; over: CaperCard | null; /** it waits for the player: somebody at the road or on the phone */ offer: { id: string; phone: boolean } | null;
  /** the start card: its first line, while the last things load */ ready: boolean;
}
export interface CaperApi { readonly state: Store<CaperState>; start(id: string): void; retry(): void; leave(): void; answer(i: number): void; /** the phone: take the call or not */ phone(yes: boolean): void; picture(id: string): string | null; /** where they start, for the big map */ pins(): { id: string; kind: 'caper'; x: number; y: number; title: string }[] }
export interface CaperHost {
  profile(): Store<Profile>; hud: Hud; lang(): Lang; drive(): Drive | null; scene(): Scene3; actors(): Actors; circuit(): Circuit | null; cam(): CameraRig; horn(): boolean; reduced(): boolean; night(): number; canvas(): HTMLCanvasElement;
  /** Explore Dubai itself is on */ open(): boolean; explore(o: { at: PlacePoint; car: string; hour: number; weather: Weather }): Promise<void>; car(id: string, colour?: string): Promise<void>; own(): Promise<void>; sky(f: { hour: number; weather: Weather } | null): void;
  guide(to: PlacePoint | null): void; guiding(): boolean; snap(): Promise<Blob | null>; sound(name: string, who?: string, text?: string): void; release(): void; error(e: unknown): void;
  /** a car as a model, ready to draw */ model(id: string, colour: string): Promise<THREE.Object3D>; /** when all shaders of the picture are linked and drawn once */ linked(most: number): Promise<void>;
}
const UP = new THREE.Vector3(0, 1, 0);
const NONE: CaperState = { id: null, call: null, task: '', goal: null, meter: null, count: null, clock: null, choice: null, over: null, offer: null, ready: false };
const STILL: Controls = { steer: 0, throttle: 0, brake: 1, handbrake: false }, HOLD: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: true }, KEEP = 'dd-caper-', SHOW = 500, RING = 100;
const model = (id: string) => Math.max(0, MODELS.findIndex(m => m.id === id));

export class Capers implements CaperApi {
  state = new Store<CaperState>(NONE); private run: Run | null = null; private def: Def | null = null; private view: CaperView | null = null; private marks: FunMarks | null = null;
  private uiT = 0; private shown = ''; private cuts = 0; private lines = 0; private card: CaperCard | null = null; private shot: Promise<string | null> | null = null; private looking = false; private aside = 0; private goal = ''; private routeT = 0; private back: { density: Drive['traffic']['density']; hour: number } | null = null; private pending = false; private known = new Set<string>();
  /** open city: the marker the car stands at, the phone */ private offer: CaperState['offer'] = null; private stood = 0; private shut = ''; private ringT = RING; private ringing = 0; private rung = 0; private places = new Map<string, { x: number; y: number }>();
  constructor(private h: CaperHost) {}
  get busy() { return !!this.def; }
  /** The camera of the caper has the picture and the car stands. */ get holds() { return !!this.run?.view; }
  hands(c: Controls) { if (!this.holds && !this.pending) return c; const v = this.h.drive()?.car; return v && v.vx > .3 ? STILL : HOLD; /* the brake at a standstill would be the reverse gear */ }

  // Start, again, away -----------------------------------------------------------------------------------------------------
  start(id: string) { const d = caper(id); if (d) void this.begin(d).catch(e => { this.end(); this.h.error(e); }); }
  private async begin(d: Def) {
    this.clear(); this.offer = null; const c = this.h.drive()?.car, at = d.at, near = !!c && this.h.open() && hyp(at.x - c.x, at.y - c.y) < 250, weather = d.weather ?? 'clear';
    if (!near) await this.h.explore({ at: { name: d.at.place[0], x: at.x, y: at.y, kind: 'point' }, car: d.car, hour: d.hour, weather }); const v = this.h.drive(); if (!v) return;
    this.back = { density: v.traffic.density, hour: d.hour }; this.h.sky({ hour: d.hour, weather }); this.def = d; this.pending = true; await this.h.car(d.car, d.colour); if (this.def !== d) return; this.fresh();
  }
  /** The same caper from its first second. The streets are loaded, so it takes no time. */
  retry() { if (!this.def) return; const d = this.def, v = this.h.drive(); this.clear(); this.pending = true; if (v && hyp(v.car.x - d.at.x, v.car.y - d.at.y) > 500) v.car.place(d.at.x, d.at.y, d.at.h, 0); void this.h.car(d.car, d.colour).then(() => { if (this.def === d) this.fresh(true); }); }
  private fresh(again = false) {
    const v = this.h.drive(), d = this.def; if (!v || !d) return; v.car.damage = 0; v.car.slides = false; if (d.empty) { v.traffic.density = 'empty'; v.traffic.agents.length = 0; }
    const run = this.run = new Run(groundOf(v, { horn: () => this.h.horn(), lend: (id, colour) => this.h.car(id, colour), circuit: () => this.h.circuit(), metro: () => { const t = this.h.actors().transit; return t.rail && t.time >= 0 ? { rail: t.rail, time: () => t.time, set: s => t.set(s) } : null; } }), d, (Date.now() / 1000) | 0); v.touch = c => run.touch(c); v.solids = () => run.boxes(); this.h.release(); run.step(0); this.pending = !again || !this.known.has(d.id); if (this.pending) void this.settle(d, run); this.publish(1);
  }
  /** The start card stands over the picture while the shapes of this caper and the cars that it lends are loaded, linked and drawn once. Nothing of it is left for the drive. */
  private async settle(d: Def, run: Run) {
    const wait = (ms: number) => new Promise<void>(ok => setTimeout(ok, ms)), read = wait(1300), on = () => this.run === run; if (!this.known.has(d.id)) {
      const cars = await Promise.race([Promise.all((d.lends ?? []).map(([id, colour]) => this.h.model(id, colour))).catch(() => []), wait(8000).then(() => [])]); if (!on()) return;
      this.view ??= new CaperView(this.h.scene(), model); this.view.prepare(NEEDS[d.id] ?? [], cars); this.view.update(run, 0, this.h.night()); await this.h.linked(5000); this.view?.prepared(); if (!on()) return; this.known.add(d.id);
    } await read; if (!on()) return; this.pending = false; this.h.release(); this.publish(1);
  }
  private clear() { this.view?.prepared(); this.h.cam().glance = 0; const v = this.h.drive(); if (v) { v.touch = v.solids = null; } this.run?.dispose(); this.run = null; this.card = null; this.shot = null; this.looking = false; this.cuts = this.lines = 0; this.goal = ''; this.h.guide(null); }
  /** Back to the open city, in the own car, on the next road. */
  leave() { const v = this.h.drive(), d = this.def, b = this.back; this.clear(); this.def = null; this.pending = false; this.shut = d?.id ?? ''; this.ringT = RING; if (v && b) { v.traffic.density = b.density; v.car.slides = false; v.car.damage = 0; if (d?.empty && !v.pos) { const s = v.o.graph.snap(v.car.x, v.car.y); if (s && s.d < 600) v.placeAt(s); } this.h.sky(null); void this.h.own(); this.h.cam().reset(); } this.back = null; this.publish(1); }
  /** The drive is over. */ end() { this.clear(); this.def = null; this.back = null; this.pending = false; this.offer = null; this.ringing = 0; this.view?.dispose(); this.view = null; this.known.clear(); this.marks?.dispose(); this.marks = null; this.shown = ''; this.state.set(NONE); }
  answer(i: number) { this.run?.answer(i); this.publish(1); }
  phone(yes: boolean) { const o = this.offer; this.offer = null; this.ringing = 0; this.ringT = RING * 2.5; if (yes && o) this.start(o.id); this.publish(1); }
  picture(id: string) { try { return localStorage.getItem(KEEP + id); } catch { return null; } }
  /** A choice with the hands on the wheel: indicator left and right, the horn for the one in the middle. True = used. */
  action(a: Action, down: boolean) {
    const i = a === 'indicatorLeft' ? 0 : a === 'indicatorRight' ? 1 : -1; if (!down || i < 0) return false; const q = this.run?.choice; if (q) { this.answer(i === 1 ? q.list.length - 1 : 0); return true; }
    if (this.card) { if (i) this.leave(); else this.retry(); return true; } if (this.offer?.phone) { this.phone(!!i); return true; } return false;
  }
  /** The car wants to be put right: on closed ground there is no road, so it starts again. True = done. */
  reset() { if (!this.def) return false; if (this.run?.lot || this.def.empty) { this.retry(); return true; } return false; }

  // One step of the drive --------------------------------------------------------------------------------------------------
  step(dt: number) {
    const r = this.run, v = this.h.drive(); if (!r || !v) return; if (!this.pending) r.step(dt); if (v.car.damage > .5) v.car.damage = .5; for (const s of r.sounds.splice(0)) this.h.sound(s, r.line?.who, r.line?.text[at3(this.h.lang())]);
    if (r.cuts !== this.cuts) { this.cuts = r.cuts; v.locate(); v.car.edge = null; this.h.cam().reset(); this.h.canvas().animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: this.h.reduced() ? 1 : 380, easing: 'ease-out' }); }
    if (r.snap && !this.shot) this.shot = this.keep(); if (r.over && !this.card) this.finish(r.over);
  }
  private finish(o: Over) {
    const d = this.def!, L = at3(this.h.lang()), P = this.h.profile(), was = best(P.value.discovered, d.id), w = worth(P.value, d, o); if (o.won) P.set(paidFor(P.value, d, o)); this.card = { won: o.won, stars: o.stars, bonus: o.bonus, who: o.who, line: o.line[L], title: o.title[L], pay: w.pay, item: w.item ? d.item.name[L] : null, picture: null, best: Math.max(was, o.stars) };
    void this.shot?.then(p => { if (this.card && this.def === d) { this.card.picture = p; if (p && o.stars >= was) try { localStorage.setItem(KEEP + d.id, p); } catch { /* full: the card still shows it */ } this.publish(1); } }); this.publish(1);
  }
  private async keep(): Promise<string | null> { try { const b = await this.h.snap(); if (!b) return null; const im = await createImageBitmap(b), W = 720, H = 450, k = Math.max(W / im.width, H / im.height), c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d')!.drawImage(im, (W - im.width * k) / 2, (H - im.height * k) / 2, im.width * k, im.height * k); return c.toDataURL('image/jpeg', .8); } catch { return null; } }

  // One picture ------------------------------------------------------------------------------------------------------------
  /** on = the street is on the screen and moves. */
  frame(dt: number, on: boolean) {
    const v = this.h.drive(), A = this.h.actors(); if (!v || !on && !this.view) { A.extra = null; return; } const r = this.run;
    if (r || this.view) { this.view ??= new CaperView(this.h.scene(), model); this.view.update(r, on ? dt : 0, this.h.night()); A.extra = r ? this.view.extra : null; } if (!on) return;
    { const q = r?.gaze, k = q && !r.view ? Math.max(-.8, Math.min(.8, r.side(q) * .62)) : 0, cam = this.h.cam(); cam.glance += (k - cam.glance) * Math.min(1, dt * 1.6); }
    this.lead(dt); if (!this.def) this.street(dt, v); this.draw(dt, v); this.publish(dt);
  }
  /** The camera of a script. True = it has set the picture. */
  look(dt: number): boolean {
    const w = this.run?.view; if (!w) { this.looking = false; this.aside = 0; return false; } const cam = this.h.cam(), t = this.h.scene().p(w.x, w.y, w.z, new THREE.Vector3()); if (!this.looking) { this.looking = true; cam.arc(w.az, w.el, w.dist * (this.h.scene().camera.aspect < 1 ? 1.35 : 1)); } cam.auto = this.h.reduced() ? 0 : w.turn ?? 0; cam.arcRotate(t, w.h, dt, 0, 0, w.z - 1.5); /* the card covers one side, so the picture moves to the other one */ const C = this.h.scene().camera; this.aside += ((this.card && C.aspect > 1.2 ? 1 : 0) - this.aside) * Math.min(1, dt * 4); if (this.aside > .001) { C.rotateOnWorldAxis(UP, (this.h.lang() === 'ar' ? 1 : -1) * this.aside * .46 * Math.atan(Math.tan(C.fov * Math.PI / 360) * C.aspect)); C.updateMatrixWorld(); } return true;
  }
  /** Tells the guidance of the game where to go. Who loses the way is shown it again. */
  private lead(dt: number) {
    const g = this.run?.goal, way = g?.way ? g : null, k = way ? `${way.x},${way.y}` : ''; this.routeT -= dt; if (k === this.goal && (!way || this.routeT > 0 || this.h.guiding())) return; if (k !== this.goal || way && this.run!.far(way) > 70) { this.goal = k; this.routeT = 4; this.h.guide(way && { name: way.name[at3(this.h.lang())], x: way.x, y: way.y, kind: 'point' }); }
  }
  private place(d: Def, v: Drive) { let p = this.places.get(d.id); if (!p) { const q = d.sign ?? d.at, s = v.o.graph.snap(q.x, q.y); this.places.set(d.id, p = s && s.d < 260 ? { x: s.x, y: s.y } : { x: q.x, y: q.y }); } return p; }
  /** The open city: somebody waves at the road, and now and then the phone rings. */
  private street(dt: number, v: Drive) {
    if (!this.h.open()) { this.offer = null; return; } const c = v.car; let at: Def | null = null, bd = 45; for (const d of CAPERS) { const p = this.place(d, v), q = hyp(p.x - c.x, p.y - c.y); if (q < bd) { bd = q; at = d; } }
    if (!at) this.shut = ''; if (at && at.id === this.shut) at = null; if (at) { this.ringing = 0; this.offer = { id: at.id, phone: false }; this.stood = c.speed < .6 && bd < 16 ? this.stood + dt : 0; if (this.stood > 1) { this.stood = 0; this.start(at.id); } return; } this.stood = 0; if (this.offer && !this.offer.phone) this.offer = null;
    if (this.offer?.phone) { if ((this.ringing -= dt) <= 0) { this.offer = null; this.ringT = RING * 2.5; } else if (Math.floor(this.ringing / 3) !== Math.floor((this.ringing + dt) / 3)) this.h.sound('ring'); return; }
    if ((this.ringT -= dt) > 0) return; if (this.h.guiding()) { this.ringT = 15; return; } /* nobody rings while you drive to something */ const seen = this.h.profile().value.discovered, l = CAPERS.filter(d => !best(seen, d.id)), from = l.length ? l : CAPERS.filter(d => best(seen, d.id) < 3); if (!from.length) { this.ringT = 1e9; return; } this.offer = { id: from[this.rung++ % from.length].id, phone: true }; this.ringing = 14; this.h.sound('ring');
  }
  private draw(dt: number, v: Drive) {
    const l: Mark[] = [], g = this.run?.goal, c = v.car, w = v.o.world, r = this.run; if (g?.post) l.push({ id: 'goal', kind: 'goal', x: g.x, y: g.y, px: g.x, py: g.y, h: 0, active: true }); else if (r && this.pending) { const x = c.x + Math.cos(c.heading) * 160, y = c.y + Math.sin(c.heading) * 160; l.push({ id: 'goal', kind: 'goal', x, y, px: x, py: y, h: 0, active: true }); /* behind the start card: its shaders are linked for later */ } else if (!this.def && this.h.open()) for (const d of CAPERS) { const p = this.place(d, v), q = hyp(p.x - c.x, p.y - c.y); if (q < SHOW) l.push({ id: d.id, kind: 'caper', ...p, ...this.beside(p, v), h: 0, active: false }); }
    if (!l.length && !this.marks) return; (this.marks ??= new FunMarks(this.h.scene())).update(l, c, (x, y) => r?.lot ? r.height(x, y) : w.edgesNear(x, y).length || this.def ? w.surface(x, y, w.terrain(x, y)).z : null, dt, this.h.reduced());
  }
  private beside(p: { x: number; y: number }, v: Drive): { px: number; py: number } { const w = v.o.world, e = w.edgesNear(p.x, p.y).map(e => ({ e, p: w.project(e, p.x, p.y) })).sort((a, b) => Math.abs(a.p.lat) + a.p.over - Math.abs(b.p.lat) - b.p.over)[0]; if (!e || Math.abs(e.p.lat) + e.p.over > 14) return { px: p.x, py: p.y }; const q = w.at(e.e, 1, e.p.s, e.e.hw + 1.6); return { px: q.x, py: q.y }; }
  /** The small map. */
  fill() { const h = this.h.hud, v = this.h.drive(); if (!v || !this.h.open()) return; const g = this.run?.goal, l = this.def ? [] : [...h.marks ?? []]; if (g) l.push({ x: g.x, y: g.y, kind: 'goal', active: true }); else if (!this.def) for (const d of CAPERS) { const p = this.place(d, v); if (Math.abs(p.x - h.x) < 900 && Math.abs(p.y - h.y) < 900) l.push({ ...p, kind: 'caper', active: false }); } h.marks = l; }
  pins() { const v = this.h.drive(); return v ? CAPERS.map(d => ({ id: `caper:${d.id}`, kind: 'caper' as const, ...this.place(d, v), title: d.name[at3(this.h.lang())] })) : []; }

  private publish(dt: number) {
    if ((this.uiT -= dt) > 0) return; this.uiT = .1; const r = this.run, i = at3(this.h.lang()), g = r?.goal, m = r?.meter, q = r?.line, over = !!this.card, far = g && r ? r.far(g) : 0, round = (v: number, n: number) => Math.round(v * n) / n, V = q && VOICES[q.who as keyof typeof VOICES];
    const s: CaperState = { id: this.def?.id ?? null, call: q && V && !over && !this.pending ? { who: q.who, name: V.name[i], hue: V.hue, text: q.text[i], n: q.n } : null, task: r?.task?.[i] ?? '', goal: g && !over ? { name: g.name[i], dist: far < 100 ? Math.round(far / 5) * 5 : Math.round(far / 10) * 10, turn: Math.round(-wrap(r!.side(g)) * 180 / Math.PI / 10) * 10 } : null,
      meter: m && !over ? { kind: m.kind, label: m.label[i], v: round(m.v, 100), layers: m.layers?.map(x => round(x, 60)), a: m.a === undefined ? undefined : round(m.a, 200), b: m.b === undefined ? undefined : round(m.b, 200), marks: m.marks?.map(t => t[i]) } : null, count: over ? null : r?.count ?? null, clock: over || r?.clock == null ? null : Math.ceil(r.clock),
      choice: r?.choice ? { q: r.choice.q[i], list: r.choice.list.map(t => t[i]), left: round(r.choice.left / r.choice.of, 20) } : null, over: this.card && { ...this.card }, offer: this.def ? null : this.offer, ready: this.pending && !!r }, k = JSON.stringify({ ...s, over: s.over && [s.over.won, s.over.pay, !!s.over.picture] }); if (k !== this.shown) { this.shown = k; this.state.set(s); }
  }
  /** Who rings for a caper. */ static caller(id: string) { return VOICES[(CALLER[id] ?? 'party') as keyof typeof VOICES]; }
}
