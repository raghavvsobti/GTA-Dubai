/** The noise of a blast, made on the device: a crack, a deep push and a long rumble, then the echoes of the towers. And the alarm of a car that is about to go. */
import type { Bus } from './crashSound';
let noise: AudioBuffer | null = null;
const hiss = (c: AudioContext) => { if (noise?.sampleRate !== c.sampleRate) { noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noise.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) d[i] = l = l * .4 + (Math.random() * 2 - 1) * .6; } return noise; };
/** far = metres to the ear. Sound needs a moment for the way, and from far away only the low part arrives. */
export function blastSound(b: Bus | null, far: number, size = 1) {
  if (!b) return; const { c, out } = b, at = c.currentTime + Math.min(1.2, far / 343) + .005, v = size * Math.min(1, 14 / (14 + far)) * 1.1;
  const air = (t: number, long: number, g: number, from: number, to: number) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), q = c.createGain(); s.buffer = hiss(c); s.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + long); q.gain.setValueAtTime(.0001, t); q.gain.linearRampToValueAtTime(g, t + .008); q.gain.exponentialRampToValueAtTime(.0006, t + long); s.connect(f); f.connect(q); q.connect(out); s.start(t, Math.random()); s.stop(t + long + .05); };
  const low = (t: number, long: number, g: number, from: number) => { const o = c.createOscillator(), q = c.createGain(); o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(24, t + long); q.gain.setValueAtTime(.0001, t); q.gain.linearRampToValueAtTime(g, t + .012); q.gain.exponentialRampToValueAtTime(.0006, t + long); o.connect(q); q.connect(out); o.start(t); o.stop(t + long + .05); };
  if (far < 60) air(at, .16, v * .8, 6500, 900); air(at, 1.3, v * .95, 1400 / (1 + far / 60), 90); low(at, .9, v * .95, 82); air(at + .1, 3.2, v * .32, 240, 45);
  /* walls of the towers answer */ for (const [d, k] of [[.31, .3], [.58, .2], [.97, .12]] as const) { air(at + d + Math.random() * .06, .7, v * k, 700, 110); low(at + d, .5, v * k * .7, 60); }
}
/** One tone of the alarm. */
export function alarm(b: Bus | null, far: number, high: boolean) { if (!b || far > 70) return; const { c, out } = b, t = c.currentTime, o = c.createOscillator(), g = c.createGain(), v = .09 * Math.min(1, 9 / (5 + far)); o.type = 'square'; o.frequency.value = high ? 1180 : 890; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.setValueAtTime(v, t + .09); g.gain.linearRampToValueAtTime(.0001, t + .12); o.connect(g); g.connect(out); o.start(t); o.stop(t + .14); }
