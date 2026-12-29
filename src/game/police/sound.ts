/** What you hear of the police, made on the device: sirens with their place and speed, the helicopter, and the radio in their cars. */
import type { PoliceUnit, PoliceView } from './types';

interface Ear { x: number; y: number; heading: number; vx: number }
interface Voice { o: OscillatorNode; o2: OscillatorNode; g: GainNode; p: StereoPannerNode; f: BiquadFilterNode }
/** The pitch of a siren at the time t. Every car has its own: a slow rise and fall, a quick one, or two notes. Hz. */
export function pitch(kind: number, t: number): number { const u = (s: number) => t / s - Math.floor(t / s), tri = (v: number) => v < .5 ? v * 2 : 2 - v * 2; return kind === 0 ? 620 + 640 * Math.sin(tri(u(4.6)) * Math.PI / 2) : kind === 1 ? 680 + 560 * tri(u(.62)) : u(1.1) < .5 ? 660 : 880; }
/** How loud something is at a distance in metres. */ export const loud = (d: number, near: number) => 1 / (1 + (d / near) ** 2);
/** A second of dull noise. */
export function dull(c: AudioContext): AudioBuffer { const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * .94 + (Math.random() * 2 - 1) * .06; d[i] = b * 5; } return n; }
/** The blades of a helicopter: dull noise that is cut 17 times a second, and one low tone. Silent until g goes up. */
export function rotorOf(c: AudioContext, noise: AudioBuffer, out: AudioNode): { g: GainNode; p: StereoPannerNode; f: BiquadFilterNode } {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), chop = c.createGain(), lfo = c.createOscillator(), deep = c.createGain(), g = c.createGain(), p = c.createStereoPanner(), low = c.createOscillator(); s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 420; chop.gain.value = .5; lfo.type = 'sawtooth'; lfo.frequency.value = 17; deep.gain.value = .5; lfo.connect(deep); deep.connect(chop.gain); low.type = 'sine'; low.frequency.value = 34; s.connect(f); low.connect(f); f.connect(chop); chop.connect(g); g.gain.value = 0; g.connect(p); p.connect(out); for (const q of [s, lfo, low]) q.start(); return { g, p, f };
}
export class PoliceSound {
  private bus: { c: AudioContext; out: GainNode } | null = null; private all!: GainNode; private voices: Voice[] = []; private rotor!: { g: GainNode; p: StereoPannerNode; f: BiquadFilterNode }; private noise!: AudioBuffer; private next = 5; private was = ''; private near: { u: PoliceUnit; d: number }[] = [];
  private build(bus: { c: AudioContext; out: GainNode }) {
    this.bus = bus; const c = bus.c, all = this.all = c.createGain(); all.gain.value = 1; all.connect(bus.out);
    for (let i = 0; i < 3; i++) { const o = c.createOscillator(), o2 = c.createOscillator(), h = c.createGain(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); o.type = 'triangle'; o2.type = 'square'; h.gain.value = .16; f.type = 'lowpass'; f.frequency.value = 3200; g.gain.value = 0; o.connect(f); o2.connect(h); h.connect(f); f.connect(g); g.connect(p); p.connect(all); o.start(); o2.start(); this.voices.push({ o, o2, g, p, f }); }
    this.noise = dull(c);
    this.rotor = rotorOf(c, this.noise, all);
  }
  /** Each picture while the city moves. inside: the camera sits in the car. */
  step(bus: { c: AudioContext; out: GainNode } | null, v: PoliceView, ear: Ear, inside: boolean, dt: number) {
    if (!bus) return; if (!this.bus) { if (v.state === 'none' && !v.units.length) return; this.build(bus); }
    const c = bus.c, t = c.currentTime, to = (p: AudioParam, x: number, q = .06) => p.setTargetAtTime(x, t, q), near = this.near; near.length = 0; let heli: PoliceUnit | null = null, hd = 0;
    for (const u of v.units) { const d = Math.hypot(u.x - ear.x, u.y - ear.y); if (u.kind === 'heli') { heli = u; hd = Math.hypot(d, 45); } else if (u.siren && u.damage < .95 && v.state !== 'caught') near.push({ u, d }); } near.sort((a, b) => a.d - b.d); if (near.length > 3) near.length = 3;
    const side = (u: PoliceUnit) => { const x = u.x - ear.x, y = u.y - ear.y; return Math.max(-.85, Math.min(.85, (x * Math.sin(ear.heading) - y * Math.cos(ear.heading)) / Math.max(8, Math.hypot(x, y)))); };
    this.voices.forEach((q, i) => { const n = near[i]; if (!n) { to(q.g.gain, 0, .15); return; } const { u, d } = n, ux = (u.x - ear.x) / Math.max(d, 1), uy = (u.y - ear.y) / Math.max(d, 1), away = u.v * (Math.cos(u.h) * ux + Math.sin(u.h) * uy) - ear.vx * (Math.cos(ear.heading) * ux + Math.sin(ear.heading) * uy), f = pitch(v.state === 'search' ? 0 : u.id % 3, t + u.id * 1.37) * 343 / (343 + Math.max(-60, Math.min(60, away))); to(q.o.frequency, f, .02); to(q.o2.frequency, f * 1.003, .02); to(q.g.gain, .085 * loud(d, 42) * (inside ? .6 : 1) / (1 + i * .4), .1); to(q.f.frequency, (inside ? 1300 : 3400) / (1 + d / 220), .2); to(q.p.pan, side(u), .1); });
    if (heli) { to(this.rotor.g.gain, .5 * loud(hd, 75) * (inside ? .6 : 1), .3); to(this.rotor.f.frequency, 240 + 500 * loud(hd, 90), .3); to(this.rotor.p.pan, side(heli), .2); } else to(this.rotor.g.gain, 0, .4);
    if (v.state !== this.was) { if (v.state === 'called') this.talk(.05, 0, 5); if (v.state === 'caught') { this.knock(.9); this.knock(1.1); } if (v.state === 'lost') { this.tone(587, .0, .16, .045); this.tone(440, .15, .3, .045); } if (v.state === 'chase' && this.was !== 'search') this.next = 2; this.was = v.state; }
    if (v.state === 'chase' || v.state === 'search') { this.next -= dt; if (this.next <= 0) { this.next = 6 + Math.random() * 8; const n = near[0]; this.talk(n ? .02 + .05 * loud(n.d, 25) : .02, n ? side(n.u) * .6 : 0, 4 + Math.floor(Math.random() * 7)); } }
  }
  /** Stops the noises, for a pause of the police. */ quiet() { if (!this.bus) return; const t = this.bus.c.currentTime; for (const q of this.voices) q.g.gain.setTargetAtTime(0, t, .1); this.rotor.g.gain.setTargetAtTime(0, t, .2); this.was = 'none'; }
  private tone(f: number, at: number, l: number, v: number) { const c = this.bus!.c, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at + .01; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + l); o.connect(g); g.connect(this.all); o.start(t); o.stop(t + l + .02); }
  private burst(at: number, l: number, v: number, f: number, q: number) { const c = this.bus!.c, s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at + .01; s.buffer = this.noise; s.loop = true; k.type = 'bandpass'; k.frequency.value = f; k.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + l * .7); g.gain.linearRampToValueAtTime(0, t + l); s.connect(k); k.connect(g); g.connect(this.all); s.start(t, Math.random() * .5); s.stop(t + l + .02); }
  /** A flat hand on a roof of sheet metal. */ private knock(at: number) { this.burst(at, .05, .5, 420, 1.2); this.tone(128, at, .16, .16); }
  /** A voice on a bad line: the click of the key, syllables without words, the hiss at the end. It says nothing in any language. */
  private talk(v: number, pan: number, n: number) {
    const c = this.bus!.c, t0 = c.currentTime + .02, o = c.createOscillator(), band = c.createBiquadFilter(), form = c.createBiquadFilter(), hard = c.createWaveShaper(), g = c.createGain(), out = c.createGain(), p = c.createStereoPanner(), base = 105 + Math.random() * 90; hard.curve = CURVE; o.type = 'sawtooth'; band.type = 'bandpass'; band.frequency.value = 1500; band.Q.value = .8; form.type = 'peaking'; form.Q.value = 3; form.gain.value = 14; out.gain.value = v * 1.5; p.pan.value = pan; g.gain.value = 0; o.connect(form); form.connect(g); g.connect(hard); hard.connect(band); band.connect(out); out.connect(p); p.connect(this.all);
    this.burst(0, .05, v * 3, 2200, .7); let t = t0 + .12; o.frequency.setValueAtTime(base, t0);
    for (let i = 0; i < n; i++) { const l = .07 + Math.random() * .1, a = 450 + Math.random() * 1500; o.frequency.linearRampToValueAtTime(base * (.88 + Math.random() * .3) * (1 - i / n * .12), t + l * .5); form.frequency.setValueAtTime(a, t); form.frequency.linearRampToValueAtTime(a * (.7 + Math.random() * .7), t + l); g.gain.setTargetAtTime(.7, t, .012); g.gain.setTargetAtTime(.02, t + l, .018); t += l + .03 + (Math.random() < .2 ? .14 : 0); }
    g.gain.setTargetAtTime(0, t, .01); this.burst(t - t0 + .05, .14, v * 2.4, 1900, .6); o.start(t0); o.stop(t + .2); o.onended = () => p.disconnect();
  }
}
const CURVE = new Float32Array(257).map((_, i) => Math.tanh((i / 128 - 1) * 3));
