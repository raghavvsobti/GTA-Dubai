/** The best clean drive of a mission: a small recording, and the comparison with it.
 *  Recordings stay on the device. The score itself is part of the profile, see daily.ts. */
import type { JourneyResult } from '../api';
import { isDaily } from './daily';

/** One moment: seconds, map position, heading, score up to here, metres driven. */
export interface Moment { t: number; x: number; y: number; z: number; h: number; score: number; s: number }
export interface Ghost { v: 1; id: string; car: string; colour: string; score: number; at: string; data: string }

export const VERSION = 1, MAX_ITEMS = 24, MAX_ONE = 24e3, MAX_ALL = 240e3;
const KEY = 'dd.best', N = 7, UNIT = [.1, .1, .1, .1, .01, 1, 1];
const row = (m: Moment) => [m.t, m.x, m.y, m.z, m.h, m.score, m.s];

/** Leaves out moments that lie on a straight line between their neighbours, in place and in time. */
export function thin(l: Moment[], off: number): Moment[] {
  if (l.length < 3) return l; const out = [l[0]]; let a = 0;
  for (let i = 2; i <= l.length; i++) {
    const b = l[i]; let bad = !b || b.t - l[a].t > 20; if (b && !bad) for (let k = a + 1; k < i; k++) { const u = (l[k].t - l[a].t) / Math.max(1e-6, b.t - l[a].t), q = (f: 'x' | 'y' | 'z' | 'h' | 'score') => Math.abs(l[a][f] + (b[f] - l[a][f]) * u - l[k][f]); if (Math.hypot(q('x'), q('y')) > off || q('z') > .4 || q('h') > .06 + off * .04 || q('score') > 1.5) { bad = true; break; } }
    if (bad) { a = i - 1; out.push(l[a]); }
  }
  return out;
}

const text = (b: number[]) => { let s = ''; for (const c of b) s += String.fromCharCode(c); return btoa(s); };
/** Whole steps against the moment before, seven bits to a byte. */
export function pack(l: Moment[]): string {
  const b: number[] = [], last = new Array<number>(N).fill(0); const put = (v: number) => { let u = v < 0 ? -v * 2 - 1 : v * 2; do { const c = u % 128; u = Math.floor(u / 128); b.push(u ? c | 128 : c); } while (u); };
  put(l.length); for (const m of l) row(m).forEach((v, i) => { const q = Math.round(v / UNIT[i]); put(q - last[i]); last[i] = q; }); return text(b);
}
export function unpack(data: string): Moment[] {
  try {
    const s = atob(data); let i = 0; const get = () => { let u = 0, k = 1, c = 128; while (c & 128) { if (i >= s.length) throw new Error('cut'); c = s.charCodeAt(i++); u += (c & 127) * k; k *= 128; } return u % 2 ? -(u + 1) / 2 : u / 2; };
    const n = get(), last = new Array<number>(N).fill(0), out: Moment[] = []; if (n < 0 || n > 2e5) return []; for (let q = 0; q < n; q++) { for (let k = 0; k < N; k++) last[k] += get(); const v = last.map((w, k) => w * UNIT[k]); out.push({ t: v[0], x: v[1], y: v[2], z: v[3], h: v[4], score: v[5], s: v[6] }); } return out;
  } catch { return []; }
}
/** A long drive gets a coarser line until it fits. null = nothing worth keeping. */
export function makeGhost(id: string, car: string, colour: string, score: number, l: Moment[], at = new Date().toISOString()): Ghost | null {
  if (l.length < 5) return null; for (let off = .25; off < 9; off *= 1.7) { const data = pack(thin(l, off)); if (data.length <= MAX_ONE) return { v: VERSION, id, car, colour, score, at, data }; } return null;
}

/** Finished, no critical and no major mistake. */
export const cleanRun = (r: Pick<JourneyResult, 'completed' | 'criticalFail' | 'incidents'>) => r.completed && !r.criticalFail && !r.incidents.some(i => i.severity !== 'minor');

type Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const box = (): Box | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };
const good = (g: unknown): g is Ghost => { const q = g as Ghost; return !!q && typeof q === 'object' && q.v === VERSION && typeof q.id === 'string' && typeof q.car === 'string' && typeof q.colour === 'string' && Number.isFinite(q.score) && typeof q.at === 'string' && typeof q.data === 'string' && q.data.length <= MAX_ONE; };
/** A file of a later version, a broken file and broken entries count as empty. */
export function readGhosts(raw: string | null): Ghost[] { try { const v = JSON.parse(raw ?? 'null'); return v?.v === VERSION && Array.isArray(v.items) ? v.items.filter(good) : []; } catch { return []; } }
/** Newest first. Past daily drives leave before the missions, because their route is over. */
export function fit(l: Ghost[], today: string): Ghost[] {
  const old = (g: Ghost) => isDaily(g.id) && g.id !== today ? 1 : 0, s = [...l].sort((a, b) => old(a) - old(b) || (a.at < b.at ? 1 : -1)).slice(0, MAX_ITEMS); let n = 0; return s.filter(g => (n += g.data.length + 200) <= MAX_ALL);
}
export class Bests {
  constructor(private store: Box | null = box()) {}
  all() { return readGhosts(this.store?.getItem(KEY) ?? null); }
  get(id: string) { return this.all().find(g => g.id === id) ?? null; }
  /** Keeps the better of the old and the new one. false = nothing changed. */
  put(g: Ghost, today: string): boolean {
    const l = this.all(), was = l.find(q => q.id === g.id); if (was && was.score >= g.score || !this.store) return false; let next = fit([g, ...l.filter(q => q.id !== g.id)], today); if (!next.includes(g)) return false;
    for (;;) { try { this.store.setItem(KEY, JSON.stringify({ v: VERSION, items: next })); return true; } catch { if (next.length < 2) return false; next = next.slice(0, Math.floor(next.length / 2)); if (!next.includes(g)) next[next.length - 1] = g; } }
  }
  clear() { try { this.store?.removeItem(KEY); } catch { /* private mode */ } }
}

/** Metres between you and the car of your best drive on a public road. It waits and goes with you, so there is nobody to chase. */
const NEAR = 14, FAR = 60, LOST = 45;
const turn = (a: number, b: number, u: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * u;
/** Plays a recording beside the running drive. */
export class Rival {
  readonly line: Moment[]; private i = 0; private mine = 0; private lead = NEAR; private t = 0; /** false = you are on another road than the recording */ on = true;
  /** lap = the car keeps its own time. Only for the circuit. */
  constructor(readonly ghost: Ghost, private lap = false) { this.line = unpack(ghost.data); }
  get ok() { return this.line.length > 4; }
  private at(k: 't' | 's', v: number): Moment {
    const l = this.line; let i = Math.min(this.i, l.length - 2); while (i < l.length - 2 && l[i + 1][k] < v) i++; while (i > 0 && l[i][k] > v) i--; this.i = i; const a = l[i], b = l[i + 1], u = Math.max(0, Math.min(1, (v - a[k]) / Math.max(1e-6, b[k] - a[k]))), q = (f: 'x' | 'y' | 'z' | 'score' | 's' | 't') => a[f] + (b[f] - a[f]) * u; return { t: q('t'), x: q('x'), y: q('y'), z: q('z'), h: turn(a.h, b.h, u), score: a.score, s: q('s') };
  }
  /** A new lap began t seconds ago. */ again(t: number) { this.t = t; this.i = this.j = 0; this.mine = 0; }
  private j = 0;
  /** Your place on the recorded line, in its own metres. */
  private find(x: number, y: number) {
    const l = this.line; let bd = LOST * LOST, best = -1; const try_ = (from: number, to: number) => { for (let i = Math.max(0, from); i < Math.min(l.length - 1, to); i++) { const a = l[i], b = l[i + 1], dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy, u = L ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / L)) : 0, d = (a.x + dx * u - x) ** 2 + (a.y + dy * u - y) ** 2; if (d < bd) { bd = d; best = a.s + (b.s - a.s) * u; this.j = i; } } };
    try_(this.j - 3, this.j + 25); if (best < 0 || bd > 400) try_(0, l.length); this.on = best >= 0; if (best >= 0) this.mine = best;
  }
  /** The other car, and your score minus its score at the same place. On the circuit diff counts seconds, negative = you are ahead. */
  step(dt: number, x: number, y: number, v: number, score: number): { car: Moment | null; diff: number | null } {
    if (!this.ok) return { car: null, diff: null }; this.find(x, y); const same = this.at('s', this.mine), diff = this.on ? Math.round(score - same.score) : null;
    if (this.lap) { this.t += dt; const car = this.at('t', this.t); return { car: this.t > this.line.at(-1)!.t + 1 ? null : car, diff: this.on ? this.t - same.t : null }; }
    if (!this.on) return { car: null, diff: null }; const want = Math.max(NEAR, Math.min(FAR, NEAR + v * 2.2)); this.lead += Math.max(-6 * dt, Math.min(6 * dt, want - this.lead)); return { car: this.at('s', this.mine + this.lead), diff };
  }
}

/** Collects the moments of the running drive, four in a second. */
export class Recorder {
  readonly list: Moment[] = []; /** seconds above a limit */ overT = 0; private next = 0; private h = 0;
  step(dt: number, t: number, c: { x: number; y: number; z: number; heading: number; vx: number }, limit: number, s: number, score: () => number) {
    if (limit > 0 && Math.abs(c.vx) * 3.6 > limit + 2) this.overT += dt; if (t < this.next) return; this.next = t + .25; const n = this.list.length; this.h = n ? this.h + Math.atan2(Math.sin(c.heading - this.h), Math.cos(c.heading - this.h)) : c.heading; if (n < 40000) this.list.push({ t, x: c.x, y: c.y, z: c.z, h: this.h, score: score(), s });
  }
}
