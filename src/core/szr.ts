import raw from '../../data/roadside/szr.json';
import { Cls, EF, type Edge } from './types';

/** Sheikh Zayed Road beside its lanes, stretch by stretch, as dated dashcam pictures show it. data/roadside/szr.json holds the stretches with a picture for each.
 *  Rails and walls (roadside.ts), kerbs and high walls (mesh.ts) and lawns and beds (streetLayout.ts) read the same rows. */
export interface Edging {
  /** what stands at the edge of the paving: a steel rail, a concrete barrier, a kerb and nothing else, or open sand without either */ kind: 'steel' | 'wall' | 'kerb' | 'open';
  /** kerb stones in black and white */ paint: boolean; /** metres of red paving behind the kerb */ brick: number; /** metres from the paving to a low white wall */ wall: number;
  /** the high ribbed wall of a cutting: km where it begins, stands in full, begins to fall and ends, and its height */ high: readonly number[] | null;
  /** metres of lawn */ lawn: number; /** rows of plants: metres from the paving, kind */ beds: readonly (readonly [number, 'flowers' | 'hedge'])[];
}
interface Extra { paint?: number; brick?: number; wall?: number; high?: number[]; lawn?: number; beds?: [number, 'flowers' | 'hedge'][] }
type Row = [dir: string, from: number, to: number, kind: Edging['kind'], more: Extra, photo: number, year: number];
const AXIS = raw.axis as [number, number][], ALONG = [raw.start]; for (let i = 1; i < AXIS.length; i++) ALONG.push(ALONG[i - 1] + Math.hypot(AXIS[i][0] - AXIS[i - 1][0], AXIS[i][1] - AXIS[i - 1][1]) / 1000);
const ROWS = (raw.right as unknown as Row[]).map(([dir, from, to, kind, m]) => ({ dir, from, to, edge: { kind, paint: !!m.paint, brick: m.brick ?? 0, wall: m.wall ?? 0, high: m.high ?? null, lawn: m.lawn ?? 0, beds: m.beds ?? [] } as Edging }));
const BARS = raw.bars as unknown as [string, number, number, number?][];

/** Kilometres from the Trade Centre roundabout along the carriageway to Abu Dhabi, and the distance from it. */
export function kmAt(x: number, y: number): { km: number; off: number; h: number } {
  let km = 0, off = 1e9, h = 0; for (let i = 1; i < AXIS.length; i++) { const [ax, ay] = AXIS[i - 1], dx = AXIS[i][0] - ax, dy = AXIS[i][1] - ay, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))), d = Math.hypot(ax + dx * u - x, ay + dy * u - y); if (d < off) { off = d; km = ALONG[i - 1] + (ALONG[i] - ALONG[i - 1]) * u; h = Math.atan2(dy, dx); } }
  return { km, off, h };
}
/** The part of the road that a piece of it covers, km at both ends. The two carriageways lie at most 35 m apart. */
export interface Stretch { dir: 'S' | 'N'; a: number; b: number }
const known = new WeakMap<Edge, Stretch | null>();
export function stretch(e: Edge): Stretch | null {
  let r = known.get(e); if (r !== undefined) return r; r = null; const n = e.x.length;
  if (e.cls === Cls.MOTORWAY && e.flags & EF.ONEWAY && !(e.flags & (EF.LINK | EF.TUNNEL | EF.COVERED))) { const p = kmAt(e.x[0], e.y[0]), q = kmAt(e.x[n - 1], e.y[n - 1]), c = Math.cos(Math.atan2(e.y[n - 1] - e.y[0], e.x[n - 1] - e.x[0]) - p.h); if (Math.max(p.off, q.off) < 48 && Math.abs(c) > .9 && Math.abs(p.km - q.km) * 1000 > e.len * .8) r = { dir: c > 0 ? 'S' : 'N', a: p.km, b: q.km }; }
  known.set(e, r); return r;
}
/** Km at a station of a piece. */ export const kmOf = (e: Edge, q: Stretch, s: number) => q.a + (q.b - q.a) * s / e.len;
/** What the pictures show at the right edge, or null where none was read. */
export function edging(dir: 'S' | 'N', km: number): Edging | null { for (const r of ROWS) if (r.dir === dir && km >= r.from && km < r.to) return r.edge; return null; }
/** Height of the high wall at a km, metres. */
export function highAt(g: Edging, km: number): number { const q = g.high; if (!q) return 0; const [a, b, c, d, h] = q; return h * Math.max(0, Math.min(1, (km - a) / (b - a || 1), (d - km) / (d - c || 1))); }
/** Yellow lines across the lanes: the station of the first line of each group on a piece, and how many lanes from the right it covers, 0 for all. */
export function yellow(e: Edge): [number, number][] { const q = stretch(e); if (!q) return []; return BARS.flatMap(([dir, km, , lanes]) => { const u = (km - q.a) / (q.b - q.a); return dir === q.dir && u >= 0 && u < 1 ? [[u * e.len, lanes ?? 0] as [number, number]] : []; }); }
/** Lines in a group and metres between them. The pictures show at least four and about 5 m; the exact number is an estimate. */ export const LINES = 5, GAP = 5;
/** From the paving to the high wall, metres. */ export const BACK = 1.1;
/** A lamp here carries a light box with a picture, as the photos show on nearly every mast of the median. */ export function boxed(e: Edge, s: number): boolean { const q = stretch(e); if (!q) return false; const km = kmOf(e, q, s); return raw.boxes.some(([a, b]) => km >= a && km < b); }
/** Red paint in every lane where the limit changes: from, to, metres along a piece. */ export function reds(e: Edge): [number, number][] { const q = stretch(e); if (!q) return []; const sign = q.dir === 'S' ? 1 : -1, at = (km: number) => (km - q.a) / (q.b - q.a) * e.len; return (raw.reds as unknown as [string, number, number][]).filter(r => r[0] === q.dir).map(([, km, m]) => [Math.max(1, at(km)), Math.min(e.len - 1, at(km + sign * m / 1000))] as [number, number]).filter(([a, b]) => b - a > 4); }
/** A concrete barrier stands in the median here. */ export const walledLeft = (dir: 'S' | 'N', km: number) => (raw.left as unknown as [string, number, number][]).some(r => r[0] === dir && km >= r[1] && km < r[2]);
