/** Light of the roof club as plain numbers, so that a test can read it. Nothing here is a strobe: colours glide, and the beat moves the brightness by a few percent. */
export const BPM = 120, BEAT = 60 / BPM, COLS = 12, ROWS = 9;
/** Clock of the dance floor in seconds. Music, light and dancers share it. */
export const beat = { t: 0, /** reduced motion: slower and softer */ calm: false };
type C = readonly [number, number, number];
/** Three colours for each part of the evening, linear light. */
const PLAN: readonly (readonly [C, C, C])[] = [[[.95, .06, .42], [.16, .10, 1], [.02, .55, .95]], [[1, .30, .04], [.95, .05, .35], [.38, .06, .95]], [[.03, .75, .62], [.06, .20, 1], [.62, .08, 1]], [[1, .48, .10], [1, .14, .10], [.80, .06, .65]]];
const PART = 16, FADE = 4, mix = (a: number, b: number, k: number) => a + (b - a) * k, ease = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
/** Colour k of the plan at a time. A change takes four seconds. */
export function tone(k: number, t: number): [number, number, number] { const u = t / PART, i = Math.floor(u), f = ease((u - i) * PART / FADE), a = PLAN[((i - 1) % PLAN.length + PLAN.length) % PLAN.length][k % 3], b = PLAN[(i % PLAN.length + PLAN.length) % PLAN.length][k % 3]; return [mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)]; }
/** Brightness with the beat: 1 on the beat, a little less between two beats. calm = reduced motion. */
export const pulse = (t: number, calm: boolean) => calm ? 1 : 1 - .09 * (.5 - .5 * Math.cos(2 * Math.PI * t / BEAT));
/** One panel of the dance floor. Two slow waves run over the floor, one in six seconds. */
export function panel(i: number, j: number, t: number, calm: boolean): [number, number, number] {
  const s = calm ? .35 : 1, x = i - (COLS - 1) / 2, y = j - (ROWS - 1) / 2, r = Math.hypot(x, y), a = .5 + .5 * Math.sin(r * .75 - t * s * 1.05), b = .5 + .5 * Math.sin(x * .55 + y * .35 + t * s * .62), g = .5 + .5 * Math.sin(i * 2.4 + j * 3.7 + t * s * .5), A = tone(0, t * (calm ? .6 : 1)), B = tone(1, t * (calm ? .6 : 1)), D = tone(2, t * (calm ? .6 : 1)), k = (.10 + .62 * a * a + .16 * g) * pulse(t, calm);
  return [0, 1, 2].map(c => mix(mix(A[c], B[c], b), D[c], g * .45) * k) as [number, number, number];
}
/** Where head i of the ceiling points: pan and tilt in radians. One swing takes at least ten seconds. */
export function swing(i: number, t: number, calm: boolean): [number, number] { const s = calm ? .12 : .42; return [Math.sin(t * s * .8 + i * 2.1) * .75 + i, .32 + .24 * Math.sin(t * s + i * 1.7)]; }
export const lum = (c: readonly number[]) => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
/** Flashes in one second after the rule of the web guidelines: pairs of opposite changes of a tenth of full brightness or more. */
export function flashes(v: readonly number[], rate: number) { let worst = 0; for (let a = 0; a + rate <= v.length; a++) { let ref = v[a], dir = 0, n = 0; for (let i = a + 1; i < a + rate; i++) { const d = v[i] - ref; if (dir * d > 0 || !dir) { if (Math.abs(d) >= .1) { if (!dir || d * dir > 0) { if (!dir) n++; dir = Math.sign(d); ref = v[i]; } } } else if (Math.abs(d) >= .1) { n++; dir = -dir; ref = v[i]; } } worst = Math.max(worst, n / 2); } return worst; }
