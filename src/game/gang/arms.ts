/** What you can hold: numbers of the game and nothing else, with names of its own. Rules without a picture. */
import type { Lang } from '../api';

export type ArmId = 'fists' | 'bat' | 'karak' | 'samoom' | 'haboob' | 'halwa' | 'shamal';
export interface Arm {
  /** number key; the last two share one */ key: number; /** a load, 0 = none needed */ clip: number; /** most that you carry beside the load */ most: number; /** what a hit takes, see Case.hp */ n: number; /** seconds between shots, and for a new load */ every: number; reload: number;
  /** half angle of the cone, aimed, radians */ spread: number; /** what a shot adds to it, and the kick of the view */ bloom: number; kick: number; /** rays of one shot */ rays: number; reach: number; /** goes on while you hold it */ auto: boolean; /** can be used out of a car */ car: boolean; /** metres in which others run */ loud: number;
  /** AED at the dealer, for it and for more of what it needs */ price: number; more: number; /** how many come with that */ pack: number; name: Record<Lang, string>;
}
export const ARMS: Readonly<Record<ArmId, Arm>> = {
  fists: { key: 1, clip: 0, most: 0, n: 1, every: 0, reload: 0, spread: 0, bloom: 0, kick: 0, rays: 0, reach: 0, auto: false, car: false, loud: 0, price: 0, more: 0, pack: 0, name: { en: 'Fists', ar: 'قبضتان', hi: 'मुक्के' } },
  bat: { key: 2, clip: 0, most: 0, n: 2.4, every: 0, reload: 0, spread: 0, bloom: 0, kick: 0, rays: 0, reach: 1.6, auto: false, car: false, loud: 0, price: 150, more: 0, pack: 0, name: { en: 'Gully bat', ar: 'مضرب الحارة', hi: 'गली का बल्ला' } },
  karak: { key: 3, clip: 12, most: 96, n: 2.4, every: .2, reload: 1.15, spread: .006, bloom: .012, kick: .018, rays: 1, reach: 75, auto: false, car: true, loud: 34, price: 600, more: 60, pack: 36, name: { en: 'Karak pistol', ar: 'مسدس كرك', hi: 'कड़क पिस्तौल' } },
  samoom: { key: 4, clip: 28, most: 168, n: 1.5, every: .085, reload: 1.5, spread: .014, bloom: .009, kick: .011, rays: 1, reach: 65, auto: true, car: true, loud: 38, price: 2400, more: 140, pack: 84, name: { en: 'Samoom automatic', ar: 'رشاش السموم', hi: 'समूम ऑटोमैटिक' } },
  haboob: { key: 5, clip: 6, most: 36, n: 1.1, every: .8, reload: 1.9, spread: .05, bloom: .02, kick: .05, rays: 8, reach: 28, auto: false, car: false, loud: 42, price: 1800, more: 120, pack: 12, name: { en: 'Haboob shotgun', ar: 'بندقية هبوب', hi: 'हबूब शॉटगन' } },
  halwa: { key: 6, clip: 1, most: 7, n: 0, every: .6, reload: .5, spread: 0, bloom: 0, kick: 0, rays: 0, reach: 5, auto: false, car: false, loud: 0, price: 350, more: 350, pack: 1, name: { en: 'Halwa, it sticks', ar: 'حلوى لاصقة', hi: 'चिपकू हलवा' } },
  shamal: { key: 6, clip: 1, most: 7, n: 0, every: .9, reload: .5, spread: 0, bloom: 0, kick: 0, rays: 0, reach: 22, auto: false, car: false, loud: 0, price: 120, more: 120, pack: 1, name: { en: 'Shamal, it burns', ar: 'شمال الحارقة', hi: 'शमाल, आग' } },
};
export const ORDER = Object.keys(ARMS) as ArmId[]; export const isGun = (a: ArmId) => ARMS[a].rays > 0; export const isThrown = (a: ArmId) => a === 'halwa' || a === 'shamal';
/** for the save: what is loaded and what is beside it */ export type Stock = Partial<Record<ArmId, [number, number]>>;
export const readStock = (raw: unknown): Stock => { const o: Stock = {}; if (raw && typeof raw === 'object') for (const k of ORDER) { const v = (raw as Record<string, unknown>)[k]; if (k === 'fists' || !Object.hasOwn(raw, k) || !Array.isArray(v)) continue; const n = (x: unknown, m: number) => typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(m, Math.floor(x))) : 0; o[k] = [n(v[0], ARMS[k].clip), n(v[1], ARMS[k].most)]; } return o; };

export class Arsenal {
  now: ArmId = 'fists'; /** seconds until the next shot, and until the new load is in, -1 = none */ wait = 0; loading = -1; /** 0 to 1, wider after each shot */ bloom = 0; /** counts the shots, for the picture */ n = 0; private held = false;
  constructor(public stock: Stock = {}) {}
  has(a: ArmId) { return a === 'fists' || !!this.stock[a] && (!isThrown(a) || this.left(a) > 0); }
  /** all that is there */ left(a: ArmId) { const s = this.stock[a]; return s ? s[0] + s[1] : 0; }
  get loaded() { return this.stock[this.now]?.[0] ?? 0; } get beside() { return this.stock[this.now]?.[1] ?? 0; }
  take(a: ArmId): boolean { if (!this.has(a)) return false; if (a !== this.now) { this.now = a; this.wait = .25; this.loading = -1; this.bloom = 0; if (ARMS[a].clip && !this.loaded) this.reload(); } return true; }
  /** The number key. The last one goes back and forth. */
  key(k: number): boolean { const l = ORDER.filter(a => ARMS[a].key === k && this.has(a)); return l.length ? this.take(l[(l.indexOf(this.now) + 1) % l.length]) : false; }
  next(d = 1) { const l = ORDER.filter(a => this.has(a)); this.take(l[(l.indexOf(this.now) + d + l.length) % l.length] ?? 'fists'); }
  /** Something you have bought or found. False: no room for more. */
  add(a: ArmId, pack = ARMS[a].pack): boolean { const w = ARMS[a], s = this.stock[a]; if (s && (!w.clip || s[1] >= w.most)) return false; const q = this.stock[a] ??= [0, 0]; q[1] = Math.min(w.most, q[1] + pack); if (!q[0] && w.clip) { const k = Math.min(w.clip, q[1]); q[0] = k; q[1] -= k; } return true; }
  reload(): boolean { const w = ARMS[this.now], s = this.stock[this.now]; if (this.loading >= 0 || !s || s[0] >= w.clip || !s[1]) return false; this.loading = w.reload; return true; }
  /** One step. on = the trigger is held. Returns 'shot', 'empty' (once for each press) or null. */
  step(dt: number, on: boolean): 'shot' | 'empty' | null {
    const w = ARMS[this.now], fresh = on && !this.held; this.wait -= dt; /* a press that came a moment too early counts when the hand is ready */ this.held = on && (this.held || this.wait <= 0); this.bloom = Math.max(0, this.bloom - dt * 2.2);
    if (this.loading >= 0) { if ((this.loading -= dt) > 0) return null; this.loading = -1; const s = this.stock[this.now]; if (s) { const k = Math.min(w.clip - s[0], s[1]); s[0] += k; s[1] -= k; } }
    if (!w.clip || !on || !fresh && !w.auto || this.wait > 0) return null; const s = this.stock[this.now]; if (!s || !s[0]) { if (this.reload()) return null; if (isThrown(this.now)) this.now = 'fists'; return fresh ? 'empty' : null; }
    s[0]--; this.n++; this.wait = w.every; this.bloom = Math.min(1, this.bloom + (w.rays > 1 ? .5 : .16)); if (!s[0]) this.reload(); return 'shot';
  }
  /** half angle of the cone now. calm = aimed over the shoulder */ cone(calm: boolean) { const w = ARMS[this.now]; return (w.spread + w.bloom * this.bloom * 2.5) * (calm ? 1 : 2.4); }
}

// The dealer --------------------------------------------------------------------------------------------------------------
export interface Ware { arm: ArmId; price: number; /** more of something you have */ more: boolean }
/** What the man in the van shows: first more of what you hold, then what you do not have, the cheapest first. */
export function wares(a: Arsenal, most = 5): Ware[] {
  const l: Ware[] = []; const s = a.stock[a.now]; if (s && ARMS[a.now].clip && !isThrown(a.now) && s[1] < ARMS[a.now].most) l.push({ arm: a.now, price: ARMS[a.now].more, more: true });
  for (const k of ORDER.filter(k => k !== 'fists').sort((p, q) => ARMS[p].price - ARMS[q].price)) if (isThrown(k) ? (a.stock[k]?.[1] ?? 0) < ARMS[k].most : !a.stock[k]) l.push({ arm: k, price: ARMS[k].price, more: false }); return l.slice(0, most);
}
