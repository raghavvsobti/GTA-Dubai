import type { RaceSave } from './setup';

/** Two devices: the better time, the better medal, the later day. w is the newer save. */
export function mergeRace(w?: RaceSave, l?: RaceSave): RaceSave | undefined {
  if (!w || !l) return w ?? l; const best = { ...l.best }, medals = { ...l.medals }; for (const [k, q] of Object.entries(w.best)) if (!best[k] || q.t <= best[k].t) best[k] = q; for (const [k, q] of Object.entries(w.medals)) medals[k] = Math.max(medals[k] ?? 0, q);
  const a = w.daily, b = l.daily, daily = !a || !b ? a ?? b : a.day !== b.day ? a.day > b.day ? a : b : a.place <= b.place ? a : b; return { v: 1, best, medals, ...(w.last ?? l.last ? { last: w.last ?? l.last } : {}), ...(daily ? { daily } : {}) };
}
