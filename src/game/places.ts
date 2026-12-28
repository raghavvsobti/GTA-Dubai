import type { RoadGraph } from '../core/graph';
import { toLocal } from '../core/geo';
import type { PlacePoint } from './api';
import { SZR } from './fun/chips';

export type PlaceRow = [en: string, ar: string, x: number, y: number, kind: string, score: number, src: string, district: number, hi?: string];
export type DistrictRow = [en: string, ar: string, x: number, y: number, type: string];
/** One spelling for the many ways people write Arabic names. */
export const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u065f\u0640\u093c]/g, '').replace(/\u0901/g, '\u0902').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/['’`.,\-()]/g, ' ').replace(/\b(al|el|the|ال)\b/g, ' ').replace(/\s+/g, ' ').trim();

export class Places {
  private keys: string[][]; private roads: { k: string; en: string; ar: string; e: number }[] | null = null;
  constructor(private rows: PlaceRow[], readonly districts: DistrictRow[], private g: RoadGraph) { this.keys = rows.map(r => [norm(r[0]), norm(r[1] ?? ''), norm(r[8] ?? '')]); }
  private point(r: PlaceRow): PlacePoint { return { name: r[0], ar: r[1] || undefined, hi: r[8], x: r[2], y: r[3], kind: r[4], district: this.districts[r[7]]?.[0] ?? '' }; }
  /** Police stations, for the end of a chase. */ get stations(): { x: number; y: number }[] { return this.rows.filter(r => r[4] === 'police_station').map(r => ({ x: r[2], y: r[3] })); }
  /** All places of some kinds, for a rule that knows them by their distance. */ kinds(k: readonly string[]) { return this.rows.filter(r => k.includes(r[4])).map(r => ({ x: r[2], y: r[3], kind: r[4] })); }
  district(x: number, y: number): string { let b = '', d = Infinity; for (const q of this.districts) { const k = (q[2] - x) ** 2 + (q[3] - y) ** 2; if (k < d) { d = k; b = q[0]; } } return d < 64e6 ? b : ''; }
  districtAr(n: string) { return this.districts.find(d => d[0] === n)?.[1] || n; }
  search(q: string, limit = 10, near?: { x: number; y: number }): PlacePoint[] {
    const c = q.match(/^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/); if (c) { let la = +c[1], lo = +c[2]; if (la > 50) [la, lo] = [lo, la]; if (la > 24 && la < 26 && lo > 54 && lo < 57) { const [x, y] = toLocal(lo, la); return [this.describe(x, y)]; } }
    const k = norm(q); if (!k) return []; const w = k.split(' '), hits: [number, PlacePoint][] = [];
    const rate = (n: string) => { if (!n) return 0; if (n === k) return 100; if (n.startsWith(k)) return 70 - Math.min(20, n.length - k.length); if ((' ' + n).includes(' ' + k)) return 45; const t = ' ' + n; return w.every(z => t.includes(' ' + z)) ? 38 : w.length === 1 && k.length > 3 && n.includes(k) ? 18 : 0; }, far = (x: number, y: number) => near ? Math.min(8, Math.hypot(x - near.x, y - near.y) / 6000) : 0;
    this.keys.forEach((k, i) => { const s = Math.max(...k.map(rate)); if (s) hits.push([s + this.rows[i][5] * 2 - far(this.rows[i][2], this.rows[i][3]), this.point(this.rows[i])]); });
    for (const d of this.districts) { const s = Math.max(rate(norm(d[0])), rate(norm(d[1] ?? ''))); if (s) hits.push([s + 12 - far(d[2], d[3]), { name: d[0], ar: d[1] || undefined, x: d[2], y: d[3], kind: 'district', district: '' }]); }
    if (!this.roads) { const seen = new Map<number, number>(), g = this.g; for (let e = 0; e < g.m; e++) { const n = g.name[e]; if (n >= 0 && (!seen.has(n) || g.cls[e] < g.cls[seen.get(n)!])) seen.set(n, e); } this.roads = [...seen].map(([n, e]) => ({ k: norm(g.names[n][0]) + '|' + norm(g.names[n][1]) + '|' + norm(g.names[n][2]), en: g.names[n][0], ar: g.names[n][1], e })); }
    for (const r of this.roads) { const s = Math.max(...r.k.split('|').map(rate)); if (s < 38) continue; const p = this.g.poly(r.e * 2), i = p.length >> 2 << 1; hits.push([s - 8 - this.g.cls[r.e], { name: r.en || r.ar, ar: r.ar || undefined, x: p[i], y: p[i + 1], kind: 'road', district: this.district(p[i], p[i + 1]) }]); }
    hits.sort((a, b) => b[0] - a[0]); const out: PlacePoint[] = []; for (const [, p] of hits) { /* the long road is one choice, between the towers */ if (p.kind === 'road' && p.name.startsWith(SZR.name)) { if (!out.some(o => o.name === SZR.name && o.kind === 'road')) out.push({ ...SZR }); if (out.length >= limit) break; continue; } if (out.some(o => norm(o.name) === norm(p.name) && Math.hypot(o.x - p.x, o.y - p.y) < (p.kind === 'road' ? 4000 : (o.kind === 'district') !== (p.kind === 'district') ? 2500 : 900))) continue; out.push(p); if (out.length >= limit) break; } return out;
  }
  describe(x: number, y: number): PlacePoint { const s = this.g.snap(x, y), d = this.district(x, y); return { name: (s && this.g.roadName(s.edge)) || d || 'Map point', ar: (s && this.g.roadName(s.edge, 'ar')) || undefined, x, y, kind: 'point', district: d }; }
}
