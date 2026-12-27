/** The arm of the camera behind the car: it goes over a van or in front of a wall, never through it. No renderer in here. */

/** A vehicle: middle on the ground, heading, size. */
export interface Block { x: number; y: number; z: number; h: number; len: number; wid: number; high: number }
type Solid = (x: number, y: number, z: number, margin: number) => boolean;
/** Is a point inside one of the vehicles, with some air around them? */
export function inBlocks(l: readonly Block[], x: number, y: number, z: number, m: number): boolean {
  for (const b of l) { const dx = x - b.x, dy = y - b.y; if (Math.abs(dx) + Math.abs(dy) > b.len + b.wid + m * 2) continue; const c = Math.cos(b.h), s = Math.sin(b.h); if (Math.abs(dx * c + dy * s) < b.len / 2 + m && Math.abs(dy * c - dx * s) < b.wid / 2 + m && z < b.z + b.high + Math.min(m, .35) && z > b.z - .5) return true; } return false;
}
export interface P3 { x: number; y: number; z: number }
/** Share of the way from a to b that is free. The first metre belongs to your own car. */
export function free(a: P3, b: P3, margin: number, solid: Solid): number {
  const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), n = Math.max(1, Math.ceil(L / .2)); for (let i = Math.ceil(n / Math.max(L, 1)); i <= n; i++) { const k = i / n; if (solid(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k, margin)) return Math.max(0, (i - 1) / n); } return 1;
}
const TOP = 1.2, STEP = .12, SOFT = .8, HARD = .3;
/** Remembers how far the arm is raised and shortened, so the picture glides from one to the other. */
export class Arm {
  /** radians above the usual height, and share of the usual length */ lift = 0; cut = 1; private wantL = 0; private wantK = 1;
  reset() { this.lift = this.wantL = 0; this.cut = this.wantK = 1; }
  /** at: place of the camera for a lift. Returns the place to use. fresh = the car was moved, so nothing has to glide. least: the camera never comes nearer than this. Nearer is inside your own car, and a wall seen from behind is not drawn. */
  step(t: P3, at: (lift: number) => P3, solid: Solid, dt: number, fresh = false, least = 0): P3 {
    const cost = (l: number, f: number) => l * .55 + (1 - f) * 3 + Math.max(0, .4 - f) * 4; let bl = 0, bk = free(t, at(0), SOFT, solid), bc = cost(0, bk);
    if (bk < 1) for (let l = STEP; l <= TOP + .01; l += STEP) { const f = free(t, at(l), SOFT, solid), c = cost(l, f); if (c < bc - 1e-6) { bc = c; bl = l; bk = f; } }
    // The old choice stays until the new one is clearly better.
    const of = free(t, at(this.wantL), SOFT, solid); if (bl === 0 && bk === 1 || cost(this.wantL, of) > bc + .12) { this.wantL = bl; this.wantK = bk; } else this.wantK = of;
    const go = (v: number, w: number, quick: number, slow: number, up: boolean) => fresh ? w : v + (w - v) * (1 - Math.exp(-dt * (up ? quick : slow))); this.lift = go(this.lift, this.wantL, 6, 1.6, this.wantL > this.lift); this.cut = go(this.cut, this.wantK, 9, 1.6, this.wantK < this.cut);
    const p = at(this.lift); this.cut = Math.min(this.cut, free(t, p, HARD, solid)); const k = Math.max(this.cut, Math.min(1, least / Math.max(.1, Math.hypot(p.x - t.x, p.y - t.y, p.z - t.z)))); return { x: t.x + (p.x - t.x) * k, y: t.y + (p.y - t.y) * k, z: t.z + (p.z - t.z) * k };
  }
}
