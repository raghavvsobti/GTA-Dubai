/** Metro, tram and monorail: tracks from the map, trains from a simulated timetable. Nothing here is live data. Input: public/world/rail.json.gz of pipeline/13_rail.py. */
import { packed } from './paths';

export type LineId = 'red' | 'green' | 'tram' | 'mono';
export interface RailStation { id: string; name: string; ar: string; ref: string; lines: LineId[]; x: number; y: number; /** height of the rail top */ z: number; /** ground */ g: number; h: number; /** above the ground */ up: boolean; /** between the two tracks */ gap: number }
export interface Deck { k: number; /** x, y, rail top, ground */ c: Float32Array; /** distance of the two tracks, 0 = one track */ w: number[] }
/** x, y, rail top, heading, kind (1 metro, 2 monorail, 3 cross beam on two columns, 4 below a station hall), width, column beside the middle, ground. Kind 3: the two numbers are the distances left and right. */
export type Pier = [x: number, y: number, z: number, h: number, kind: number, a: number, b: number, g: number];
export interface Footbridge { c: number[][]; z: number; ends: [number, number]; g: [number, number]; legs: [number, number, number][] }
export interface RailFile { lines: Record<LineId, { kind: number; name: string; ar: string }>; stations: RailStation[]; runs: { id: string; line: LineId; pts: number[]; stops: [number, number][]; under: number[]; up0: boolean }[]; decks: { k: number; c: number[]; w: number[] }[]; piers: Pier[]; foot: { c: number[]; z: number; ends: [number, number]; g: [number, number]; legs: [number, number, number][] }[]; scale: number; note: string }

/** Consist from the front: length and model of each car. Metro 85.5 m, 2.78 x 3.88 m (published). Tram 44 m, 2.65 m (published). The monorail cars are our estimate, three cars are published. */
export const CONSIST: Record<LineId, { cars: { len: number; model: string; flip?: boolean }[]; /** share of the car length between the bogies */ base: number }> = (() => {
  const metro = { cars: [{ len: 17.55, model: 'metro_end' }, { len: 16.8, model: 'metro_mid' }, { len: 16.8, model: 'metro_mid' }, { len: 16.8, model: 'metro_mid' }, { len: 17.55, model: 'metro_gold', flip: true }], base: .66 };
  return { red: metro, green: metro, tram: { cars: [{ len: 7.4, model: 'tram_end' }, ...Array.from({ length: 5 }, (_, i) => ({ len: 5.84, model: i % 2 ? 'tram_mid' : 'tram_link' })), { len: 7.4, model: 'tram_end', flip: true }], base: .7 }, mono: { cars: [{ len: 14.8, model: 'mono_end' }, { len: 13.9, model: 'mono_mid' }, { len: 14.8, model: 'mono_end', flip: true }], base: .62 } };
})();
export const trainLength = (l: LineId) => CONSIST[l].cars.reduce((a, c) => a + c.len, 0);

/** Service pattern, a simulation. Peak hours 7 to 9 and 16 to 20 are published by RTA. Hours of Monday to Thursday: RTA timetable page, 5:00 to 24:00. Red Line peak: 3 min 45 s on the shared section, half of it on each branch. Green Line peak: 5 min (RTA 2020). Tram: 6 min is the published minimum. Monorail: about 15 min. The rest is estimated. */
export const SERVICE: Record<LineId, { peak: number; off: number; /** hours by day, Sunday first; 25 = 1 at night */ open: [number, number][]; vmax: number; acc: number; dwell: number; turn: number }> = {
  red: { peak: 450, off: 720, open: [[8, 24], [5, 24], [5, 24], [5, 24], [5, 24], [5, 25], [5, 24]], vmax: 24, acc: .95, dwell: 28, turn: 60 }, green: { peak: 300, off: 450, open: [[8, 24], [5, 24], [5, 24], [5, 24], [5, 24], [5, 25], [5, 24]], vmax: 22, acc: .95, dwell: 28, turn: 60 },
  tram: { peak: 480, off: 600, open: [[9, 25], [6, 25], [6, 25], [6, 25], [6, 25], [6, 25], [6, 25]], vmax: 9.5, acc: .9, dwell: 32, turn: 60 }, mono: { peak: 900, off: 900, open: Array.from({ length: 7 }, () => [9, 22] as [number, number]), vmax: 15, acc: .8, dwell: 45, turn: 60 },
};
export const isPeak = (hour: number) => { const h = hour % 24; return h >= 7 && h < 9 || h >= 16 && h < 20; };

export interface Run { id: string; line: LineId; x: Float64Array; y: Float64Array; z: Float32Array; s: Float64Array; len: number; /** first index of each piece in a tunnel, and its end */ dark: [number, number][]; stops: { s: number; st: number; /** arrival and departure, seconds after the start */ arr: number; dep: number }[]; time: number; offset: number }
export interface Train { run: Run; n: number; /** front of the train */ s: number; v: number; /** seconds until it leaves, 0 while it moves */ dwell: number; /** the stop it stands at or runs to */ next: number }
export interface Pose { x: number; y: number; z: number; h: number; pitch: number }

function undelta(a: number[], n: number, q: number) { const o = new Float64Array(a.length); for (let i = 0; i < a.length; i++) o[i] = (i < n ? 0 : o[i - n]) + a[i]; for (let i = 0; i < o.length; i++) o[i] /= q; return o; }
/** Seconds for a start, a run and a stop over d metres. */
export function legTime(d: number, v: number, a: number) { const r = v * v / a; return d >= r ? d / v + v / a : 2 * Math.sqrt(d / a); }
function legPos(t: number, d: number, vm: number, a: number): [s: number, v: number] { const T = legTime(d, vm, a), v = Math.min(vm, Math.sqrt(d * a)), k = v / a; if (t <= 0) return [0, 0]; if (t >= T) return [d, 0]; if (t < k) return [a * t * t / 2, a * t]; if (t > T - k) { const u = T - t; return [d - a * u * u / 2, a * u]; } return [v * k / 2 + v * (t - k), v]; }

export class Rail {
  readonly stations: RailStation[]; readonly runs: Run[]; readonly decks: Deck[]; readonly piers: Pier[]; readonly foot: Footbridge[]; readonly lines: RailFile['lines']; private plan = new Map<string, number[]>();
  constructor(j: RailFile) {
    this.stations = j.stations; this.lines = j.lines; this.piers = j.piers; this.decks = j.decks.map(d => ({ k: d.k, w: d.w, c: Float32Array.from(undelta(d.c, 4, j.scale)) })); this.foot = j.foot.map(f => { const c = undelta(f.c, 2, j.scale), o: number[][] = []; for (let i = 0; i < c.length; i += 2) o.push([c[i], c[i + 1]]); return { ...f, c: o }; });
    this.runs = j.runs.map(r => {
      const p = undelta(r.pts, 3, j.scale), n = p.length / 3, x = new Float64Array(n), y = new Float64Array(n), z = new Float32Array(n), s = new Float64Array(n); for (let i = 0; i < n; i++) { x[i] = p[i * 3]; y[i] = p[i * 3 + 1]; z[i] = p[i * 3 + 2]; if (i) s[i] = s[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]); }
      const S = SERVICE[r.line], half = trainLength(r.line) / 2, dark: [number, number][] = []; let up = r.up0, from = 0; for (const i of [...r.under, n - 1]) { if (!up) dark.push([s[from], s[i]]); from = i; up = !up; }
      // A stop is where the middle of the train stands. The clock of a run starts when the first train leaves.
      let t = 0; const stops = r.stops.map(([m, st], i) => { const at = Math.min(s[n - 1], m + half); if (i) t += legTime(at - Math.min(s[n - 1], r.stops[i - 1][0] + half), S.vmax, S.acc); const arr = t; t += i ? S.dwell : 0; return { s: at, st, arr, dep: t }; });
      return { id: r.id, line: r.line, x, y, z, s, len: s[n - 1], dark, stops, time: t, offset: r.id.startsWith('red_j') ? .5 : 0 };
    });
  }
  static async load(base: string): Promise<Rail> { const { gunzip } = await import('./tile'); return new Rail(JSON.parse(new TextDecoder().decode(await gunzip(await (await fetch(base + packed('rail.json.gz'))).arrayBuffer())))); }

  /** Departures from the first stop in seconds of the day. The two branches of the Red Line leave in turn. */
  departures(run: Run, day: number): number[] {
    const key = run.id + day, old = this.plan.get(key); if (old) return old; const S = SERVICE[run.line], [a, b] = S.open[(day % 7 + 7) % 7], o: number[] = []; let t = a * 3600; const gap = (q: number) => isPeak(q / 3600) ? S.peak : S.off;
    while (t < b * 3600) { o.push(t + gap(t) * run.offset); t += gap(t); } this.plan.set(key, o); return o;
  }
  /** Trains of one run at a time of day in seconds. Trains that left before midnight still run after it. */
  trains(run: Run, t: number, day = 1, out: Train[] = []): Train[] {
    for (const [d, dt] of [[day, 0], [day - 1, 86400]] as const) { const D = this.departures(run, d), hold = SERVICE[run.line].turn; let i = D.length - 1; while (i >= 0 && D[i] - hold > t + dt) i--; for (; i >= 0 && t + dt - D[i] <= run.time + hold; i--) out.push(this.at(run, t + dt - D[i], d * 1000 + i)); } return out;
  }
  /** A train e seconds after its start. Give `o` to use it again. */
  at(run: Run, e: number, n: number, o: Train = { run, n, s: 0, v: 0, dwell: 0, next: 0 }): Train {
    const S = SERVICE[run.line], P = run.stops; o.v = o.dwell = 0; if (e <= P[0].dep) { o.s = P[0].s; o.dwell = P[0].dep - e; o.next = 0; return o; } let i = 1; while (i < P.length - 1 && e > P[i].dep) i++;
    const q = P[i]; o.next = i; if (e >= q.arr) { o.s = q.s; o.dwell = Math.max(.01, q.dep - e); return o; } const from = P[i - 1], [d, v] = legPos(e - from.dep, q.s - from.s, S.vmax, S.acc); o.s = from.s + d; o.v = v; return o;
  }
  pose(run: Run, s: number, o: Pose = { x: 0, y: 0, z: 0, h: 0, pitch: 0 }): Pose {
    const S = run.s, q = Math.max(0, Math.min(run.len, s)); let a = 0, b = S.length - 1; while (b - a > 1) { const m = a + b >> 1; if (S[m] > q) b = m; else a = m; } const l = S[b] - S[a] || 1, u = (q - S[a]) / l; o.x = run.x[a] + (run.x[b] - run.x[a]) * u; o.y = run.y[a] + (run.y[b] - run.y[a]) * u; o.z = run.z[a] + (run.z[b] - run.z[a]) * u; o.h = Math.atan2(run.y[b] - run.y[a], run.x[b] - run.x[a]); o.pitch = Math.atan2(run.z[b] - run.z[a], l); return o;
  }
  /** Where the middle of car k stands: both bogies are on the track. */
  car(t: Train, k: number, o: Pose = { x: 0, y: 0, z: 0, h: 0, pitch: 0 }): Pose {
    const C = CONSIST[t.run.line]; let s = t.s; for (let i = 0; i < k; i++) s -= C.cars[i].len; const c = C.cars[k], m = s - c.len / 2, b = c.len * C.base / 2, f = this.pose(t.run, m + b, A), r = this.pose(t.run, m - b, B); o.x = (f.x + r.x) / 2; o.y = (f.y + r.y) / 2; o.z = (f.z + r.z) / 2; o.h = Math.atan2(f.y - r.y, f.x - r.x); o.pitch = Math.atan2(f.z - r.z, 2 * b); return o;
  }
  /** Is this place on the run inside a tunnel? */
  dark(run: Run, s: number) { return run.dark.some(([a, b]) => s > a && s < b); }
  /** The next trains at a station, in seconds from now. For signs and calls, simulated. */
  next(station: string, t: number, day = 1, count = 3): { line: LineId; to: string; in: number }[] {
    const o: { line: LineId; to: string; in: number }[] = []; for (const r of this.runs) { const q = r.stops.findIndex(p => this.stations[p.st].id === station); if (q < 0 || q === r.stops.length - 1) continue; for (const [d, dt] of [[day, 0], [day - 1, 86400]] as const) for (const D of this.departures(r, d)) { const w = D + r.stops[q].dep - t - dt; if (w >= 0 && w < 3600) o.push({ line: r.line, to: this.stations[r.stops[r.stops.length - 1].st].name, in: w }); } } return o.sort((a, b) => a.in - b.in).slice(0, count);
  }
}
const A: Pose = { x: 0, y: 0, z: 0, h: 0, pitch: 0 }, B: Pose = { x: 0, y: 0, z: 0, h: 0, pitch: 0 };
