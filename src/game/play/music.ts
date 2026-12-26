/** The music of the car radio: written and played by this file. Nothing is sampled, nothing is downloaded.
 *  compose() gives the notes of one bar, render() gives the sound of one note. Both are pure, so the same bar always sounds the same. */
import type { Station } from './stations';

export type Tune = Exclude<Station, 'off'>;
export type Voice = 'oud' | 'bass' | 'dum' | 'tek' | 'kick' | 'hat' | 'snap' | 'ep' | 'pad' | 'arp' | 'lead';
/** at and len in beats, m = MIDI number, g = loudness 0 to 1, pan -1 to 1 */
export interface Note { at: number; v: Voice; m: number; g: number; len: number; pan?: number }
export const TEMPO: Record<Tune, number> = { oud: 92, night: 104, calm: 70, talk: 60 };
export const BEATS = 4;

/** A fixed row of numbers for each bar. */
const dice = (seed: number) => { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const HIJAZ = [0, 1, 4, 5, 7, 8, 10];
/** A step of a scale as a MIDI number, also below the root and above the octave. */
const step = (scale: number[], root: number, d: number) => root + 12 * Math.floor(d / scale.length) + scale[((d % scale.length) + scale.length) % scale.length];

/** Oud in Hijaz on D over a maqsum beat. Eight bars make a phrase: statement, answer, a climb, the way home. */
function oud(bar: number): Note[] {
  const n: Note[] = [], part = bar % 8, verse = Math.floor(bar / 8), r = dice(verse * 131 + (part < 4 ? part % 2 : part) * 7 + 5), rest = verse % 4 === 3 && part < 4;
  for (const [at, v, g] of [[0, 'dum', .7], [.5, 'tek', .34], [1.5, 'tek', .4], [2, 'dum', .62], [3, 'tek', .42]] as const) n.push({ at, v, m: 50, g, len: .5, pan: v === 'tek' ? .25 : 0 }); if (part % 4 === 3) for (const at of [3.25, 3.5, 3.75]) n.push({ at, v: 'tek', m: 50, g: .2, len: .25, pan: .3 });
  n.push({ at: 0, v: 'bass', m: part === 4 || part === 5 ? 43 : 38, g: .5, len: 2 }, { at: 0, v: 'pad', m: 50, g: .16, len: 4 }, { at: 0, v: 'pad', m: part === 4 || part === 5 ? 55 : 57, g: .13, len: 4 });
  if (rest) { if (part % 2 === 0) n.push({ at: 0, v: 'oud', m: 50, g: .4, len: 2 }, { at: .04, v: 'oud', m: 57, g: .3, len: 2 }); return n; }
  const shape = [[0, .5, 1, 2, 2.5, 3], [0, 1, 1.5, 2, 3], [0, .5, 1.5, 2, 3, 3.5], [0, .75, 1, 2, 2.5]][Math.floor(r() * 4)]; let d = [2, 2, 4, 4, 7, 8, 6, 3][part];
  shape.forEach((at, i) => { const last = i === shape.length - 1, home = part === 7 ? 0 : part === 3 ? 4 : part === 5 ? 7 : d; if (i) d = Math.max(-1, Math.min(11, d + [-1, -1, 1, 1, -2, 2][Math.floor(r() * 6)] - (part === 6 || part === 7 ? r() < .5 ? 1 : 0 : 0))); if (last) d = home; const m = step(HIJAZ, 50, d); n.push({ at, v: 'oud', m, g: .62 + r() * .2, len: 1.5, pan: -.2 }); if (last && part % 2) for (const q of [.25, .5, .75]) n.push({ at: at + q, v: 'oud', m, g: .3 - q * .16, len: 1, pan: -.2 }); else if (r() < .22) n.push({ at: at + .12, v: 'oud', m: step(HIJAZ, 50, d + 1), g: .26, len: .5, pan: -.2 }); });
  return n;
}
const NIGHT = [[57, 60, 64, 67, 71], [53, 57, 60, 64, 67], [50, 57, 60, 64, 65], [52, 59, 62, 64, 67]];
/** A quiet city groove: soft kick, bass between the beats, broken chords. */
function night(bar: number): Note[] {
  const n: Note[] = [], c = NIGHT[Math.floor(bar / 2) % 4], r = dice(bar % 16 * 17 + Math.floor(bar / 32) * 3 + 11), wide = Math.floor(bar / 8) % 4, drums = wide !== 0 || bar % 8 > 3, root = c[0] - 24 + (c[0] < 52 ? 12 : 0);
  for (const m of c) n.push({ at: 0, v: 'pad', m, g: .1, len: 4, pan: (m % 3 - 1) * .4 });
  if (drums) for (let i = 0; i < 4; i++) { n.push({ at: i, v: 'kick', m: 36, g: .62, len: .5 }, { at: i + .5, v: 'hat', m: 90, g: .16, len: .25, pan: .2 }); if (i % 2) n.push({ at: i, v: 'snap', m: 60, g: .2, len: .25, pan: -.1 }); if (r() < .4) n.push({ at: i + .75, v: 'hat', m: 90, g: .08, len: .25, pan: -.3 }); }
  for (const at of [.5, 1.5, 2.25, 2.75, 3.5]) n.push({ at, v: 'bass', m: at === 2.75 ? root + 7 : root, g: .52, len: .5 });
  for (let i = 0; i < 16; i++) if (i % 4 && r() < (wide === 3 ? .7 : .45)) n.push({ at: i / 4, v: 'arp', m: c[Math.floor(r() * 5)] + 12, g: .16 + r() * .1, len: .5, pan: Math.sin(i * 1.7) * .6 });
  if (wide >= 2 && bar % 4 < 2) { const l = [71, 72, 76, 74, 71, 69, 67, 69]; n.push({ at: bar % 4 ? 0 : 1, v: 'lead', m: l[(bar >> 1) % 8], g: .2, len: 2, pan: .15 }, { at: bar % 4 ? 2 : 3, v: 'lead', m: l[((bar >> 1) + 3) % 8], g: .17, len: 1.5, pan: .15 }); }
  return n;
}
const CALM = [[50, 57, 61, 64, 66], [47, 54, 57, 62, 64], [43, 50, 54, 59, 62], [45, 52, 57, 59, 64]], PENTA = [0, 2, 4, 7, 9];
/** Electric piano, one chord to a bar, and a melody that leaves room. */
function calm(bar: number): Note[] {
  const n: Note[] = [], c = CALM[bar % 4], r = dice(bar % 16 * 23 + Math.floor(bar / 16) * 5 + 3); c.forEach((m, i) => { n.push({ at: i * .06, v: i ? 'ep' : 'bass', m, g: i ? .27 : .42, len: 4, pan: i ? (i - 2.5) * .2 : 0 }); if (i > 1) n.push({ at: 0, v: 'pad', m, g: .09, len: 4, pan: (3 - i) * .4 }); });
  if (r() < .75) n.push({ at: 2.5, v: 'ep', m: c[3], g: .17, len: 1.5, pan: .2 }, { at: 2.56, v: 'ep', m: c[4], g: .15, len: 1.5, pan: .3 });
  if (bar % 8 > 1) { let d = 5 + Math.floor(r() * 4); for (const at of [[1, 1.5, 3], [.5, 2, 3], [1, 2.5]][Math.floor(r() * 3)]) { d = Math.max(3, Math.min(11, d + Math.floor(r() * 5) - 2)); n.push({ at, v: 'ep', m: step(PENTA, 62, d) - 0, g: .22 + r() * .06, len: 2, pan: -.1 }); } }
  if (bar % 16 > 3) for (let i = 0; i < 8; i++) n.push({ at: i / 2, v: 'hat', m: 80, g: i % 2 ? .055 : .025, len: .25, pan: .35 }); return n;
}
/** Behind the texts of the talk station: long quiet chords. */
const talk = (bar: number): Note[] => bar % 2 ? [] : CALM[(bar / 2) % 4].slice(1).map((m, i) => ({ at: 0, v: 'pad' as const, m, g: .09, len: 8, pan: (i - 1.5) * .4 }));

export const compose = (t: Tune, bar: number): Note[] => ({ oud, night, calm, talk })[t](Math.max(0, Math.floor(bar)));

/** Seconds a voice sounds. */
export const lasts = (v: Voice, sec: number) => v === 'oud' ? 1.7 : v === 'ep' ? Math.min(3.2, sec + .6) : v === 'pad' ? sec + .9 : v === 'lead' ? sec + .35 : v === 'bass' ? Math.min(1.8, sec + .15) : v === 'arp' ? .45 : v === 'dum' ? .5 : v === 'kick' ? .28 : v === 'snap' ? .16 : .09;
/** Samples in a second. A pad has no high tones, so it needs half. */
export const rateOf = (v: Voice) => v === 'pad' || v === 'bass' || v === 'kick' || v === 'dum' ? 12000 : 24000;
/** One note as sound, loudest point at 1. */
export function render(v: Voice, m: number, sec: number, rate: number): Float32Array {
  const n = Math.ceil(lasts(v, sec) * rate), o = new Float32Array(n), f = 440 * 2 ** ((m - 69) / 12), w = Math.PI * 2 * f / rate, r = dice(m * 31 + v.charCodeAt(0)), TAU = Math.PI * 2;
  if (v === 'oud') { // two strings of a course, each a ring of noise that loses its high tones
    for (const [tune, amp, late] of [[1, 1, 0], [1.0016, .75, .006]]) { const L = rate / (f * tune), N = Math.max(2, Math.floor(L)), k = L - N, ring = new Float32Array(N + 1); let lp = 0; for (let i = 0; i <= N; i++) { lp += (r() * 2 - 1 - lp) * .55; ring[i] = lp; } const pick = Math.max(1, Math.round(N * .16)); for (let i = N; i >= pick; i--) ring[i] -= ring[i - pick] * .85; let p = 0, old = 0; const loss = Math.pow(.001, 1 / (f * (1.9 - Math.min(1, f / 900)))); for (let i = Math.round(late * rate); i < n; i++) { const a = ring[p], b = ring[(p + 1) % (N + 1)], y = a + (b - a) * (1 - k); o[i] += a * amp; ring[p] = (y * .62 + old * .38) * loss; old = y; p = (p + 1) % (N + 1); } }
    let a = 0, b = 0; for (let i = 0; i < n; i++) { a += (o[i] - a) * .35; b += (o[i] - b) * .02; o[i] = a * .8 + b * 1.6; }
  } else if (v === 'dum' || v === 'kick') { let q = 0; const lo = v === 'dum' ? 72 : 44, hi = v === 'dum' ? 70 : 110; for (let i = 0; i < n; i++) { const t = i / rate; q += TAU * (lo + hi * Math.exp(-t * 38)) / rate; o[i] = Math.sin(q) * Math.exp(-t * (v === 'dum' ? 9 : 15)); } }
  else if (v === 'tek' || v === 'hat' || v === 'snap') { let a = 0, b = 0; for (let i = 0; i < n; i++) { const t = i / rate, x = r() * 2 - 1; a += (x - a) * (v === 'hat' ? .75 : .5); b += (a - b) * .25; o[i] = (a - b) * Math.exp(-t * (v === 'snap' ? 34 : v === 'hat' ? 70 : 55)) + (v === 'tek' ? Math.sin(TAU * 1750 * t) * .35 * Math.exp(-t * 60) : 0); } }
  else if (v === 'ep') for (let i = 0; i < n; i++) { const t = i / rate; o[i] = Math.sin(w * i + Math.sin(w * i) * 1.1 * Math.exp(-t * 3.2) + Math.sin(w * i * 14) * .1 * Math.exp(-t * 16)) * Math.exp(-t * (1 + f / 700)); }
  else if (v === 'pad') { for (const [t2, a2] of [[1, 1], [1.004, .8], [.9965, .8]]) for (let h = 1; h <= 5; h++) { const q = w * t2 * h, amp = a2 / h ** 1.7; if (f * h > rate * .4) break; const k = 2 * Math.cos(q); let y1 = Math.sin(h - q) * amp, y2 = Math.sin(h - 2 * q) * amp; for (let i = 0; i < n; i++) { const y = k * y1 - y2; y2 = y1; y1 = y; o[i] += y; } } }
  else if (v === 'bass') for (let i = 0; i < n; i++) { const t = i / rate; o[i] = (Math.sin(w * i) + Math.sin(w * i * 2) * .35 * Math.exp(-t * 6) + Math.sin(w * i * 3) * .12 * Math.exp(-t * 12)) * Math.exp(-t * 1.6); }
  else if (v === 'arp') for (let i = 0; i < n; i++) { const t = i / rate; o[i] = (Math.sin(w * i) - Math.sin(w * i * 3) / 9 + Math.sin(w * i * 2) * .3 * Math.exp(-t * 20)) * Math.exp(-t * 9); }
  else { let q = 0; for (let i = 0; i < n; i++) { const t = i / rate; q += w * (1 + Math.sin(TAU * 5 * t) * .004 * Math.min(1, t * 2)); o[i] = Math.sin(q) + Math.sin(q * 2) * .18; } }
  const up = Math.max(1, Math.round((v === 'pad' ? .7 : v === 'lead' ? .09 : .003) * rate)), down = Math.max(1, Math.round((v === 'pad' ? .9 : v === 'lead' ? .3 : .02) * rate)); let top = 1e-6; for (let i = 0; i < n; i++) { o[i] *= Math.min(1, i / up, (n - 1 - i) / down); top = Math.max(top, Math.abs(o[i])); } for (let i = 0; i < n; i++) o[i] /= top; return o;
}
