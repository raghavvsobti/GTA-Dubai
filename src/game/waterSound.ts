/** Splash, bubbles and a stroke through the water, made on the device from noise and small rising tones. */
import type { Bus } from './crashSound';
export type Wash = 'splash' | 'wade' | 'bubbles' | 'glug' | 'stroke';
let hiss: AudioBuffer | null = null;
export function waterSound(b: Bus | null, what: Wash, v = 1) {
  if (!b) return; const { c, out } = b, t0 = c.currentTime + .004; if (!hiss || hiss.sampleRate !== c.sampleRate) { hiss = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const air = (at: number, long: number, g0: number, f: number, to: number, type: BiquadFilterType = 'lowpass') => { const s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(), t = t0 + at; s.buffer = hiss; q.type = type; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(g0, t + long * .12); g.gain.exponentialRampToValueAtTime(.0008, t + long); s.connect(q); q.connect(g); g.connect(out); s.start(t, Math.random() * .3, long + .02); };
  const drop = (at: number, f: number, g0: number) => { const o = c.createOscillator(), g = c.createGain(), t = t0 + at; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + .07); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(g0, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + .09); o.connect(g); g.connect(out); o.start(t); o.stop(t + .1); };
  const k = Math.min(1, v / 14); if (what === 'splash') { air(0, .5 + k * .5, .3 + .4 * k, 1800, 260); air(.08, .9 + k, .14 + .16 * k, 5200, 1400, 'highpass'); for (let i = 0; i < 5; i++) drop(.4 + i * .11 + Math.random() * .06, 380 + Math.random() * 500, .05); }
  else if (what === 'wade') air(0, .22, .05 + .1 * k, 2600, 900, 'bandpass'); else if (what === 'stroke') { air(0, .34, .07, 1500, 500, 'bandpass'); drop(.2 + Math.random() * .1, 600 + Math.random() * 400, .02); }
  else if (what === 'glug') { for (let i = 0; i < 4; i++) drop(i * .16, 110 + i * 22, .2); air(0, .8, .12, 420, 120); } else for (let i = 0; i < 9; i++) drop(i * .07 + Math.random() * .05, 190 + Math.random() * 420, .05 + Math.random() * .04);
}
