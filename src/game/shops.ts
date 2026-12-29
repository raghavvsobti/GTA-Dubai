import type { Counter } from './drink';
import type { PlacePoint } from './api';
import { norm } from './places';

/** The real shops of the map (public/world/shops.json.gz, pipeline/17_shops.py): the search finds their branches, and errands find a real cafe or restaurant near the player. */
export type ShopRow = [en: string, ar: string, x: number, y: number, group: number, /** 0: the board hangs near the point of the map, 1: its place on the wall is a guess, 2: no front */ front: number];
export interface ShopList { groups: string[]; rows: ShopRow[] }
/** Words that ask for a kind of shop and not for a name. English, Arabic, Hindi. */
const WORDS: Record<string, string> = {
  grocery: 'grocery groceries supermarket supermarkets بقالة بقاله سوبرماركت सुपरमार्केट किराना', food: 'food restaurant restaurants مطعم مطاعم रेस्तरां खाना', coffee: 'coffee cafe cafes قهوة مقهى कॉफी कॉफ़ी कैफे', pharmacy: 'pharmacy pharmacies صيدلية फार्मेसी दवा', bank: 'bank banks بنك مصرف बैंक', exchange: 'exchange صرافة एक्सचेंज',
  laundry: 'laundry laundries مصبغة مغسلة लॉन्ड्री', salon: 'salon saloon barber حلاق صالون सैलून नाई', clinic: 'clinic clinics عيادة क्लिनिक', gym: 'gym gyms جيم जिम', fuel: 'petrol fuel gas بترول وقود पेट्रोल', hotel: 'hotel hotels فندق فنادق होटल', mall: 'mall malls مول मॉल', school: 'school schools مدرسة स्कूल',
};
/** Metres from the player to a shop that the search found, at the moment of the search. Not part of the place, so a saved shop does not keep an old distance. */
const GAPS = new WeakMap<PlacePoint, number>(); export const gapOf = (p: PlacePoint) => GAPS.get(p);
/** Kinds of places that are shops too. */ const PLAIN = /^(commercial|retail)$/;
type Near = { x: number; y: number } | undefined; const gap = (a: { x: number; y: number }, b: Near) => b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;

export class Shops {
  private keys: [string, string][]; private words = new Map<string, number>();
  constructor(readonly list: ShopList, private district: (x: number, y: number) => string = () => '') { this.keys = list.rows.map(r => [norm(r[0]), norm(r[1])]); for (const [g, w] of Object.entries(WORDS)) for (const q of w.split(' ')) this.words.set(norm(q), list.groups.indexOf(g)); }
  private point(r: ShopRow): PlacePoint { return { name: r[0] || r[1], ar: r[1] || undefined, x: r[2], y: r[3], kind: 'shop', district: this.district(r[2], r[3]) }; }
  /** Shops of one of these kinds, the nearest first. Shops without a front of their own, in malls for example, come only when asked for. */
  nearest(x: number, y: number, groups: readonly string[], limit = 1, far = 1e9, inside = false): PlacePoint[] {
    const g = new Set(groups.map(k => this.list.groups.indexOf(k))), l: [number, ShopRow][] = []; for (const r of this.list.rows) if (g.has(r[4]) && (inside || r[5] < 2)) { const d = Math.hypot(r[2] - x, r[3] - y); if (d < far) l.push([d, r]); } return l.sort((a, b) => a[0] - b[0]).slice(0, limit).map(q => this.point(q[1]));
  }
  /** Where somebody sells a karak or cold water around a place. */
  counters(x: number, y: number, r: number): Counter[] { const G = this.list.groups, w = G.indexOf('grocery'), a = G.indexOf('coffee'), b = G.indexOf('food'), l: Counter[] = []; for (const s of this.list.rows) if (s[5] < 2 && (s[4] === w || s[4] === a || s[4] === b) && Math.abs(s[2] - x) < r && Math.abs(s[3] - y) < r) l.push({ x: s[2], y: s[3], what: s[4] === w ? 'water' : 'karak' }); return l; }
  /** Branches whose name fits, the nearest first: names that begin with the words come before those that only hold them. */
  find(q: string, near: Near, limit = 10): { p: PlacePoint; strong: boolean }[] {
    const k = norm(q); if (k.length < 2) return []; const g = this.words.get(k); if (g !== undefined && g >= 0) return this.nearest(near?.x ?? 0, near?.y ?? 0, [this.list.groups[g]], limit, 1e9, true).map(p => ({ p, strong: true }));
    const tight = k.replace(/ /g, ''), hit: [number, number, ShopRow][] = []; this.keys.forEach((n, i) => { let s = 0; for (const t of n) if (t) { if (t === k || t.startsWith(k + ' ')) s = 3; else if (t.startsWith(k)) s = Math.max(s, 2); else if ((' ' + t).includes(' ' + k)) s = Math.max(s, 1); else if (tight.length > 4 && t.replace(/ /g, '').startsWith(tight)) s = Math.max(s, 2); } if (s) { const r = this.list.rows[i]; hit.push([s, near ? Math.hypot(r[2] - near.x, r[3] - near.y) : 0, r]); } });
    return hit.sort((a, b) => (b[0] > 1 ? 1 : 0) - (a[0] > 1 ? 1 : 0) || a[1] - b[1]).slice(0, limit).map(h => ({ p: this.point(h[2]), strong: h[0] > 1 }));
  }
  /** Joins the answers of the map with the shops. A place or district of exactly that name stays first. */
  mix(q: string, places: PlacePoint[], near: Near, limit = 10): PlacePoint[] {
    const k = norm(q), shops = this.find(q, near, limit * 2); if (!shops.length) return places; const same = (a: PlacePoint, b: PlacePoint) => { const m = norm(a.name), n = norm(b.name); return gap(a, b) < (a.kind === 'shop' && b.kind === 'shop' ? 30 : 250) && (m === n || m.startsWith(n) || n.startsWith(m)); }, out: PlacePoint[] = [], add = (p: PlacePoint) => { if (out.length < limit && !out.some(o => same(o, p))) out.push(p); };
    /* another branch of the same name comes at its distance, not before the near ones */ const branch: PlacePoint[] = []; let first = places.filter(p => p.kind !== 'road' && (norm(p.name) === k || norm(p.ar ?? '') === k || p.kind === 'district' && norm(p.name).startsWith(k))); first = first.filter(p => !(PLAIN.test(p.kind) && shops.some(s => s.strong && norm(s.p.name) === norm(p.name)) && branch.push(p))); first.forEach(add); shops.filter(s => s.strong).slice(0, Math.max(3, limit - 2)).forEach(s => add(s.p)); places.filter(p => !branch.includes(p)).forEach(add); shops.forEach(s => add(s.p)); branch.forEach(add); if (near) for (const p of out) if (p.kind === 'shop') GAPS.set(p, gap(p, near)); return out;
  }
}
