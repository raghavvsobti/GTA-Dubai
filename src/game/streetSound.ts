/** The voices of the street, made on the device: horns by kind of car, short calls and screams of two kinds of voice, feet that run, and the murmur of many people. A cry is a start, never pain: high, short and over. No sample files. */
import type { Kind } from '../core/traffic';
import type { Blast } from '../core/moods';
import type { Cry } from '../core/moodsPeople';

export interface Bus { c: AudioContext; out: GainNode }
/** Where a sound comes from, as the ear has it: loudness 0 to 1, side -1 to 1, metres, and how fast it comes nearer, m/s. */
export interface Place { g: number; pan: number; d: number; near: number }
/** x, y, h of the ear. ref = metres at which it has half its loudness. */
export function heardAt(ear: { x: number; y: number; h: number; v?: number }, x: number, y: number, ref: number, vx = 0, vy = 0): Place {
  const dx = x - ear.x, dy = y - ear.y, d = Math.hypot(dx, dy), ch = Math.cos(ear.h), sh = Math.sin(ear.h), n = d || 1, v = ear.v ?? 0; return { d, g: 1 / (1 + (d / ref) ** 2), pan: Math.max(-.85, Math.min(.85, (dx * sh - dy * ch) / Math.max(d, 4))), near: ((ch * v - vx) * dx + (sh * v - vy) * dy) / n };
}
/** What the pitch becomes when the source comes nearer. */ export const doppler = (near: number) => 343 / (343 - Math.max(-60, Math.min(60, near)));

// Horns ---------------------------------------------------------------------------------------------------------------
interface Horn { f: readonly number[]; w: OscillatorType; low: number; g: number; swell: number; air: number }
const SMALL: Horn = { f: [426, 512], w: 'sawtooth', low: 2100, g: .12, swell: .012, air: 0 }, BIG: Horn = { f: [338, 424], w: 'sawtooth', low: 1700, g: .13, swell: .016, air: 0 };
export const HORNS: Record<'small' | 'big' | 'bike' | 'bus' | 'truck', Horn> = { small: SMALL, big: BIG, bike: { f: [588], w: 'square', low: 2600, g: .06, swell: .008, air: 0 }, bus: { f: [212, 268], w: 'sawtooth', low: 1200, g: .15, swell: .03, air: .015 }, truck: { f: [147, 185, 221], w: 'sawtooth', low: 950, g: .16, swell: .07, air: .05 } };
export const hornOf = (k: Kind): keyof typeof HORNS => k === 'motorcycle' || k === 'delivery' || k === 'cyclist' ? 'bike' : k === 'bus' ? 'bus' : k === 'truck' || k === 'trailer' || k === 'fire' || k === 'service' ? 'truck' : k === 'suv' || k === 'pickup' || k === 'van' || k === 'ambulance' ? 'big' : 'small';
/** Start and length of each part, seconds. */
export const BLASTS: Record<Blast, readonly (readonly [number, number])[]> = { alarm: [0, 1, 2, 3, 4, 5].map(i => [i * .52, .2] as const), tap: [[0, .13]], double: [[0, .12], [.21, .2]], long: [[0, 1.35]], answer: [[0, .09], [.17, .09]] };
export const hornLength = (b: Blast) => { const l = BLASTS[b][BLASTS[b].length - 1]; return l[0] + l[1]; };

// Voices --------------------------------------------------------------------------------------------------------------
/** Three places where the throat rings, Hz: a, e, i, o, u. */
const VOWEL = { a: [820, 1250, 2700], e: [560, 1850, 2600], i: [320, 2350, 3000], o: [500, 900, 2500], u: [340, 760, 2300] } as const;
type V = keyof typeof VOWEL;
/** hail and laugh: nobody is afraid */ export type Voice = Cry | 'hail' | 'laugh';
export interface Call { id: string; for: readonly Voice[]; /** seconds, pitch as a share of the voice, vowel, loudness */ p: readonly (readonly [number, number, V, number])[]; /** share of breath in it */ air: number }
export const CALLS: readonly Call[] = [
  { id: 'aah', for: ['scream'], p: [[0, 1.5, 'a', 0], [.07, 2.15, 'a', 1], [.5, 2.3, 'a', .9], [.85, 1.7, 'a', 0]], air: .16 },
  { id: 'eek', for: ['scream', 'yelp'], p: [[0, 1.9, 'i', 0], [.05, 2.7, 'i', .9], [.3, 2.8, 'i', .7], [.42, 2.3, 'i', 0]], air: .1 },
  { id: 'waah', for: ['scream'], p: [[0, 1.2, 'u', 0], [.1, 1.8, 'a', 1], [.42, 2.05, 'a', .8], [.74, 1.35, 'o', 0]], air: .14 },
  { id: 'ay ay ay', for: ['scream', 'yelp'], p: [[0, 1.7, 'a', 0], [.04, 1.9, 'a', .9], [.2, 1.75, 'i', .15], [.26, 2, 'a', .9], [.44, 1.8, 'i', .15], [.5, 2.1, 'a', .8], [.8, 1.5, 'i', 0]], air: .1 },
  { id: 'oh', for: ['gasp', 'yelp'], p: [[0, 1.3, 'o', 0], [.05, 1.6, 'o', .7], [.18, 1.35, 'o', .5], [.32, 1.05, 'u', 0]], air: .3 },
  { id: 'whoa', for: ['yelp', 'gasp'], p: [[0, 1.05, 'u', 0], [.08, 1.45, 'o', .8], [.32, 1.6, 'a', .7], [.58, 1.1, 'a', 0]], air: .16 },
  { id: 'hey', for: ['shout'], p: [[0, 1.3, 'e', 0], [.05, 1.7, 'e', 1], [.24, 1.6, 'i', .7], [.4, 1.25, 'i', 0]], air: .1 },
  { id: 'oy', for: ['shout'], p: [[0, 1.2, 'o', 0], [.05, 1.5, 'o', 1], [.2, 1.6, 'i', .7], [.34, 1.3, 'i', 0]], air: .1 },
  { id: 'ya-la', for: ['shout'], p: [[0, 1.3, 'i', 0], [.05, 1.5, 'a', .9], [.2, 1.35, 'a', .2], [.27, 1.55, 'a', .9], [.52, 1.2, 'a', 0]], air: .1 },
  { id: 'uh-oh', for: ['gasp', 'shout'], p: [[0, 1.25, 'a', 0], [.04, 1.35, 'a', .8], [.14, 1.3, 'a', 0], [.24, 1.05, 'o', .8], [.5, .95, 'u', 0]], air: .12 },
  { id: 'ooh', for: ['gasp'], p: [[0, 1.05, 'u', 0], [.12, 1.35, 'u', .6], [.45, 1.25, 'u', .5], [.78, .95, 'u', 0]], air: .2 },
  { id: 'huh huh', for: ['pant'], p: [[0, 1, 'a', 0], [.1, 1, 'a', .5], [.28, 1, 'a', 0], [.48, 1, 'a', .5], [.68, 1, 'a', 0], [.9, 1, 'a', .4], [1.1, 1, 'a', 0]], air: 1 },
  { id: 'heyy', for: ['hail'], p: [[0, 1.05, 'e', 0], [.06, 1.3, 'e', .8], [.2, 1.45, 'e', .8], [.46, 1.15, 'i', .4], [.6, 1, 'i', 0]], air: .1 },
  { id: 'ya-a', for: ['hail'], p: [[0, 1.1, 'i', 0], [.05, 1.2, 'a', .8], [.24, 1.4, 'a', .8], [.42, 1.2, 'a', .5], [.56, 1.05, 'a', 0]], air: .1 },
  { id: 'a-lo', for: ['hail'], p: [[0, 1.15, 'a', 0], [.04, 1.25, 'a', .7], [.16, 1.2, 'a', .15], [.22, 1.45, 'o', .8], [.48, 1.1, 'o', 0]], air: .1 },
  { id: 'o-kay', for: ['hail'], p: [[0, 1.05, 'o', 0], [.04, 1.15, 'o', .7], [.15, 1.1, 'o', .1], [.21, 1.3, 'e', .8], [.4, 1, 'i', 0]], air: .1 },
  { id: 'ha ha', for: ['laugh'], p: [[0, 1.25, 'a', 0], [.04, 1.4, 'a', .7], [.12, 1.3, 'a', 0], [.18, 1.35, 'a', .7], [.27, 1.25, 'a', 0], [.33, 1.25, 'a', .6], [.42, 1.15, 'a', 0], [.49, 1.15, 'a', .4], [.6, 1.05, 'a', 0]], air: .3 },
  { id: 'heh', for: ['laugh'], p: [[0, 1.1, 'e', 0], [.05, 1.25, 'e', .6], [.13, 1.15, 'e', 0], [.2, 1.2, 'e', .6], [.3, 1.05, 'e', 0]], air: .35 },
];
export const callLength = (c: Call) => c.p[c.p.length - 1][0];
/** Pitch of the two kinds of voice, Hz. */ export const PITCH = [168, 262] as const;
/** The call for this moment: n is any number of the person. */
export const callOf = (what: Voice, n: number, calm = false): Call | null => { if (calm && (what === 'scream' || what === 'yelp')) what = 'gasp'; const l = CALLS.filter(c => c.for.includes(what) && !(calm && c.for.includes('scream'))); return l.length ? l[n % l.length] : null; };
/** Seconds of the murmur before it begins again. */ export const MURMUR = 7;
export const GAIN = { scream: .34, yelp: .28, gasp: .2, shout: .26, pant: .12, hail: .13, laugh: .1 } as const;

let hiss: AudioBuffer | null = null;
const noise = (c: AudioContext) => { if (!hiss || hiss.sampleRate !== c.sampleRate) { hiss = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return hiss; };
/** side and distance: far away the high notes are gone */
const send = (b: Bus, p: Place) => { const f = b.c.createBiquadFilter(), s = b.c.createStereoPanner(), g = b.c.createGain(); f.type = 'lowpass'; f.frequency.value = 900 + 9000 * p.g; s.pan.value = p.pan; g.gain.value = p.g; f.connect(g); g.connect(s); s.connect(b.out); return f; };

export function playHorn(b: Bus, kind: Kind, blast: Blast, p: Place, u: number, inside = false) {
  if (p.g < .012) return; const { c } = b, H = HORNS[hornOf(kind)], to = send(b, p), k = .94 + u * .13, now = c.currentTime + .005, q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = H.low * (inside ? .6 : 1); q.connect(to); const end = hornLength(blast);
  /* it comes nearer, then it goes: the pitch falls while the horn sounds */ const d0 = doppler(p.near), left = p.d / Math.max(1, Math.abs(p.near)), d1 = p.near > 0 && left < end ? doppler(-p.near) : d0;
  for (const [at, long] of BLASTS[blast]) {
    const t = now + at, g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(H.g, t + H.swell); g.gain.setValueAtTime(H.g, t + long); g.gain.linearRampToValueAtTime(.0001, t + long + .04 + H.swell); g.connect(q);
    H.f.forEach((f, i) => { const o = c.createOscillator(); o.type = H.w; o.frequency.setValueAtTime(f * k * d0 * (1 + i * .002) * (H.swell > .05 ? .94 : 1), t); o.frequency.linearRampToValueAtTime(f * k * d0, t + H.swell); o.frequency.linearRampToValueAtTime(f * k * (d0 + (d1 - d0) * Math.min(1, (at + long) / Math.max(.1, end))), t + long); o.connect(g); o.start(t); o.stop(t + long + .14); });
    if (H.air) { const s = c.createBufferSource(), e = c.createGain(); s.buffer = noise(c); e.gain.setValueAtTime(H.air, t); e.gain.exponentialRampToValueAtTime(.0006, t + long + .1); s.connect(e); e.connect(q); s.start(t, u * .5, long + .12); }
  }
}
/** voice 0 = low, 1 = high; u = the person, 0 to 1. */
export function playCall(b: Bus, call: Call, voice: 0 | 1, u: number, gain: number, p: Place) {
  if (p.g < .012) return; const { c } = b, to = send(b, p), t = c.currentTime + .005, end = callLength(call), base = PITCH[voice] * (.88 + u * .26) * (voice ? 1 : .98), k = voice ? 1.13 : 1, only = call.air >= 1, all = c.createGain(); all.connect(to); all.gain.setValueAtTime(0, t);
  for (const [at, , , v] of call.p) all.gain.linearRampToValueAtTime(v * gain, t + at + .001); const src = c.createGain(); src.gain.value = 1;
  if (!only) { const o = c.createOscillator(), w = c.createOscillator(), d = c.createGain(); o.type = 'sawtooth'; w.frequency.value = 5.4 + u * 1.8; d.gain.value = base * .045; w.connect(d); d.connect(o.frequency); call.p.forEach(([at, f], i) => i ? o.frequency.linearRampToValueAtTime(base * f, t + at) : o.frequency.setValueAtTime(base * f, t)); o.connect(src); o.start(t); o.stop(t + end + .03); w.start(t); w.stop(t + end + .03); }
  const s = c.createBufferSource(), a = c.createGain(); s.buffer = noise(c); a.gain.value = call.air * .55; s.connect(a); a.connect(src); s.start(t, u * .4); s.stop(t + end + .02); s.loop = true;
  [1, .55, .22].forEach((v, i) => { const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.Q.value = [5, 8, 9][i]; g.gain.value = v * 1.9; call.p.forEach(([at, , w], n) => n ? f.frequency.linearRampToValueAtTime(VOWEL[w][i] * k, t + at) : f.frequency.setValueAtTime(VOWEL[w][i] * k, t)); src.connect(f); f.connect(g); g.connect(all); });
}
/** A third of a second of feet that run, n people. */
export function playSteps(b: Bus, n: number, p: Place) { if (p.g < .02) return; const { c } = b, to = send(b, p); for (let i = 0; i < Math.min(6, n); i++) { const t = c.currentTime + .01 + Math.random() * .3, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise(c); f.type = 'bandpass'; f.frequency.value = 280 + Math.random() * 420; f.Q.value = 1.1; g.gain.setValueAtTime(.09 + Math.random() * .05, t); g.gain.exponentialRampToValueAtTime(.0008, t + .06); s.connect(f); f.connect(g); g.connect(to); s.start(t, Math.random() * .8, .08); } }

/** Many people who talk, from far enough that no word is heard. Written in small pieces, so that no picture waits for it. */
export class Murmur {
  private buf: AudioBuffer | null = null; private at = 0; private g: GainNode | null = null; private v: { f: number; ph: number; e: number; to: number; next: number; a: number[]; y: number[] }[] = [];
  /** Adds a piece. Returns true when all of it is there. */
  private write(c: AudioContext, n = 1400): boolean {
    const R = 16000, N = R * MURMUR, B = this.buf ??= c.createBuffer(1, N, R), d = B.getChannelData(0); if (!this.v.length) this.v = Array.from({ length: 7 }, (_, i) => ({ f: i % 2 ? 105 + i * 7 : 180 + i * 9, ph: 0, e: 0, to: 0, next: 0, a: [500, 1200], y: [0, 0, 0, 0] })); const end = Math.min(N, this.at + n);
    for (let i = this.at; i < end; i++) { let s = 0; for (const v of this.v) { if (i >= v.next) { v.next = i + R * (.09 + Math.random() * .2); v.to = Math.random() < .25 ? 0 : .3 + Math.random() * .7; const w = Object.values(VOWEL)[Math.floor(Math.random() * 5)]; v.a = [w[0], w[1]]; v.f *= .94 + Math.random() * .12; v.f = Math.min(250, Math.max(90, v.f)); } v.e += (v.to - v.e) * .0011; v.ph += v.f / R; if (v.ph > 1) v.ph--; const x = (v.ph * 2 - 1) * v.e; for (let k = 0; k < 2; k++) { const w = 6.2832 * v.a[k] / R, r = .965, y = x * .06 + 2 * r * Math.cos(w) * v.y[k * 2] - r * r * v.y[k * 2 + 1]; v.y[k * 2 + 1] = v.y[k * 2]; v.y[k * 2] = y; s += y * (k ? .5 : 1); } } /* the ends meet softly */ d[i] = s * .16 * Math.min(1, i / 1600, (N - i) / 1600); }
    this.at = end; if (end < N) return false; const s = c.createBufferSource(), f = c.createBiquadFilter(); this.g = c.createGain(); this.g.gain.value = 0; s.buffer = B; s.loop = true; f.type = 'lowpass'; f.frequency.value = 1500; s.connect(f); f.connect(this.g); this.g.connect(this.out!); s.start(); return true;
  }
  private out: GainNode | null = null;
  /** level 0 to 1, each picture. */
  step(b: Bus, level: number) { this.out = b.out; if (!this.g) { if (level > .02) this.write(b.c); return; } this.g.gain.setTargetAtTime(level * .028, b.c.currentTime, .8); }
}
