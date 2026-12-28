/** The end of a life, step by step: the stamp, a dark moment, the bed, and back to the street. Runs on real seconds. No three.js. */
import type { By, Cause } from './causes';
import { CAUSES } from './causes';
import { ODDS } from './book';
export type Phase = 'off' | 'stamp' | 'dark' | 'bed' | 'back';
/** seconds */ export const T = { stamp: 3.7, /** from here on a key goes on */ skip: 1, /** the stamp hits the paper */ hit: .75, dark: .9, /** the room is not there by then: the words alone */ late: 6, back: .8 } as const;
/** the world meanwhile */ export const PACE = 1 / 3;
export interface Fate { cause: Cause; by?: By; kmh?: number }
/** How the camera goes in each case: metres up and back, radians round, and how long the way takes. */
export const SHOT: Record<Cause, { up: number; back: number; turn: number; from: number }> = { burned: { up: 6.5, back: 9, turn: .5, from: 1.6 }, blast: { up: 4, back: 13, turn: -.35, from: 1.2 }, fight: { up: 3.2, back: 3.6, turn: .9, from: .9 }, shot: { up: 5.5, back: 4.5, turn: -.7, from: 1 }, drowned: { up: 7.5, back: 4, turn: .25, from: 1.4 }, runover: { up: 8, back: 3, turn: .6, from: 1 }, crash: { up: 5, back: 8, turn: -.8, from: 1.5 }, fall: { up: 3.5, back: 7, turn: 0, from: 2 }, heat: { up: 15, back: 5, turn: .3, from: 1 } };
export class Ending {
  phase: Phase = 'off'; t = 0; fate: Fate = { cause: 'crash' }; private gap = 0;
  /** in the stamp the world goes slowly, later it stands */ get pace() { return this.phase === 'stamp' ? PACE : 1; }
  get on() { return this.phase !== 'off'; } /** the street stands still behind the scene */ get still() { return this.phase === 'dark' || this.phase === 'bed'; }
  begin(f: Fate): boolean { if (this.phase !== 'off') return false; this.fate = f; this.phase = 'stamp'; this.t = 0; this.gap = 0; return true; }
  private to(p: Phase) { this.phase = p; this.t = 0; this.gap = .3; }
  /** Any key. True when it did something. */
  press(): boolean { if (this.gap > 0) return false; if (this.phase === 'stamp' && this.t >= T.skip) { this.to('dark'); return true; } if (this.phase === 'bed') { this.gap = .3; return true; } return false; }
  leave() { if (this.phase === 'bed' || this.phase === 'dark') this.to('back'); }
  /** dt in real seconds. ready: the room can be shown. Gives the phase that has just begun, or null. */
  step(dt: number, ready: boolean): Phase | null {
    const was = this.phase; if (was === 'off') return null; const fresh = this.t === 0 && was === 'dark'; this.t += dt; this.gap -= dt; if (fresh) return 'dark';
    if (was === 'stamp' && this.t >= T.stamp) { this.to('dark'); return this.step(1e-6, false); } if (was === 'dark' && this.t >= T.dark && (ready || this.t >= T.late)) { this.to('bed'); return 'bed'; } if (was === 'back' && this.t >= T.back) { this.to('off'); return 'off'; } return null;
  }
}
/** What is kept in the save. Every field may be missing in an older one. */
export interface KhalasSave { n: number; causes: Cause[]; seen: string[]; odd: string[]; log: { c: Cause; l: number; by?: By; kmh?: number; day: string }[] }
export const LOG = 24;
export const newKhalas = (): KhalasSave => ({ n: 0, causes: [], seen: [], odd: [], log: [] });
export function readKhalas(v: unknown): KhalasSave {
  const s = newKhalas(), r = v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {}, isC = (c: unknown): c is Cause => CAUSES.includes(c as Cause), list = (k: string) => Array.isArray(r[k]) ? r[k] as unknown[] : [];
  s.causes = list('causes').filter(isC).slice(-60); s.seen = list('seen').filter((x): x is string => typeof x === 'string').slice(-60); s.odd = ODDS.map(o => o.id).filter(i => list('odd').includes(i)); s.n = typeof r.n === 'number' && Number.isFinite(r.n) ? Math.max(0, Math.floor(r.n)) : s.causes.length;
  s.log = list('log').filter((q): q is KhalasSave['log'][number] => !!q && typeof q === 'object' && isC((q as { c: unknown }).c)).map(q => ({ c: q.c, l: Number.isInteger(q.l) && q.l >= 0 ? q.l : 0, by: typeof q.by === 'string' ? q.by : '', kmh: Number.isFinite(q.kmh) ? q.kmh : 0, day: typeof q.day === 'string' ? q.day.slice(0, 10) : '' })).slice(-LOG); return s;
}
/** Hits hard enough to end it, m/s. In Gangster mode less is enough. */
export const CRASH = { gang: 26, free: 34 } as const, LANDING = { gang: 13, free: 15 } as const;
/** A long walk at noon in the sand. Seconds without shade or water: a word, a clear warning, the end. */
export const SUN = { word: 120, warn: 190, end: 270, from: 10.5, to: 16 } as const;
export class Sun {
  t = 0; /** hot = noon, dry, on foot in the sand and far from every road and from the car */
  step(dt: number, hot: boolean): 'word' | 'warn' | 'end' | null { const was = this.t; this.t = hot ? was + dt : Math.max(0, was - dt * 6); for (const k of ['end', 'warn', 'word'] as const) if (was < SUN[k] && this.t >= SUN[k]) { if (k === 'end') this.t = 0; return k; } return null; }
}
