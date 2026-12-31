import { mealRush } from './rhythm';
/** The day of a city on foot: who runs by the water before it gets hot, who walks calmly to a mosque, who sits at a small table outside, who brings a parcel to a door, and how many people are out at this hour. All of it a design choice, nothing is live or counted. The game asks for it (Walkers.daily); without that the pavements are as before. */
import { shopsIn, type Shop } from './fronts';
import { hyp } from './hyp';
import { waterAt } from './shore';
import { halfAt } from './tapers';
import type { Edge } from './types';
import type { Pavement } from './life';

export interface Table { x: number; y: number; z: number; h: number }
export interface Daily { hour: number; /** hot at noon: 0 to 1 */ heat: number; mosques: readonly { x: number; y: number }[]; /** rooms behind the glass where people eat, see facade.ts */ eat: ReadonlySet<number>; /** small tables that stand now */ tables: Table[]; rnd: () => number }
type Eye = { x: number; y: number; h: number };
/** Hours in which people walk to a mosque, a rough estimate for the whole year. */ export const CALLS: readonly (readonly [number, number])[] = [[4.6, 5.7], [11.9, 12.7], [15.2, 15.9], [17.6, 18.7], [19.2, 20.2]];
export const prays = (h: number) => CALLS.some(([a, b]) => h >= a && h <= b);
/** Share of the people who are out: most in the evening, few late at night and in the heat of noon. */
export function out(h: number, heat = 0): number { const P: readonly (readonly [number, number])[] = [[0, .5], [2, .28], [4.5, .25], [7, .7], [10, .85], [13, .85 - .4 * heat], [15.5, .85 - .35 * heat], [17.5, .95], [19, 1], [22, 1], [24, .5]]; for (let i = 1; i < P.length; i++) if (h <= P[i][0]) { const [a, u] = P[i - 1], [b, v] = P[i]; return u + (v - u) * (h - a) / (b - a); } return .5; }
/** Who runs for sport, and when. */ export const sporty = (h: number) => h >= 5 && h < 9 || h >= 17 && h < 23;
const MOST = { run: 5, pray: 9, table: 5, rider: 2 };
const unseen = (x: number, y: number, p: Eye, start: boolean) => { const dx = x - p.x, dy = y - p.y, d = hyp(dx, dy); return d < 160 && d > 14 && (start || d > 95 || dx * Math.cos(p.h) + dy * Math.sin(p.h) < 0 && d > 22); };
function beside(P: Pavement, x: number, y: number, far: number): { e: Edge; sd: number; s: number; off: number } | null { let best: ReturnType<typeof beside> = null, d = far; for (const e of P.w.edgesNear(x, y)) { if (!P.foot(e)) continue; const p = P.w.project(e, x, y), sd = Math.sign(p.lat) || 1, off = Math.abs(p.lat) - halfAt(e, p.s, p.lat); if (p.over > .1 || off < -.5 || off > d) continue; d = off; best = { e, sd, s: p.s, off }; } return best; }
/** The shops within 150 m, looked up again after 30 m or when a tile comes. */ let near: { x: number; y: number; n: number; w: unknown; l: Shop[] } | null = null;
function shops(P: Pavement, p: Eye): Shop[] { const T = P.w.tiles; if (near && near.w === P.w && near.n === T.size && hyp(near.x - p.x, near.y - p.y) < 30) return near.l; const l: Shop[] = []; for (const t of T.values()) if (Math.max(Math.abs(t.ox + 500 - p.x), Math.abs(t.oy + 500 - p.y)) < 650) for (const q of shopsIn(t)) if (hyp(q.x - p.x, q.y - p.y) < 150) l.push(q); near = { x: p.x, y: p.y, n: T.size, w: P.w, l }; return l; }
const somewhere = (p: Eye, r: () => number) => { const a = r() * Math.PI * 2, d = 25 + r() * 130; return [p.x + Math.cos(a) * d, p.y + Math.sin(a) * d] as const; };

/** One of these, or none. */
export function daily(P: Pavement, D: Daily, p: Eye, start: boolean): boolean {
  const r = D.rnd, u = r(), n = (role: string) => { let k = 0; for (const q of P.peds) if (q.role === role) k++; return k; }; if (P.w.tiles.size === 0) return false;
  if (u < .3) return sporty(D.hour) && n('run') < MOST.run && jogger(P, p, start, r); if (u < .55) return prays(D.hour) && n('pray') < MOST.pray && prayer(P, D, p, start, r); if (u < (mealRush(D.hour) ? .73 : .85)) return D.hour > 6.5 && D.hour < 24 && D.heat * (D.hour > 11 && D.hour < 16.5 ? 1 : 0) < .7 && cafe(P, D, p, start, r); return D.hour > 9 && n('rider') < MOST.rider && rider(P, p, start, r);
}
/** On the pavement along the sea, the creek or the canal. */
function jogger(P: Pavement, p: Eye, start: boolean, r: () => number): boolean {
  for (let k = 0; k < 10; k++) { const [x, y] = somewhere(p, r), at = beside(P, x, y, 14); if (!at) continue; const i = Math.round(at.s), c = P.span(at.e, at.sd, i); if (!c || c.b - c.a < 1.1 || !P.room(at.e, at.sd, i)) continue; const h = halfAt(at.e, i, at.sd), g = P.w.at(at.e, 1, i, at.sd * (h + c.a + .4)); if (!unseen(g.x, g.y, p, start)) continue; let wet = false; for (const f of [15, 40, 75, 120]) for (const sd of [1, -1]) { const o = P.w.at(at.e, 1, i, sd * (h + f)); if (waterAt(P.w.tiles, o.x, o.y)) wet = true; } if (!wet) continue; const v = 2.5 + r() * .7, q = P.put(at.e, at.sd, i, (c.a + c.b) / 2, r() < .5 ? 1 : -1, { role: 'run', way: 'run', v, next: 1e9, own: .9 }); q.now = v; return true; } return false;
}
/** Two or three on the way, without hurry. */
function prayer(P: Pavement, D: Daily, p: Eye, start: boolean, r: () => number): boolean {
  const l = D.mosques.filter(m => hyp(m.x - p.x, m.y - p.y) < 260); if (!l.length) return false; const m = l[Math.floor(r() * l.length)]; let at: ReturnType<typeof beside> = null; for (let k = 0; k < 8 && !at; k++) { const a = r() * Math.PI * 2, d = 25 + r() * 90; at = beside(P, m.x + Math.cos(a) * d, m.y + Math.sin(a) * d, 14); } if (!at) return false; const i = Math.round(at.s), c = P.span(at.e, at.sd, i); if (!c || !P.room(at.e, at.sd, i)) return false;
  const g = P.w.at(at.e, 1, i, at.sd * (halfAt(at.e, i, at.sd) + (c.a + c.b) / 2)); if (!unseen(g.x, g.y, p, start)) return false; const dir = (m.x - g.x) * Math.cos(g.h) + (m.y - g.y) * Math.sin(g.h) >= 0 ? 1 : -1, v = 1.02 + r() * .15, two = r() < .5 && c.b - c.a > 1.4, one = P.put(at.e, at.sd, i, (c.a + c.b) / 2, dir, { role: 'pray', figure: Math.floor(r() * 3), v, n: two ? 1 : 0, next: 1e9 }); one.now = v; if (two) P.put(at.e, at.sd, i, Math.max(c.a, Math.min(c.b, (c.a + c.b) / 2 - dir * at.sd * .62)), dir, { role: 'pray', figure: Math.floor(r() * 3), mate: one, slot: 1 }); return true;
}
/** A small table with two chairs at the wall of a place to eat, where the pavement leaves room for those who pass. */
function cafe(P: Pavement, D: Daily, p: Eye, start: boolean, r: () => number): boolean {
  D.tables = D.tables.filter(t => hyp(t.x - p.x, t.y - p.y) < 220); if (D.tables.length >= MOST.table) return false;
  for (let k = 0; k < 14; k++) {
    const L = shops(P, p); if (!L.length) return false; const { x, y, room } = L[Math.floor(r() * L.length)]; if (!D.eat.has(room) || !unseen(x, y, p, start)) continue;
    const at = beside(P, x, y, 9); if (!at) continue; const i = Math.round(at.s), c = P.span(at.e, at.sd, i), l = P.span(at.e, at.sd, i - 1), o = P.span(at.e, at.sd, i + 1); if (!c || !l || !o) continue; const b = Math.min(c.b, l.b, o.b), a = Math.max(c.a, l.a, o.a); if (b - a < 1.75 || at.off - b > 4.5 || D.tables.some(q => hyp(q.x - x, q.y - y) < 5)) continue;
    const off = b + .04, h0 = halfAt(at.e, i, at.sd), m = P.w.at(at.e, 1, i, at.sd * (h0 + off)); if (P.peds.some(q => hyp(q.x - m.x, q.y - m.y) < 1.7) || P.taken(m.x, m.y, m.z)) continue; const z = P.w.surface(m.x, m.y, m.z + .4).z, id = `t${Math.round(m.x * 10)}_${Math.round(m.y * 10)}`; D.tables.push({ x: m.x, y: m.y, z, h: m.h }); const two = r() < .75;
    for (const s of two ? [1, -1] : [1]) { const q = P.put(at.e, at.sd, i + s * .68, off, 1, { still: 1e9, clip: 'sit', seat: id, role: 'cafe' }); q.x = m.x + Math.cos(m.h) * .68 * s; q.y = m.y + Math.sin(m.h) * .68 * s; q.z = z; q.h = m.h + (s > 0 ? Math.PI : 0) - s * at.sd * .22; } return true;
  } return false;
}
/** With a parcel bag to a shop door, a look at the phone there, and on. */
function rider(P: Pavement, p: Eye, start: boolean, r: () => number): boolean {
  const L = shops(P, p); if (!L.length) return false;
  for (let k = 0; k < 6; k++) { const { x, y } = L[Math.floor(r() * L.length)]; if (!unseen(x, y, p, start)) continue; const at = beside(P, x, y, 9); if (!at) continue; const i = Math.round(at.s), c = P.span(at.e, at.sd, i); if (!c || c.b - c.a < 1.1 || !P.room(at.e, at.sd, i) || P.peds.some(q => hyp(q.x - x, q.y - y) < 2)) continue;
    const m = P.w.at(at.e, 1, i, at.sd * (halfAt(at.e, i, at.sd) + c.b)); P.put(at.e, at.sd, i, c.b, r() < .5 ? 1 : -1, { role: 'rider', bag: true, cap: true, v: 1.55, still: 6 + r() * 5, clip: 'phone', dye: { top: [.02, .24, .2], low: [.02, .02, .025] } }).h = m.h + at.sd * Math.PI / 2; return true; } return false;
}
