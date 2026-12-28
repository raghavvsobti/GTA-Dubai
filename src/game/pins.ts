import type { PlacePoint, PinTag } from './api';

/** Pins the player keeps: their own home, the office, a friend. The name is their own, so it is never translated. */
export const TAGS: PinTag[] = ['home', 'work', 'friend', 'star'];
export const NAME_MAX = 40, PINS_MAX = 200;
export const sameSpot = (a: PlacePoint, b: PlacePoint) => Math.hypot(a.x - b.x, a.y - b.y) < 3;
/** A pin with a name of its own. */
export const pinOf = (p: PlacePoint, name: string, tag: PinTag): PlacePoint => ({ name: name.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX), x: p.x, y: p.y, kind: 'mine', tag, ...(p.district ? { district: p.district } : {}) });
/** The list with this pin first. A pin at the same spot is replaced, so a new name renames it. */
export const savedWith = (list: PlacePoint[], p: PlacePoint) => [p, ...list.filter(q => !sameSpot(q, p))].slice(0, PINS_MAX);
/** Own pins whose name holds the words. */
export function findSaved(list: PlacePoint[], q: string): PlacePoint[] { const k = q.trim().toLowerCase(); return k.length < 2 ? [] : list.filter(p => p.kind === 'mine' && p.name.toLowerCase().includes(k)); }
/** The own pin under a finger on the map. k = pixels per metre. The sign stands above its point. */
export function pinAt(list: PlacePoint[], x: number, y: number, k: number): PlacePoint | null { let best: PlacePoint | null = null, d = 24; for (const p of list) { const q = Math.hypot((p.x - x) * k, (p.y - y) * k + 18); if (q < d) { d = q; best = p; } } return best; }
