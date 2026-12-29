/** The wallet of this mode. It never goes below zero and has nothing to do with the money of the other modes. */
import { cheats } from '../cheats/store';
/** Share a hospital keeps. */ export const HOSPITAL = .1;
export interface Purse { cash: number; /** all that ever came in: this gives the rank */ earned: number }
export const gain = (p: Purse, n: number) => { n = Math.max(0, Math.round(n)); p.cash += n; if (!cheats.used) p.earned += n; /* a round with a cheat brings no rank */ return n; };
/** Takes what is there, at most n. Returns what was taken. */
export const lose = (p: Purse, n: number) => { n = Math.min(p.cash, Math.max(0, Math.round(n))); p.cash -= n; return n; };
export const pay = (p: Purse, n: number) => { if (p.cash < n) return false; p.cash -= n; return true; };
export const hospital = (p: Purse) => lose(p, p.cash * HOSPITAL);
