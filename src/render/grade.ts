import * as THREE from 'three';
import type { SkyState } from './sky';

/** The last touch on the picture: a small table that turns each colour into another one, a look for each mood of the day. Made here by a few numbers for each mood, so there is no file to load. */
export type Mood = 'noon' | 'golden' | 'dusk' | 'night' | 'rain'; export const MOODS: Mood[] = ['noon', 'golden', 'dusk', 'night', 'rain'];
type C3 = readonly [number, number, number];
/** shade, middle, light: what the colour of dark, middle and bright places is multiplied with. sat: strength of colour. bite: contrast. lift: light in the deepest black. warm: strength of yellow and orange alone, because lamps and sand turn a night brown. */
interface Look { shade: C3; middle: C3; light: C3; sat: number; bite: number; lift: C3; warm: number }
const LOOK: Record<Mood, Look> = {
  noon: { shade: [.93, 1.0, 1.08], middle: [1.0, 1.005, 1.0], light: [1.03, 1.01, .965], sat: 1.05, bite: .10, lift: [.004, .007, .012], warm: 1 },
  golden: { shade: [.95, .98, 1.06], middle: [1.05, 1.0, .94], light: [1.06, 1.0, .90], sat: 1.07, bite: .12, lift: [.008, .008, .016], warm: 1.06 },
  dusk: { shade: [.94, .94, 1.18], middle: [1.03, .97, 1.03], light: [1.06, 1.0, .92], sat: 1.10, bite: .08, lift: [.012, .010, .024], warm: .96 },
  night: { shade: [.96, 1.08, 1.24], middle: [1.0, 1.05, 1.10], light: [1.04, 1.02, .97], sat: 1.10, bite: .035, lift: [.016, .023, .036], warm: .66 },
  rain: { shade: [.86, .99, 1.14], middle: [.96, 1.01, 1.03], light: [1.02, 1.01, .97], sat: .96, bite: .14, lift: [.006, .010, .016], warm: .84 },
};
const S = (v: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, N = 17;
/** One colour of the screen, 0 to 1, through one look. */
export function graded(m: Mood, c: C3): [number, number, number] {
  const k = LOOK[m], l = c[0] * .2126 + c[1] * .7152 + c[2] * .0722, lo = 1 - S(l, .04, .42), hi = S(l, .45, .95), mid = 1 - Math.max(lo, hi), top = Math.max(...c), hue = (top - Math.min(...c)) / Math.max(top, .001), amber = c[0] >= c[1] && c[1] > c[2] ? S(Math.min((c[0] - c[2]) / Math.max(top, .001), 1), .05, .4) * (1 - S(hue, .70, .92)) : 0, sat = k.sat * (1 + (k.warm - 1) * amber);
  return [0, 1, 2].map(i => { let v = l + (c[i] - l) * sat; v *= 1 + (k.shade[i] - 1) * lo + (k.middle[i] - 1) * mid + (k.light[i] - 1) * hi; v = Math.min(1, Math.max(0, v)); v += (v * v * (3 - 2 * v) - v) * k.bite; return Math.min(1, Math.max(0, v + k.lift[i] * (1 - v) * (1 - v))); }) as [number, number, number];
}
/** How much of each mood there is, from the height of the sun and the weather. They add up to 1. */
export function moodOf(deg: number, night: number, rain: number, grey: number): number[] {
  const wet = Math.min(.85, Math.max(rain, grey * .5)), dark = night > 0 ? S(-deg, 4, 9) : 0, low = 1 - S(deg, 9, 26), dusk = (1 - S(deg, -1, 3)) * (1 - dark), gold = Math.max(0, low - dusk - dark), noon = Math.max(0, 1 - gold - dusk - dark), d = 1 - wet;
  return [noon * d, gold * d, dusk * d, dark * (1 - wet * .6), 0].map((v, i, a) => i < 4 ? v : Math.max(0, 1 - a[0] - a[1] - a[2] - a[3]));
}
/** The table the last pass reads. A new blend is put on the card only when it can be seen. */
export class Grade {
  private made: Float32Array[] | null = null; private data = new Uint8Array(N * N * N * 4); private at: number[] = []; readonly table: THREE.Data3DTexture; /** 1 the film look, 0 none; Gangster mode takes more */ lean = 1; private leaned = -1;
  constructor() { const t = this.table = new THREE.Data3DTexture(this.data, N, N, N); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.unpackAlignment = 1; this.set([1, 0, 0, 0, 0]); }
  private make() { return this.made ??= MOODS.map(m => { const a = new Float32Array(N * N * N * 3); let o = 0; for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) { a.set(graded(m, [r / (N - 1), g / (N - 1), b / (N - 1)]), o); o += 3; } return a; }); }
  set(w: readonly number[]) {
    if (this.leaned === this.lean && w.every((v, i) => Math.abs(v - this.at[i]) < .02)) return; this.at = [...w]; this.leaned = this.lean; const T = this.make(), d = this.data, L = this.lean;
    for (let i = 0, n = N * N * N; i < n; i++) for (let c = 0; c < 3; c++) { let v = 0; for (let m = 0; m < 5; m++) if (w[m] > 0) v += T[m][i * 3 + c] * w[m]; const own = (c === 0 ? i % N : c === 1 ? Math.floor(i / N) % N : Math.floor(i / N / N)) / (N - 1); d[i * 4 + c] = Math.round(Math.min(1, Math.max(0, own + (v - own) * L)) * 255); }
    this.table.needsUpdate = true;
  }
  /** From the sky of the moment. */ mood(k: Pick<SkyState, 'night'> & { layer: { even: number } }, deg: number, rain: number) { this.set(moodOf(deg, k.night, rain, k.layer.even)); }
  dispose() { this.table.dispose(); }
}
/** For GLSL, on a colour of the screen. */
export const GRADE = `uniform highp sampler3D tG;vec3 film(vec3 c){return texture(tG,clamp(c,0.,1.)*${((N - 1) / N).toFixed(6)}+${(.5 / N).toFixed(6)}).rgb;}`;
