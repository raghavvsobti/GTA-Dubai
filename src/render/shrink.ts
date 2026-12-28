/** A smaller ring for the next step of a tower that never leaves the ring below it. Scaling to the centre does that only for outlines without notches. */
type Ring = ArrayLike<number>;
const twice = (r: Ring) => { let A = 0; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) A += r[k] * r[i + 1] - r[i] * r[k + 1]; return A; };
const round = (r: Ring) => { let l = 0; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) l += Math.hypot(r[i] - r[k], r[i + 1] - r[k + 1]); return l; };
/** Metres from a point to the outline, positive inside. */
function depth(r: Ring, x: number, y: number) {
  let d = 1e9, c = false; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) { const dx = r[i] - r[k], dy = r[i + 1] - r[k + 1], u = Math.max(0, Math.min(1, ((x - r[k]) * dx + (y - r[k + 1]) * dy) / (dx * dx + dy * dy || 1))); d = Math.min(d, Math.hypot(r[k] + dx * u - x, r[k + 1] + dy * u - y)); if (r[i + 1] > y !== r[k + 1] > y && x < (r[k] - r[i]) * (y - r[i + 1]) / (r[k + 1] - r[i + 1]) + r[i]) c = !c; } return c ? d : -d;
}
/** Every corner of a lies in b, and no corner of b pokes into a. Then no wall of one crosses a wall of the other. */
export function within(a: Ring, b: Ring, slack = .01): boolean {
  for (let i = 0; i < a.length; i += 2) if (depth(b, a[i], a[i + 1]) < -slack) return false; for (let i = 0; i < b.length; i += 2) if (depth(a, b[i], b[i + 1]) > slack) return false; return true;
}
/** Every wall moved inwards by d. A wall that the move uses up is dropped and its neighbours meet. Null when nothing sound is left. */
export function inset(r: Ring, d: number): Float32Array | null {
  const sg = Math.sign(twice(r)); let l: [number, number, number, number][] = []; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) { const dx = r[i] - r[k], dy = r[i + 1] - r[k + 1], n = Math.hypot(dx, dy); if (n > .02) l.push([r[k] - dy / n * d * sg, r[k + 1] + dx / n * d * sg, dx / n, dy / n]); }
  for (let turn = l.length; turn > 0 && l.length > 2; turn--) {
    /* where two walls meet that run on in nearly the same line, the point between them stays */ const n = l.length, p = l.map((b, i) => { const a = l[(i + n - 1) % n], c = a[2] * b[3] - a[3] * b[2]; if (Math.abs(c) < .02) return a[2] * b[2] + a[3] * b[3] > 0 ? [b[0], b[1]] : null; const t = ((b[0] - a[0]) * b[3] - (b[1] - a[1]) * b[2]) / c; return [a[0] + a[2] * t, a[1] + a[3] * t]; });
    /* the wall that turned round the most goes first */ let worst = -1, low = .05; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], v = a && b ? (b[0] - a[0]) * l[i][2] + (b[1] - a[1]) * l[i][3] : -1; if (v < low) { low = v; worst = i; } }
    if (worst < 0) { const o = Float32Array.from((p as number[][]).flat()); return Math.sign(twice(o)) === sg && within(o, r) ? o : null; } l = l.filter((_, i) => i !== worst);
  }
  return null;
}
/** The ring with about k times its width, inside what is below. When the outline is too torn for a small step a larger or smaller one is tried, and at last the ring below goes on. */
export function narrower(r: Ring, k: number, below: Ring): Float32Array {
  const d = (1 - k) * Math.abs(twice(r)) / round(r); for (const f of [1, .85, 1.15, .7, .5, .3, .15]) { const o = inset(r, d * f); if (o && within(o, below)) return o; } return Float32Array.from(below);
}
