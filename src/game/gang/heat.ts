/** What the police makes of it. The numbers are the level it starts with; more of the same kind asks for more. */
export type Deed = 'blow' | 'down' | 'car' | 'officer' | 'shot' | 'blast';
export const LEAST: Readonly<Record<Deed, number>> = { blow: 1, down: 2, car: 1, officer: 3, shot: 3, blast: 3 }, MORE: Readonly<Record<Deed, number>> = { blow: 0, down: 2, car: 2, officer: 3, shot: 24, blast: 3 };
/** Level after the n-th deed of a kind in one chase, n from 1. MORE = so many of them for one more level. */
export const levelFor = (d: Deed, n: number) => Math.min(5, LEAST[d] + (MORE[d] ? Math.floor((n - 1) / MORE[d]) : 0));
export class Sheet { private n: Record<Deed, number> = { blow: 0, down: 0, car: 0, officer: 0, shot: 0, blast: 0 }; add(d: Deed) { return levelFor(d, ++this.n[d]); } clear() { this.n = { blow: 0, down: 0, car: 0, officer: 0, shot: 0, blast: 0 }; } }
