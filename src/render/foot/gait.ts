/** Which recording a person walks with at which speed. No renderer: the same speed always gives the same step. */
export const GAITS = ['slow', 'walk', 'fast', 'jog', 'run'] as const;
export interface Gait { /** metres of a double step */ way: number; /** m/s at which it was recorded */ v: number; /** part of the double step in which one foot carries */ off: number }
export interface Blend { /** parts of the gaits, together 1 */ w: number[]; /** 0 = stands, 1 = walks */ go: number; /** metres of a double step now */ way: number; off: number }
const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
export const soft = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
/** Two neighbours are mixed, so the step grows with the speed and never jumps. Between the fast walk and the jog both feet leave the ground: that change is the shortest. */
export function blend(g: readonly Gait[], v: number, out: Blend = { w: [], go: 0, way: 0, off: 0 }): Blend {
  const w = out.w; for (let i = 0; i < g.length; i++) w[i] = 0; let i = 0; while (i < g.length - 1 && v > g[i + 1].v) i++;
  if (i === g.length - 1 || v <= g[0].v) w[i] = 1; else { const a = g[i].v, b = g[i + 1].v, m = i === 2 ? .12 * (b - a) : 0, u = clamp((v - a - m) / (b - a - 2 * m), 0, 1); w[i + 1] = i === 2 ? soft(u) : u; w[i] = 1 - w[i + 1]; }
  out.go = soft(v / (g[0].v * .75)); out.way = out.off = 0; for (let k = 0; k < g.length; k++) { out.way += w[k] * g[k].way; out.off += w[k] * g[k].off; }
  // Below the slowest walk the steps get shorter, not slower and slower. Above the fastest run they get quicker and a little longer.
  if (v < g[0].v) out.way *= .4 + .6 * v / g[0].v; else if (v > g[g.length - 1].v) out.way *= (v / g[g.length - 1].v) ** .7; return out;
}
