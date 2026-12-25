import type { LiveId, RoomId } from './story/types';

/** Sound of the outings. All of it is made here, note by note. There are no sample files and no foreign songs. */
export type Air = 'club' | 'camp' | 'desert' | 'ride' | 'sea' | 'boat' | 'deck';
export const AIR: Partial<Record<LiveId | RoomId, Air>> = { club: 'club', camp: 'camp', camel: 'desert', 'dune-edge': 'desert', 'dune-ride': 'ride', 'dune-crest': 'desert', dhow: 'boat', skydeck: 'deck', beachclub: 'sea' };
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
/** Four chords, two bars each, in A minor. */
const CHORDS = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 66]], BASS = [33, 29, 36, 31];
/** Bass line of one bar in sixteenths: 0 = rest, 1 = root, 2 = octave, 3 = fifth. */
const LINE = [0, 0, 1, 0, 0, 1, 2, 0, 0, 0, 1, 0, 0, 3, 2, 0], ARP = [0, 2, 1, 3, 2, 1, 3, 0, 1, 2, 3, 1, 0, 3, 2, 1];
/** A slow melody for the fire, steps of the scale D E flat F sharp G A B flat C. */
const HIJAZ = [50, 51, 54, 55, 57, 58, 60, 62, 63, 66], TUNE = [4, -1, 3, 2, 3, -1, -1, 1, 0, -1, 1, 2, -1, -1, -1, -1, 4, 5, 4, 3, 2, -1, 3, -1, 4, -1, -1, -1, 0, -1, -1, -1];

export class Ambience {
  private bus: GainNode; private tune: GainNode; private air: GainNode; private noise: AudioBuffer; private room: ConvolverNode; private kind: Air | null = null; private timer = 0; private step = 0; private at = 0; private live: { stop(): void }[] = []; private filter!: BiquadFilterNode; private wind: { g: GainNode; f: BiquadFilterNode } | null = null; private motor: { o: OscillatorNode; g: GainNode } | null = null;
  constructor(private c: AudioContext, out: AudioNode) {
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.release.value = .16; this.bus = c.createGain(); this.bus.gain.value = 0; this.tune = c.createGain(); this.air = c.createGain(); this.tune.connect(this.bus); this.air.connect(this.bus); this.bus.connect(comp); comp.connect(out);
    const n = c.sampleRate * 2, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const r = c.createBuffer(2, c.sampleRate * 1.6, c.sampleRate); for (let k = 0; k < 2; k++) { const q = r.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3.2; } this.room = c.createConvolver(); this.room.buffer = r; const wet = c.createGain(); wet.gain.value = .22; this.room.connect(wet); wet.connect(this.tune);
  }
  /** music = the slider of the settings, 0 to 1. Wind and water follow only the main volume. */
  level(music: number) { this.tune.gain.setTargetAtTime(music, this.c.currentTime, .1); }
  /** Seconds of the song that you hear now. */
  get clock() { return this.kind === 'club' ? Math.max(0, this.c.currentTime - this.at) : null; }
  play(kind: Air | null) {
    if (kind === this.kind) return; const c = this.c, t = c.currentTime; clearInterval(this.timer); this.timer = 0; const old = this.live; this.live = []; this.bus.gain.cancelScheduledValues(t); this.bus.gain.setTargetAtTime(0, t, .18); setTimeout(() => old.forEach(o => { try { o.stop(); } catch { /* it had ended */ } }), 900); this.kind = kind; this.wind = null; this.motor = null; if (!kind) return;
    this.bus.gain.setTargetAtTime(kind === 'club' ? .62 : .8, t + .9, .5); this.step = 0; this.at = t + 1; const start = () => {
      if (this.kind !== kind) return; if (kind === 'club') { this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 900; this.filter.Q.value = 3; this.filter.connect(this.tune); this.filter.connect(this.room); } else { const [f, q, g] = ({ camp: [420, .3, .035], desert: [520, .5, .10], ride: [900, .4, .13], sea: [600, .3, .16], boat: [380, .4, .12], deck: [480, .8, .09] } as const)[kind]; this.wind = this.hiss(f, q, g); if (kind === 'ride') this.engine(); }
      this.timer = window.setInterval(() => this.fill(), 90); this.fill(); }; setTimeout(start, 950);
  }
  private hiss(f: number, q: number, g: number) { const c = this.c, s = c.createBufferSource(), ff = c.createBiquadFilter(), gg = c.createGain(); s.buffer = this.noise; s.loop = true; ff.type = 'bandpass'; ff.frequency.value = f; ff.Q.value = q; gg.gain.value = g; s.connect(ff); ff.connect(gg); gg.connect(this.air); s.start(); this.live.push(s); return { g: gg, f: ff }; }
  private engine() { const c = this.c, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 52; f.type = 'lowpass'; f.frequency.value = 230; g.gain.value = .10; o.connect(f); f.connect(g); g.connect(this.air); o.start(); this.live.push(o); this.motor = { o, g }; }
  /** Speed of the car in the dunes, in m/s, and how hard it pulls. */
  drive(v: number, pull: number) { const t = this.c.currentTime; if (this.motor) { this.motor.o.frequency.setTargetAtTime(44 + v * 4.6 + pull * 22, t, .18); this.motor.g.gain.setTargetAtTime(.05 + .012 * v * .5 + pull * .05, t, .12); } if (this.wind && this.kind === 'ride') this.wind.g.gain.setTargetAtTime(.03 + v * .012, t, .15); }
  /** One sound for a thing the hands do: air out of a tyre, a click of a belt, a cup. */
  cue(name: 'air' | 'belt' | 'cup') { const c = this.c, t = c.currentTime; if (name === 'air') { const h = this.hiss(4200, .6, 0); h.g.gain.setTargetAtTime(.22, t, .03); h.g.gain.setTargetAtTime(0, t + 2.4, .25); return; } for (const [f, d] of name === 'belt' ? [[1900, 0], [1250, .05]] : [[2600, 0], [3300, .09]]) this.note(f, t + d, .05, .10, 'square', this.air); }
  private note(f: number, t: number, len: number, g: number, type: OscillatorType, to: AudioNode, slide = 0) { const c = this.c, o = c.createOscillator(), q = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len); q.gain.setValueAtTime(.0001, t); q.gain.linearRampToValueAtTime(g, t + .006); q.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(q); q.connect(to); o.start(t); o.stop(t + len + .02); }
  private tap(t: number, len: number, g: number, f: number, type: BiquadFilterType, to: AudioNode) { const c = this.c, s = c.createBufferSource(), ff = c.createBiquadFilter(), q = c.createGain(); s.buffer = this.noise; ff.type = type; ff.frequency.value = f; q.gain.setValueAtTime(g, t); q.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(ff); ff.connect(q); q.connect(to); s.start(t, Math.random()); s.stop(t + len + .02); }
  /** Writes the next quarter of a second. The clock of the sound card keeps the beat. */
  private fill() { const end = this.c.currentTime + .3, S = this.kind === 'club' ? .125 : .36; if (this.at + this.step * S < this.c.currentTime - .5) this.step = Math.ceil((this.c.currentTime - this.at) / S); for (let g = 0; g < 40; g++) { const t = this.at + this.step * S; if (t > end) return; if (t > this.c.currentTime - .02) { if (this.kind === 'club') this.club(this.step, t); else if (this.kind === 'camp') this.fire(this.step, t); else this.weather(this.step, t); } this.step++; } }
  /** House music at 120 beats a minute. 32 bars make one round, with four quiet bars in it. */
  private club(n: number, t: number) {
    const bar = Math.floor(n / 16), s = n % 16, part = bar % 32, rest = part >= 28, k = Math.floor(bar / 2) % 4, chord = CHORDS[k], T = this.tune, F = this.filter; if (s === 0) F.frequency.setTargetAtTime(rest ? 700 + (part - 28) * 900 : 800 + 1500 * (.5 - .5 * Math.cos(bar / 16 * Math.PI * 2)), t, .6);
    if (!rest && s % 4 === 0) { this.note(150, t, .26, .85, 'sine', T, 43); this.tap(t, .012, .22, 3000, 'highpass', T); } if (part >= 4 && !rest && (s === 4 || s === 12)) { this.tap(t, .15, .28, 1500, 'bandpass', T); this.tap(t, .15, .10, 1500, 'bandpass', this.room); } if (part >= 2 && s % 4 === 2) this.tap(t, .07, .13, 8200, 'highpass', T); if (part >= 8 && s % 2 === 1) this.tap(t, .025, .045, 9800, 'highpass', T);
    const b = LINE[s]; if (b && !rest) { const f = hz(BASS[k] + (b === 2 ? 12 : b === 3 ? 7 : 0)); this.note(f, t, .20, .40, 'triangle', T); this.note(f, t, .12, .10, 'sawtooth', F); }
    if ((s === 3 || s === 6 || s === 11 || s === 14) && part >= 4) for (const m of chord) this.note(hz(m), t, s === 14 ? .34 : .19, .055, 'sawtooth', F); if (part >= 12) this.note(hz(chord[ARP[s]] + 24), t, .16, .035, 'square', F); if (s === 0 && bar % 2 === 0) for (const m of chord) this.note(hz(m), t, 3.9, .028, 'triangle', this.room);
  }
  /** A plucked string and a soft hand drum beside the fire. */
  private fire(n: number, t: number) { const T = this.tune, k = TUNE[n % 32], up = Math.floor(n / 32) % 3 === 2 ? 2 : 0; if (k >= 0) { const f = hz(HIJAZ[Math.min(9, k + up)]); for (const [m, g] of [[1, .16], [2, .06], [3, .03]]) this.note(f * m, t, 1.5 / m, g, 'triangle', T); this.note(f * 1.004, t + .02, 1.1, .05, 'sawtooth', this.room); } if (n % 8 === 0) this.note(92, t, .3, .30, 'sine', T, 60); if (n % 8 === 3 || n % 8 === 6) this.tap(t, .05, .07, 900, 'bandpass', T); if (Math.random() < .6) this.tap(t + Math.random() * .3, .012 + Math.random() * .03, .10 + Math.random() * .2, 1500 + Math.random() * 2500, 'bandpass', this.air); }
  /** Wind and waves come and go. */
  private weather(n: number, t: number) { const w = this.wind; if (!w || this.kind === 'ride') return; const s = this.kind === 'sea' ? .5 + .5 * Math.sin(n * .36 * .95) : .5 + .5 * Math.sin(n * .11) * Math.sin(n * .047 + 1); w.g.gain.setTargetAtTime((this.kind === 'sea' ? .05 + .22 * s * s : this.kind === 'boat' ? .06 + .07 * s : .03 + .09 * s), t, .5); w.f.frequency.setTargetAtTime(this.kind === 'sea' ? 380 + 900 * s : 340 + 330 * s, t, .5); if ((this.kind === 'boat' || this.kind === 'deck') && n % 11 === 0) { const c = CHORDS[Math.floor(n / 22) % 4]; c.forEach((m, i) => this.note(hz(m + 12), t + i * .05, 3.4, .035, 'triangle', this.tune)); } }
}
