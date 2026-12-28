/** Places of peace: nobody can be hit in or at the door of a mosque, another house of prayer, a school or a hospital. */
export interface Spot { x: number; y: number; kind: string }
/** The map knows the middle of a place, not its doors, so the circle holds the house and the kerb in front of it, m. */
export const PEACE: Readonly<Record<string, number>> = { mosque: 60, temple: 60, church: 60, school: 90, hospital: 90, college_university: 90, university: 90 };
export class Safe {
  private list: { x: number; y: number; r: number }[];
  constructor(places: readonly Spot[]) { this.list = places.filter(p => p.kind in PEACE).map(p => ({ x: p.x, y: p.y, r: PEACE[p.kind] })); }
  at(x: number, y: number): boolean { for (const p of this.list) { const a = p.x - x, b = p.y - y; if (a * a + b * b < p.r * p.r) return true; } return false; }
}
