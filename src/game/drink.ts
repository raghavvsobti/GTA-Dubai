/** A karak or cold water at the counter of a real shop: the quick way to feel better. No renderer. */
import type { Lang } from './api';
import { DRINK, FULL, type Health } from './health';
export interface Counter { x: number; y: number; what: 'karak' | 'water' }
/** Metres to the shop front, dirhams, and seconds until the next cup. */ export const COUNTER = { near: 13, price: 2, wait: 8 };
export class Thirst {
  here: Counter | null = null; private t = 0; private wait = 0; private l: Counter[] = []; private x = 1e9; private y = 1e9;
  /** all = counters around a place, asked again only after some way. want = is there a reason to drink? */
  step(dt: number, at: { x: number; y: number } | null, want: boolean, all: (x: number, y: number, r: number) => Counter[]) {
    this.wait = Math.max(0, this.wait - dt); if (!at || !want || this.wait > 0) { this.here = null; return; } if ((this.t -= dt) > 0) return; this.t = .4;
    if (Math.hypot(at.x - this.x, at.y - this.y) > 40) { this.x = at.x; this.y = at.y; this.l = all(at.x, at.y, 40 + COUNTER.near); }
    let d = COUNTER.near; this.here = null; for (const c of this.l) { const q = Math.hypot(c.x - at.x, c.y - at.y); if (q < d) { d = q; this.here = c; } }
  }
  /** What it cost, or null when there is nothing here. Nobody is sent away thirsty: without money it is free. */
  drink(h: Health, money: number): { what: Counter['what']; paid: number } | null { const c = this.here; if (!c || h.v <= 0) return null; h.lift(DRINK); this.here = null; this.wait = COUNTER.wait; return { what: c.what, paid: Math.min(COUNTER.price, Math.max(0, money)) }; }
  clear() { this.here = null; this.wait = this.t = 0; this.x = this.y = 1e9; }
}
type T3 = readonly [string, string, string];
const TEXT = {
  health: ['Health', 'الصحة', 'सेहत'], breath: ['Breath', 'النفس', 'साँस'], low: ['Health is low', 'الصحة منخفضة', 'सेहत कम है'], fine: ['Health is full again', 'عادت الصحة كاملة', 'सेहत फिर पूरी है'],
  karak: ['Drink a karak', 'اشرب كرك', 'कड़क चाय पिएँ'], water: ['Drink cold water', 'اشرب ماءً باردًا', 'ठंडा पानी पिएँ'], had_karak: ['Karak, extra sugar. Much better.', 'كرك بسكر زيادة. أفضل بكثير.', 'कड़क चाय, चीनी ज़्यादा। अब बेहतर है।'], had_water: ['Cold water. The city has colours again.', 'ماء بارد. عادت الألوان إلى المدينة.', 'ठंडा पानी। शहर में रंग लौट आए।'], aed: ['AED {n}', '{n} درهم', '{n} दिरहम'], free: ['Free', 'مجانًا', 'मुफ़्त'],
} satisfies Record<string, T3>;
export const lifeText = (k: keyof typeof TEXT, l: Lang, v: { n?: string | number } = {}) => TEXT[k][l === 'ar' ? 1 : l === 'hi' ? 2 : 0].replace('{n}', String(v.n ?? ''));
export { FULL };
