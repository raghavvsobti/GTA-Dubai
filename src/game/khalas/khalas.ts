/** KHALAS from the last moment to the kerb of the hospital: stamp, dark, bed, bill, street. What the screen shows is in `view`. No three.js: the camera and the ward come from the host. */
import type { Lang } from '../api';
import { Store } from '../../core/store';
import { newOdds } from './book';
import { LINES, pick3, type Cause, type By } from './causes';
import { Ending, LOG, type Fate, type KhalasSave, type Phase } from './ending';
import { billOf, lineTime, pickScene, stay, type Bill, type Mode3, type Said, type Scene, type Voice } from './scenes';
export interface Facts { inside: boolean; car: string; hour: number; rain: number; x: number; y: number; carAt: number; place: string; day: string }
export interface KhalasHost {
  lang(): Lang; mode(): Mode3; facts(): Facts; load(): KhalasSave; keep(s: KhalasSave): void; money(): number; pay(n: number): void;
  /** it is dark now: the street moves on to the hospital. In Gangster mode it gives the cash that was lost */ move(f: Fate): number;
  /** the room with the bed, null = this device or this moment has none */ ward(s: Scene): Promise<{ speak(who: Voice | null): void; close(): void } | null>;
  /** noise of the street on or off */ hush(on: boolean): void; sound(what: 'end' | 'stamp' | 'bed' | 'page'): void; /** the first moment, for camera and body */ begun(f: Fate): void; /** you stand at the kerb */ over(f: Fate): void;
}
export interface KhalasView { phase: Phase; cause: Cause; line: number; by: By; kmh: number; place: string; day: string; no: number; said: readonly Said[]; at: number; phone: boolean; room: boolean; bill: Bill | null; group: number; fresh: readonly string[]; mode: Mode3 }
export const NONE: KhalasView = { phase: 'off', cause: 'crash', line: 0, by: '', kmh: 0, place: '', day: '', no: 0, said: [], at: 0, phone: false, room: false, bill: null, group: 0, fresh: [], mode: 'free' };
export class Khalas {
  readonly view = new Store<KhalasView>(NONE); readonly end = new Ending(); private lineT = 0; private hit = false; private scene: Scene | null = null; private ward: { speak(who: Voice | null): void; close(): void } | null = null; private ready = false; private run = 0; private clock = 0; private last = -1;
  constructor(private h: KhalasHost, private rnd: () => number = Math.random) {}
  get on() { return this.end.on; } get pace() { return this.end.pace; } get still() { return this.end.still; }
  begin(f: Fate): boolean {
    if (!this.end.begin(f)) return false; const H = this.h, s = H.load(), a = H.facts(), n = s.n + 1, line = s.causes.filter(c => c === f.cause).length % LINES[f.cause].length, mode = H.mode();
    const fresh = newOdds({ cause: f.cause, by: f.by, kmh: f.kmh, inside: a.inside, car: a.car, hour: a.hour, rain: a.rain, x: a.x, y: a.y, carAt: a.carAt, n, since: this.last < 0 ? -1 : this.clock - this.last, before: s.causes }, s.odd), scene = this.scene = pickScene(f.cause, s.seen, this.rnd);
    H.keep({ n, causes: [...s.causes, f.cause].slice(-60), seen: [...s.seen, scene.id].slice(-60), odd: [...s.odd, ...fresh], log: [...s.log, { c: f.cause, l: line, by: f.by ?? '', kmh: Math.round(f.kmh ?? 0), day: a.day }].slice(-LOG) });
    this.hit = false; this.ready = false; this.view.set({ phase: 'stamp', cause: f.cause, line, by: f.by ?? '', kmh: Math.round(f.kmh ?? 0), place: a.place, day: a.day, no: n, said: stay(scene, n, mode), at: 0, phone: !!scene.phone, room: false, bill: null, group: 0, fresh, mode }); H.begun(f); H.sound('end'); return true;
  }
  /** Any key, a tap or a button. */
  press() { const was = this.end.phase; if (!this.end.press()) return; if (was === 'stamp') this.enter('dark'); else if (was === 'bed') this.next(); }
  /** The whole scene, not only a line. */
  skip() { if (this.end.phase === 'bed') this.out(); else this.press(); }
  private next() { const v = this.view.value; if (v.at + 1 >= v.said.length) { this.out(); return; } this.say(v.at + 1); }
  private say(at: number) { this.lineT = 0; const v = this.view.value; this.view.patch({ at }); this.ward?.speak(v.said[at]?.who ?? null); if (at === Math.max(1, v.said.length - 2) || at === v.said.length - 1 && v.said.length < 3) this.h.sound('page'); }
  private out() { this.end.leave(); this.enter('back'); }
  private enter(p: Phase) {
    const H = this.h, v = this.view.value;
    if (p === 'dark') { H.hush(true); const run = ++this.run, had = H.money(), lost = H.move(this.end.fate), bill = billOf(v.mode, v.mode === 'gang' ? lost : had, v.no); if (v.mode !== 'gang' && bill.pay) H.pay(bill.pay); this.view.patch({ phase: 'dark', bill }); H.sound('bed'); this.ready = false; void H.ward(this.scene!).catch(() => null).then(w => { if (run !== this.run || !this.end.still) { w?.close(); return; } this.ward = w; this.ready = true; if (this.end.phase === 'bed') { this.view.patch({ room: !!w }); w?.speak(v.said[this.view.value.at]?.who ?? null); } }); }
    else if (p === 'bed') { this.view.patch({ phase: 'bed', room: !!this.ward }); this.say(0); }
    else if (p === 'back') { this.run++; this.ward?.close(); this.ward = null; this.view.patch({ phase: 'back', room: false }); H.hush(false); H.over(this.end.fate); }
    else if (p === 'off') { this.last = this.clock; this.view.patch({ phase: 'off' }); }
  }
  /** dt in real seconds. */
  step(dt: number) {
    this.clock += dt; if (!this.end.on) return; const p = this.end.step(dt, this.ready); if (p) this.enter(p); if (this.end.phase === 'stamp' && !this.hit && this.end.t >= .75) { this.hit = true; this.h.sound('stamp'); }
    if (this.end.phase === 'bed' && !p) { this.lineT += dt; const v = this.view.value, s = v.said[v.at]; if (!s || this.lineT > lineTime(pick3(s.text, this.h.lang()))) this.next(); }
  }
  /** The drive is over in the middle of it. */
  drop() { if (!this.end.on) return; this.run++; this.ward?.close(); this.ward = null; if (this.end.still) this.h.hush(false); this.end.phase = 'off'; this.view.patch({ phase: 'off', room: false }); }
}
