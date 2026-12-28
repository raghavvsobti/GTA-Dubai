/** The sounds of an end, made on the device: two beats of a frame drum, three notes of an oud that go down, the stamp on the paper, and the quiet of a ward. */
interface Bus { c: AudioContext; out: GainNode }
let rough: AudioBuffer | null = null; const noise = (c: AudioContext) => { if (!rough || rough.sampleRate !== c.sampleRate) { rough = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = rough.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return rough; };
/** The noise is made before it is needed. */ export const warmSound = (b: Bus | null) => { if (b) noise(b.c); };
export function khalasSound(b: Bus | null, what: 'end' | 'stamp' | 'bed' | 'page' | 'beat') {
  if (!b) return; const { c, out } = b, now = c.currentTime + .005;
  const air = (at: number, long: number, v: number, f: number, to = f, type: BiquadFilterType = 'lowpass') => { const s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(), t = now + at; s.buffer = noise(c); q.type = type; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.02, long * .2)); g.gain.exponentialRampToValueAtTime(.0006, t + long); s.connect(q); q.connect(g); g.connect(out); s.start(t, Math.random() * .4); s.stop(t + long + .02); };
  const tone = (at: number, f: number, to: number, long: number, v: number, type: OscillatorType = 'sine') => { const o = c.createOscillator(), g = c.createGain(), t = now + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .005); g.gain.exponentialRampToValueAtTime(.0006, t + long); o.connect(g); g.connect(out); o.start(t); o.stop(t + long + .02); };
  /* a plucked double string: a bright start that dies quickly over a soft body */ const pluck = (at: number, f: number, v: number) => { for (const d of [1, 1.004]) { tone(at, f * d, f * d, 1.9, v * .5, 'triangle'); tone(at, f * 2 * d, f * 2 * d, .7, v * .22); tone(at, f * 3 * d, f * 3 * d, .28, v * .16); } air(at, .03, v * .5, 2600, 900, 'bandpass'); };
  if (what === 'beat') { tone(0, 62, 44, .13, .3); tone(.24, 54, 40, .16, .2); return; }
  if (what === 'end') { air(0, 1.1, .16, 1800, 90); tone(0, 92, 48, .5, .5); tone(.42, 84, 44, .6, .36); pluck(1.15, 185, .3); pluck(1.75, 155.6, .28); pluck(2.35, 146.8, .34); tone(2.35, 73.4, 73.4, 1.9, .16); }
  else if (what === 'stamp') { tone(0, 150, 46, .16, .75); air(0, .06, .6, 900, 300); air(.05, .16, .1, 3200, 1500, 'bandpass'); }
  else if (what === 'bed') { air(0, 2.6, .025, 420, 300); for (const t of [.5, 1.5, 2.5]) tone(t, 940, 940, .11, .035); }
  else { air(0, .12, .16, 3600, 1800, 'highpass'); air(.1, .09, .1, 4200, 2600, 'highpass'); }
}
