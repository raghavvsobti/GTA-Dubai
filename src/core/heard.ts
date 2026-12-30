/** What the voice on the speaker does right now, for the lips and hands of the one who speaks. Nothing here plays or loads a sound. */
/** loud 0 to 1, hiss 0 to 1 (s, f and sh against vowels), stress 1 on a syllable that is pushed. */
export interface Tone { loud: number; hiss: number; stress: number }
/** A clip as fifty numbers a second. */
export interface Track { loud: Uint8Array; hiss: Uint8Array; stress: Uint8Array }
export const RATE = 50, NOTHING: Tone = { loud: 0, hiss: 0, stress: 0 };
/** Reads a clip: how loud it is, how much it hisses, and which syllables carry the sentence. */
export function track(s: Float32Array, rate: number): Track {
  const step = rate / RATE, n = Math.max(1, Math.floor(s.length / step)), rms = new Float32Array(n), hiss = new Uint8Array(n), stress = new Uint8Array(n), loud = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const a = Math.floor(i * step), b = Math.min(s.length, Math.floor(a + step * 1.5)); let e = 0, z = 0; for (let k = a; k < b; k++) { e += s[k] * s[k]; if (k > a && s[k] < 0 !== s[k - 1] < 0) z++; } const l = Math.max(1, b - a); rms[i] = Math.sqrt(e / l); /* crossings a second: a vowel has under 2000, an s over 5000 */ hiss[i] = 255 * Math.min(1, Math.max(0, (z / l * rate - 2600) / 3400)); }
  const top = [...rms].sort((a, b) => a - b)[Math.floor(n * .95)] || 1, floor = top * .06; for (let i = 0; i < n; i++) loud[i] = rms[i] < floor ? 0 : 255 * Math.min(1, ((rms[i] - floor) / (top - floor)) ** .7);
  let last = -99; for (let i = 2; i < n - 2; i++) { if (loud[i] < 150 || i - last < RATE * .38 || loud[i] < loud[i - 1] || loud[i] < loud[i + 1]) continue; let m = 0, c = 0; for (let k = Math.max(0, i - 20); k < Math.min(n, i + 20); k++) { m += loud[k]; c++; } if (loud[i] > m / c * 1.35) { stress[i] = 255; last = i; } } return { loud, hiss, stress };
}
/** The clip that is heard now and its clock. null = there is none, or nobody could read it. */
const now: { t: Track | null; clock: () => number } = { t: null, clock: () => 0 };
export function hear(t: Track | null, clock: () => number = () => 0) { now.t = t; now.clock = clock; }
export function tone(out: Tone): boolean {
  const t = now.t; if (!t) return false; const u = now.clock() * RATE, i = Math.floor(u); if (i < 0 || i >= t.loud.length) { out.loud = out.hiss = out.stress = 0; return i < t.loud.length + RATE; }
  const j = Math.min(i + 1, t.loud.length - 1), k = u - i; out.loud = (t.loud[i] + (t.loud[j] - t.loud[i]) * k) / 255; out.hiss = t.hiss[i] / 255; out.stress = 0; for (let q = Math.max(0, i - 2); q <= i; q++) out.stress = Math.max(out.stress, t.stress[q] / 255); return true;
}
/** The player wants little movement: no swinging cloth, no extra sway. */
export const still = { on: false };
