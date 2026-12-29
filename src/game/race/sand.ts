/** Courses on the sand: a round line through a few points, and the gates on it. */
const cat = (a: number, b: number, c: number, d: number, t: number) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
/** Points every step metres on a soft curve through the given ones. */
export function splineOf(via: readonly [number, number][], loop: boolean, want: number): { x: number[]; y: number[]; step: number } {
  const n = via.length, q = (i: number) => via[loop ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i))], fx: number[] = [], fy: number[] = []; for (let i = 0; i < (loop ? n : n - 1); i++) for (let k = 0; k < 60; k++) { const t = k / 60; fx.push(cat(q(i - 1)[0], q(i)[0], q(i + 1)[0], q(i + 2)[0], t)); fy.push(cat(q(i - 1)[1], q(i)[1], q(i + 1)[1], q(i + 2)[1], t)); }
  const l = loop ? q(0) : q(n - 1); fx.push(l[0]); fy.push(l[1]); const s = [0]; for (let i = 1; i < fx.length; i++) s.push(s[i - 1] + Math.hypot(fx[i] - fx[i - 1], fy[i] - fy[i - 1])); const len = s[s.length - 1], m = Math.round(len / want), step = len / m, x: number[] = [], y: number[] = [];
  for (let i = 0, k = 0; i < (loop ? m : m + 1); i++) { const t = i * step; while (k < s.length - 2 && s[k + 1] < t) k++; const u = Math.min(1, (t - s[k]) / Math.max(1e-9, s[k + 1] - s[k])); x.push(fx[k] + (fx[k + 1] - fx[k]) * u); y.push(fy[k] + (fy[k + 1] - fy[k]) * u); } return { x, y, step };
}
/** Metres between two gates on the sand. */
export const GATE = 140;
