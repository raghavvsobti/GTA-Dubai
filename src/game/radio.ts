import { BEATS, compose, rateOf, render, TEMPO, type Tune, type Voice } from './play/music';
import type { Station } from './play/stations';

/** What else you hear in the car. */
export interface Over { /** navigation, instructor or a friend speaks */ voice: boolean; /** parking sensors beep */ beep: boolean; /** an emergency vehicle is near */ siren: boolean }
/** Loudness of the radio: it makes room for a voice, a siren and the sensors. */
export const duck = (o: Over): number => Math.min(o.voice ? .16 : 1, o.siren ? .2 : 1, o.beep ? .4 : 1);
/** Seconds: quick down, so the first word is clear, and slow up. */
export const glide = (from: number, to: number) => to < from ? .05 : .5;

/** Seconds of music that are planned ahead, and milliseconds in one picture for making new sounds. */
const AHEAD = .8, BUDGET = 3;
const key = (v: Voice, m: number, sec: number) => `${v}${m}/${Math.round(sec * 10)}`;
/** Plays the bars of a station into the sound of the car. */
export class Radio {
  private out: GainNode; private room: GainNode; private gate: GainNode; private bufs = new Map<string, AudioBuffer>(); private on: Tune | null = null; private bar = 0; private next = 0; private want = -1; private live = new Set<AudioBufferSourceNode>(); private at: Partial<Record<Tune, number>> = {};
  constructor(private c: AudioContext, to: AudioNode) {
    this.out = c.createGain(); this.out.gain.value = 0; this.gate = c.createGain(); this.gate.connect(this.out); this.out.connect(to); this.room = c.createGain(); this.room.gain.value = .22;
    // A short echo stands in for a room.
    for (const [t, p] of [[.137, -.5], [.211, .5]]) { const d = c.createDelay(.5), f = c.createBiquadFilter(), back = c.createGain(), pan = c.createStereoPanner(); d.delayTime.value = t; f.type = 'lowpass'; f.frequency.value = 2600; back.gain.value = .42; pan.pan.value = p; this.room.connect(d); d.connect(f); f.connect(back); back.connect(d); f.connect(pan); pan.connect(this.out); }
  }
  /** Runs with every picture. level = the volume from the settings, 0 to 1. */
  step(s: Station, level: number, over: Over) {
    const c = this.c, tune: Tune | null = s === 'off' || level <= 0 ? null : s, k = tune ? level * .5 * duck(over) : 0; if (Math.abs(k - this.want) > .001) { this.out.gain.setTargetAtTime(k, c.currentTime, glide(this.want, k)); this.want = k; }
    if (tune !== this.on) { if (this.on) this.at[this.on] = this.bar; for (const q of this.live) { try { q.stop(c.currentTime + .12); } catch { /* over */ } } this.on = tune; this.bar = tune ? this.at[tune] ?? 0 : 0; this.next = c.currentTime + .15; } if (!tune) return;
    // New sounds are made bit by bit, so a bar waits until all of its sounds are there.
    const beat = 60 / TEMPO[tune], t0 = performance.now(); while (this.next < c.currentTime + AHEAD) { const l = compose(tune, this.bar); for (const n of l) { if (this.bufs.has(key(n.v, n.m, n.len * beat))) continue; if (performance.now() - t0 > BUDGET) return; this.make(n.v, n.m, n.len * beat); } this.next = Math.max(this.next, c.currentTime + .05); for (const n of l) this.play(n.v, n.m, n.len * beat, this.next + n.at * beat, n.g, n.pan ?? 0); this.bar++; this.next += BEATS * beat; }
  }
  private make(v: Voice, m: number, sec: number) { const r = rateOf(v), d = render(v, m, sec, r), b = this.c.createBuffer(1, d.length, r); b.getChannelData(0).set(d); this.bufs.set(key(v, m, sec), b); }
  private play(v: Voice, m: number, sec: number, t: number, g: number, pan: number) {
    const c = this.c, b = this.bufs.get(key(v, m, sec))!;
    const s = c.createBufferSource(), q = c.createGain(); s.buffer = b; q.gain.value = g; s.connect(q); if (pan) { const p = c.createStereoPanner(); p.pan.value = pan; q.connect(p); p.connect(this.gate); } else q.connect(this.gate); if (v === 'oud' || v === 'ep' || v === 'arp' || v === 'lead') q.connect(this.room); this.live.add(s); s.onended = () => { this.live.delete(s); q.disconnect(); }; s.start(Math.max(t, c.currentTime));
  }
}
