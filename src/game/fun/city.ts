/** What pulls the player on to the next place: districts to explore, a next goal, and now and then a small surprise. Plain logic, no game objects. */

export const districtKey = (name: string) => `district:${name}`;
export const exploredIn = (discovered: string[]) => new Set(discovered.filter(k => k.startsWith('district:')).map(k => k.slice(9)));
/** The districts that count: those with one of the 99 places. The first place of each gives its picture. */
export function districtsOf(sights: readonly { n: number; district: string }[]): Map<string, { picture: number; places: number[] }> {
  const out = new Map<string, { picture: number; places: number[] }>();
  for (const s of sights) { if (!s.district) continue; const d = out.get(s.district); if (d) d.places.push(s.n); else out.set(s.district, { picture: s.n, places: [s.n] }); }
  return out;
}

/** Metres from one of the 99 places at which the player is in its district. The map's own district is the one with the nearest middle, which near an edge is another one. */
export const AT_PLACE = 600;
export function districtAt(sights: readonly { district: string; ax: number; ay: number }[], x: number, y: number): string {
  let best = '', d = AT_PLACE; for (const s of sights) { const k = Math.hypot(s.ax - x, s.ay - y); if (s.district && k < d) { d = k; best = s.district; } } return best;
}

/** Experience of the profile for what Explore gives. The same as the story counts. */
export const XP = { job: 40, stamp: 25, district: 20 };

export type Gift = { kind: 'gift'; aed: number; who: number } | { kind: 'double' };
/** Seconds of play between two surprises, about three minutes. */
export const EVERY = [150, 210] as const;
/** Money comes and jobs pay double in turn. A crash puts it off: nothing good comes out of one. */
export class Surprise {
  private t: number; private n = 0;
  constructor(private random: () => number = Math.random) { this.t = this.gap(); }
  private gap() { return EVERY[0] + this.random() * (EVERY[1] - EVERY[0]); }
  crash() { this.t = Math.max(this.t, 45); }
  step(dt: number): Gift | null {
    if ((this.t -= dt) > 0) return null; this.t = this.gap();
    return this.n++ % 2 ? { kind: 'double' } : { kind: 'gift', aed: 20 + Math.round(this.random() * 6) * 5, who: Math.floor(this.random() * 3) };
  }
}

/** The order of the goal that stands first: it changes with each thing done. */
export function nextFirst<T>(done: number, options: (T | undefined)[]): T[] {
  const l = options.filter((q): q is T => q !== undefined), k = l.length ? done % l.length : 0; return [...l.slice(k), ...l.slice(0, k)];
}
