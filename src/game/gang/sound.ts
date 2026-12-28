/** The noises of a fight, made on the device: dull and short, nothing that hurts to hear. */
interface Bus { c: AudioContext; out: GainNode }
export type Noise = 'swing' | 'thud' | 'heavy' | 'fall' | 'notes' | 'gasp' | 'cash' | 'dark';
let hissing: AudioBuffer | null = null;
function noise(c: AudioContext) { if (!hissing || hissing.sampleRate !== c.sampleRate) { hissing = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = hissing.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return hissing; }
export function gangSound(b: Bus | null, what: Noise) {
  if (!b) return; const { c, out } = b, now = c.currentTime + .004;
  const air = (at: number, long: number, v: number, f: number, type: BiquadFilterType = 'lowpass', to = f) => { const s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(), t = now + at; s.buffer = noise(c); q.type = type; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.02, long * .3)); g.gain.exponentialRampToValueAtTime(.0008, t + long); s.connect(q); q.connect(g); g.connect(out); s.start(t, Math.random() * .4, long + .02); };
  const tone = (at: number, f: number, to: number, long: number, v: number, type: OscillatorType = 'sine') => { const o = c.createOscillator(), g = c.createGain(), t = now + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + long); o.connect(g); g.connect(out); o.start(t); o.stop(t + long + .02); }, r = .92 + Math.random() * .16;
  if (what === 'swing') air(0, .16, .1, 500, 'bandpass', 1500); else if (what === 'thud') { tone(0, 128 * r, 52, .13, .5); air(0, .07, .32, 620); } else if (what === 'heavy') { tone(0, 104 * r, 40, .2, .62); air(0, .11, .42, 480); } else if (what === 'fall') { tone(.02, 74, 36, .24, .42); air(0, .24, .22, 360); }
  else if (what === 'notes') for (let i = 0; i < 4; i++) air(i * .055, .05, .12, 4200, 'highpass'); else if (what === 'cash') { for (let i = 0; i < 5; i++) air(i * .045, .04, .15, 5200, 'highpass'); tone(.16, 880, 880, .16, .07); tone(.24, 1318, 1318, .26, .07); }
  else if (what === 'gasp') for (const [at, f] of [[0, 420], [.07, 540], [.16, 360]] as const) { tone(at, f * r, f * r * 1.25, .2, .025, 'sawtooth'); air(at, .22, .07, 1700, 'bandpass', 2300); } else tone(0, 70, 34, 1.1, .4);
}
