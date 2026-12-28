/** Runs the cheat codes in a drive: what each one does, where they are allowed, and that all is as it was when the drive is over. The host is the game, so tests run it without a picture. */
import type { Store } from '../../core/store';
import type { Lang, PlacePoint, Weather } from '../api';
import type { Drive } from '../drive';
import type { Person } from '../../core/person';
import type { Swim } from '../../core/swim';
import { garageCeiling } from '../../core/garage';
import type { Health } from '../health';
import type { Fixed } from '../sky/live';
import { cheats, clean, CODES, find, type CheatState, type Code, type CodeId } from './store';
import { hop, mend, Tune } from './tune';
import { Street } from './city';
import { Bringer, type Brings, type CoatHost } from './bring';
import { Mount, type MountKind } from './mount';
import { CALM, CASH, RoughCodes, sticky, toybox, type Mob } from './rough';
import { chw, codeText, type CheatWord } from './words';

export interface CheatHost {
  drive(): Drive | null; /** is this a drive where codes count? */ may(): boolean; playing(): boolean; lang(): Lang; note(text: string, seconds: number): void; /** all keys up */ release(): void;
  /** the person on foot, null in the car */ person(): Person | null; swim(): Swim; /** the one health of the player */ life(): Pick<Health, 'full'>; /** Gangster mode is on */ gang(): boolean; mob(): Mob | null; /** a firework there */ fire(x: number, y: number, z: number): void;
  settings(): { tc: boolean; density: Drive['traffic']['density']; police: boolean }; most(): number;
  sky(): { hour: number; weather: Weather }; setSky(f: Fixed | null): void; /** times the world clock */ clock(rate: number): void; /** the sky this drive began with */ first(): Fixed | null;
  coat: CoatHost; /** Gangster mode wears the car itself */ wear(code: Brings): void; /** on foot: the car comes to the road beside you */ fetch(): void;
  /** fetches what a mount needs to be seen, then draws it. null = none */ load(kind: 'heli' | 'camel'): Promise<void>; mounted(m: Mount | null, dt: number): void; /** Space and Shift, or the arrows on the screen: -1 to 1 */ climb(): number;
  /** a public road near by, a famous place, or false when there is none. The whole city comes along */ pin(): { x: number; y: number } | null; famous(): { x: number; y: number; name: string } | null; travel(to: { x: number; y: number }): Promise<void>; road(): void; hint(): string;
  /** the car has changed at once: a short dark moment */ blink(): void; sound(good: boolean): void; mended(): void;
}
export interface Answer { ok: boolean; text: string }
export interface CheatApi {
  readonly state: Store<CheatState>; /** the line at the top */ line(on: boolean): void; /** what somebody typed or pressed */ run(text: string): Answer; /** are codes allowed in this drive? */ readonly open: boolean; /** in Gangster mode now */ readonly gang: boolean; rest(id: CodeId): number; /** your car has dents: the button to repair it may show */ readonly hurt: boolean; /** what flies now, and metres over the ground */ readonly fly: 'heli' | 'carpet' | ''; readonly height: number; /** the helicopter no longer flies */ readonly broken: boolean;
}
/** dents from here on are worth a button */ const DENT = .06;
type Do = () => CheatWord | void;

export class Cheats implements CheatApi {
  readonly state = cheats.state; private tune = new Tune(); private street = new Street(); private d: Drive | null = null; private wrong = 0; private told = false;
  private bringer: Bringer; private rough = new RoughCodes(); mount: Mount | null = null; private calls = 0;
  constructor(private h: CheatHost) { this.bringer = new Bringer(h.coat); }
  get open() { return !!this.h.drive() && this.h.may(); }
  get gang() { return this.h.gang(); }
  rest(id: CodeId) { return cheats.rest(id); }
  get hurt() { const d = this.h.drive(); return !!d && this.open && (d.car.damage > DENT || d.burn.t >= 0); }
  /** Share of the normal speed of the game. */
  get pace() { return this.state.value.line ? .1 : (cheats.on('SLOWMO') ? .5 : 1) * (cheats.on('SLOWAIM') && this.h.mob()?.view.aim ? CALM : 1); }
  get fly() { const k = this.mount?.flight && !this.h.person() ? this.mount.kind : ''; return k === 'camel' ? '' : k; } get height() { return Math.round(this.mount?.flight?.over ?? 0); } get broken() { return !!this.mount?.flight?.dead; }
  line(on: boolean) { if (on && (!this.h.playing() || this.state.value.line)) return; if (on) this.h.release(); this.state.patch({ line: on, say: '' }); }

  run(text: string): Answer {
    const L = this.h.lang(), c = find(text), say = (w: CheatWord): Answer => { const t = chw(w, L); this.state.patch({ say: t, n: this.state.value.n + 1, last: clean(text) }); this.h.sound(false); return { ok: false, text: t }; };
    if (!clean(text)) return { ok: false, text: '' }; if (!c) return say((['wrong1', 'wrong2', 'wrong3'] as const)[this.wrong++ % 3]); if (!this.open) return say('not_here'); if (c.group === 'gang' && !this.h.gang()) return say('gang_only');
    const no = this.set(c); if (no) return say(no); this.h.sound(true); const first = !this.told; this.told = true; if (c.id !== 'CHEATSOFF') cheats.use();
    const on = c.kind === 'go' || cheats.on(c.id), t = `${c.id}${on ? '' : ` ${chw('off', L)}`}. ${on ? codeText(c.id, L) : ''}`.trim(); this.state.patch({ say: '', n: this.state.value.n + 1, last: c.id }); this.h.note(first ? `${t} ${chw('once', L)}` : t, first ? 7 : 4); return { ok: true, text: t };
  }
  /** A switch turns, the others happen. Gives the reason when it cannot be. */
  private set(c: Code): CheatWord | void {
    const d = this.h.drive()!; this.begin(d); if (c.kind === 'go') return this.go[c.id]?.(); const on = !cheats.on(c.id); if (on) { const no = this.go[c.id]?.(); if (no) return no; } for (const o of cheats.turn(c.id, on)) this.gone(o); if (!on) this.gone(c.id); else if (c.id === 'FASTCLOCK' || c.id === 'STOPCLOCK') this.sky({}); this.apply(0);
  }
  private begin(d: Drive) { if (this.d !== d) { if (this.d) this.end(); this.d = d; } }
  /** A switch has gone off. */
  private gone(id: CodeId) { if (id === 'FASTCLOCK' || id === 'STOPCLOCK') this.sky({}); if (id === 'SNOWDUBAI') this.sky({ weather: this.h.first()?.weather ?? 'clear' }); if (id === 'CARPET' && this.mount?.kind === 'carpet') this.mount.leave(); }
  private sky(q: { hour?: number; weather?: Weather }) { const s = this.h.sky(); this.h.setSky({ hour: q.hour ?? s.hour, weather: q.weather ?? s.weather, runs: !cheats.on('STOPCLOCK') }); this.touched = true; } private touched = false;
  private weather(weather: Weather): Do { return () => { cheats.turn('SNOWDUBAI', false); this.sky({ weather }); }; }
  /** Is there a roof over you, lower than this? */ private roofed(high: number) { const d = this.d!, p = this.h.person() ?? d.car, r = garageCeiling(d.o.world, p.x, p.y, p.z); return r !== null && r - p.z < high; }
  private bring(code: Brings): Do { return () => { if ((code === 'BIGBUS' || code === 'LONGHAUL') && this.roofed(4.2)) return 'roof'; const d = this.d!, foot = !!this.h.person(); this.unmount(); const come = () => { this.h.blink(); if (foot) this.h.fetch(); }; if (d.afloat.on) d.fished(); if (this.h.gang()) { this.h.wear(code); come(); } else void this.bringer.bring(d, code).then(() => { if (this.d === d) come(); }).catch(e => console.warn('cheat car', e)); }; }
  /** The helicopter and the camel take the place of the car, CARPET keeps it. */
  private ride(kind: MountKind): Do {
    return () => { const d = this.d!; if (kind === 'carpet') { if (this.mount && !this.mount.over) return this.mount.kind === 'carpet' ? undefined : 'not_now'; this.mount = new Mount(kind, d, () => this.h.climb()); return; }
      if (this.roofed(4.2)) return 'roof'; const n = ++this.calls; void this.h.load(kind).then(() => { if (n !== this.calls || this.d !== d || this.h.drive() !== d) return; const foot = !!this.h.person(); if (cheats.on('CARPET')) cheats.turn('CARPET', false); this.unmount(); this.bringer.stop(); if (d.afloat.on) d.fished(); d.car.damage = 0; d.burn.t = d.burn.blown = -1; d.car.power = 1; this.mount = new Mount(kind, d, () => this.h.climb()); this.h.blink(); if (foot) { this.h.fetch(); if (kind === 'heli') this.mount.come(); } this.h.mounted(this.mount, 0); if (kind === 'heli' && !foot) this.h.note(this.h.hint(), 9); }).catch(e => console.warn('cheat mount', e)); };
  }
  private unmount() { const m = this.mount; if (m) { m.end(); this.mount = null; this.h.mounted(null, 0); } }
  private hour(hour: number): Do { return () => this.sky({ hour }); }
  private cops(level: (now: number) => number): Do { return () => { const d = this.d!, P = d.police; if (!P || !this.h.settings().police) return 'no_police'; cheats.turn('DAYOFF', false); cheats.turn('INVISIBLE', false); P.active = true; P.most = 5; this.more = true; d.chase(Math.max(1, Math.min(5, level(P.heat.on ? P.heat.level : 0))) as 1); }; }
  /** the police may go to level 5, whatever the setting says */ private more = false;
  private readonly go: Partial<Record<CodeId, Do>> = {
    CHOPPER: this.ride('heli'), SHIPOFSAND: this.ride('camel'), CARPET: this.ride('carpet'),
    FRESHKARAK: () => { const w = this.h.swim(); w.power = 1; w.out = 0; this.h.life().full(); this.state.patch({ fresh: this.state.value.fresh + 1 }); },
    CASHVAN: () => { const m = this.h.mob(); if (m) m.save.cash += CASH; }, TOYBOX: () => { const g = this.h.mob()?.guns; if (g) toybox(g.arms); }, STICKY: () => { const g = this.h.mob()?.guns; if (g) sticky(g.arms); },
    PINJUMP: () => { const p = this.h.pin(); if (!p) return 'no_pin'; this.unmountForTrip(); void this.h.travel(p); }, SURPRISE: () => { const p = this.h.famous(); if (!p) return 'no_pin'; this.unmountForTrip(); void this.h.travel(p); }, UNSTUCK: () => { if (this.mount?.high) return 'not_now'; this.h.road(); },
    GARAGE: () => { mend(this.d!); this.h.mended(); }, CHEATSOFF: () => this.off(),
    NOPOLICE: () => { this.d!.police?.quit(); }, DAYOFF: () => { this.d!.police?.quit(); }, MORECOPS: this.cops(n => n + 1), ALLCOPS: this.cops(() => 5), HELIHOME: () => { const P = this.d!.police; if (!P?.sky.length) return 'no_heli'; P.grounded = true; },
    FASTLANE: this.bring('FASTLANE'), BIGDUNE: this.bring('BIGDUNE'), TWOWHEELS: this.bring('TWOWHEELS'), PEDALS: this.bring('PEDALS'), YELLOWCAB: this.bring('YELLOWCAB'), BIGBUS: this.bring('BIGBUS'), LONGHAUL: this.bring('LONGHAUL'),
    BLUESKY: this.weather('clear'), RAINYDAY: this.weather('rain'), SHAMAL: this.weather('sandstorm'), MORNINGFOG: this.weather('fog'), THUNDER: this.weather('storm'), HIGHNOON: this.hour(12), SUNSET: this.hour(17.55), MIDNIGHT: this.hour(0), SNOWDUBAI: () => this.sky({ weather: 'overcast' }),
  };
  /** Down to the ground first. */
  private unmountForTrip() { if (cheats.on('CARPET')) { cheats.turn('CARPET', false); this.mount?.end(); this.mount = null; } }
  /** The codes that this build can run: the page shows only these. */
  has(id: CodeId) { const c = CODES.find(q => q.id === id)!; return c.kind !== 'go' || !!this.go[id]; }

  /** What the police step of the game asks. */
  get police() { return { off: cheats.on('DAYOFF'), more: this.more }; }
  /** A key or a button. */
  action(a: string, down: boolean): boolean { const d = this.h.drive(); if (a === 'horn' && down && d && this.d === d && !this.h.person() && cheats.on('HOPHOP')) hop(d); return false; }

  /** Every picture, after everything has moved. */
  frame(dt: number) {
    const d = this.d, m = this.mount; if (!d) return; this.bringer.frame(d, dt, !!this.h.person()); if (!m) return; if (m.over || m.spec && d.car.spec.id !== m.spec.id /* another car was taken */) { if (!m.over) m.drop(); this.mount = null; this.h.mounted(null, 0); return; } if (this.h.person()) m.rest(dt); this.h.mounted(m, dt);
  }
  /** Every picture, before anything moves. dt = seconds of the game. */
  step(dt: number, on: boolean) {
    const d = this.h.drive(); if (this.d && (this.d !== d || !this.open)) this.end(); if (!d || !this.d) return; if (on) for (const o of cheats.step(dt)) { this.gone(o); this.h.note(`${o} ${chw('off', this.h.lang())}.`, 4); } this.apply(on ? dt : 0);
  }
  private apply(dt: number) {
    const d = this.d; if (!d) return; const on = (id: CodeId) => cheats.on(id), s = this.h.settings(), p = this.h.person(), P = d.police; this.tune.step(d, on, s.tc); this.street.step(dt, d, on, s.density, this.h.most(), !p);
    if (P) { P.blind = on('INVISIBLE'); P.slow = on('SLOWCOPS') ? .5 : 1; if (P.grounded && !P.heat.on && !P.sky.length) P.grounded = false; if (this.more && !P.heat.on) this.more = false; }
    if (p) { p.quick = on('SPRINTER') ? 2 : 1; p.leap.spring = on('MOONJUMP') ? 2.7 : 1; p.leap.pull = on('LOWGRAVITY') ? .3 : 1; } if (on('DEEPBREATH')) { const w = this.h.swim(); w.power = 1; w.out = 0; } this.h.clock(on('FASTCLOCK') ? 36 : 1); this.rough.step(this.h.mob(), d, on, (x, y, z) => this.h.fire(x, y, z));
  }
  /** All switches off, the drive goes on. */
  private off() { for (const o of cheats.off()) this.gone(o); this.apply(0); if (this.touched) { this.touched = false; const f = this.h.first(), now = this.h.sky(); this.h.setSky(f && { ...f, hour: f.hour === undefined ? undefined : f.runs ? now.hour : f.hour }); } this.clear(); }
  private clear() { const d = this.d, s = this.h.settings(), p = this.h.person(), P = d?.police; this.tune.end(d, s.tc); this.street.end(d, s.density, this.h.most()); if (P) { P.blind = P.grounded = false; P.slow = 1; } if (p) { p.quick = 1; p.leap.spring = p.leap.pull = 1; } this.more = false; this.h.clock(1); this.rough.end(); }
  /** The drive is over. */
  end() { if (this.d) { this.calls++; const m = this.mount; if (m) { m.drop(); this.mount = null; this.h.mounted(null, 0); if (m.spec) this.bringer.on = true; } this.clear(); this.bringer.end(); this.d = null; this.touched = false; } cheats.end(); }
}
