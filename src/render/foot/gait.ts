/** Which recording a person walks with at which speed. No renderer: the same speed always gives the same step. */
export const GAITS = ['slow', 'walk', 'fast', 'jog', 'run'] as const;
export interface Gait { /** metres of a double step */ way: number; /** m/s at which it was recorded */ v: number; /** part of the double step in which one foot carries */ off: number; /** metres the foot on the ground really goes back in a whole double step of the recording: a little less than the way */ pull?: number }
export interface Blend { /** parts of the gaits, together 1 */ w: number[]; /** 0 = stands, 1 = walks */ go: number; /** metres of a double step now */ way: number; off: number; /** how much further than recorded the feet reach out, so that a foot on the ground keeps up with the way */ reach: number; /** part of the double step after which the foot that came down lies still */ still: number }
/** Measured in the clips, see gait.test.ts. */
export const PULL: Record<'a' | 'b', readonly number[]> = { a: [1.10, 1.53, 1.73, 2.24, 3.20], b: [1.20, 1.50, 1.72, 2.30, 3.42] };
const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
export const soft = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
/** Two neighbours are mixed, so the step grows with the speed and never jumps. Between the fast walk and the jog both feet leave the ground: that change is the shortest. */
export function blend(g: readonly Gait[], v: number, out: Blend = { w: [], go: 0, way: 0, off: 0, reach: 1, still: 0 }): Blend {
  const w = out.w; for (let i = 0; i < g.length; i++) w[i] = 0; let i = 0; while (i < g.length - 1 && v > g[i + 1].v) i++;
  if (i === g.length - 1 || v <= g[0].v) w[i] = 1; else { const a = g[i].v, b = g[i + 1].v, m = i === 2 ? .12 * (b - a) : 0, u = clamp((v - a - m) / (b - a - 2 * m), 0, 1); w[i + 1] = i === 2 ? soft(u) : u; w[i] = 1 - w[i + 1]; }
  out.go = soft(v / (g[0].v * .75)); out.way = out.off = 0; for (let k = 0; k < g.length; k++) { out.way += w[k] * g[k].way; out.off += w[k] * g[k].off; }
  // Below the slowest walk the steps get shorter, not slower and slower. Above the fastest run they get quicker and a little longer.
  if (v < g[0].v) out.way *= .4 + .6 * v / g[0].v; else if (v > g[g.length - 1].v) out.way *= (v / g[g.length - 1].v) ** .7;
  let pull = 0; for (let k = 0; k < g.length; k++) pull += w[k] * (g[k].pull ?? g[k].way); out.reach = clamp(out.way / pull, .4, 1.15); out.still = .03 + .025 * soft((v - 2.4) / 2.4); return out;
}
