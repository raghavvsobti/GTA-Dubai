import { passing } from './roadSound';
import { EF } from '../core/types';
import type { Drive } from './drive';
import type { Now } from './sky/weather';
import { type Air, Ambience } from './ambience';
import type { Station } from './play/stations';
import { Radio, type Over } from './radio';

const HEAVY = new Set(['bus', 'truck', 'fire', 'service', 'delivery']);
/** Loudness of the rain, 0 when no drop falls. */
export const rainLevel = (rain: number, v: number, inside: boolean) => rain < .02 ? 0 : Math.pow(rain, .7) * (inside ? .10 : .13) + Math.min(.04, rain * v * .002);
/** All sound is synthesised on the device. There are no sample files. */
export class Audio {
  private sides: GainNode[] = [];
  private echo!: GainNode;
  private c: AudioContext | null = null; private out!: GainNode; private fx!: GainNode; private e: { osc: OscillatorNode[]; g: GainNode; f: BiquadFilterNode } | null = null; private n!: Record<'tyre' | 'wind' | 'skid' | 'rain' | 'intake', { g: GainNode; f: BiquadFilterNode }>; private horn!: GainNode; private siren!: { g: GainNode; o: OscillatorNode; p: StereoPannerNode }; private blink = false; private vol = .7; private music = .2; private ev = false;
  /** The same, but it stays when the street is silent. */ get over() { return this.c ? { c: this.c, out: this.out } : null; }
  /** For sounds that live in their own file, null before the first press. */ get bus() { return this.c ? { c: this.c, out: this.fx } : null; }
  /** Browsers allow sound only after a user action. */
  unlock() {
    this.unlockVoice(); if (this.c) { if (this.c.state !== 'running') void this.c.resume().catch(() => {}); return; } // iPhones also report "interrupted", after a call for example
    const C = window.AudioContext ?? (window as any).webkitAudioContext; if (!C) return; try { this.c = new C(); this.build(); } catch { this.c = null; }
  }
  /** An iPhone speaks later only when the first line starts inside a touch. This one is silent. */
  private spoken = false;
  private unlockVoice() { if (this.spoken || typeof speechSynthesis === 'undefined' || speechSynthesis.speaking || speechSynthesis.pending) return; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.onstart = u.onend = () => { this.spoken = true; }; u.onerror = e => { this.spoken = e.error !== 'not-allowed'; }; speechSynthesis.speak(u); }
  private build() {
    const c = this.c!, comp = c.createDynamicsCompressor(); this.out = c.createGain(); this.out.gain.value = this.vol; this.fx = c.createGain(); this.fx.gain.value = 0; this.fx.connect(comp); comp.connect(this.out); this.out.connect(c.destination);
    const g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = 1.2; g.gain.value = 0; f.connect(g); g.connect(this.fx); const osc = ([['sawtooth', .34], ['square', .16], ['triangle', .5], ['sawtooth', .12]] as [OscillatorType, number][]).map(([t, a]) => { const o = c.createOscillator(), q = c.createGain(); o.type = t; q.gain.value = a; o.connect(q); q.connect(f); o.start(); return o; }); this.e = { osc, g, f };
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * .97 + w * .03; d[i] = w * .5 + b * 3; }
    const noise = (type: BiquadFilterType, fr: number, q: number) => { const s = c.createBufferSource(), ff = c.createBiquadFilter(), gg = c.createGain(); s.buffer = buf; s.loop = true; s.playbackRate.value = .8 + Math.random() * .4; ff.type = type; ff.frequency.value = fr; ff.Q.value = q; gg.gain.value = 0; s.connect(ff); ff.connect(gg); gg.connect(this.fx); s.start(); return { g: gg, f: ff }; };
    this.n = { tyre: noise('lowpass', 300, .5), wind: noise('bandpass', 700, .4), skid: noise('bandpass', 1500, 6), rain: noise('highpass', 2500, .3), intake: noise('bandpass', 300, 2) };
    this.sides = [-1, 1].map(side => {
      const hiss = noise('bandpass', 650, .7), pan = c.createStereoPanner();
      hiss.g.disconnect(); pan.pan.value = side;
      hiss.g.connect(pan); pan.connect(this.fx);
      return hiss.g;
    });
    // A single early reflection from the tunnel wall, no feedback loop.
    const delay = c.createDelay(.15), wall = c.createBiquadFilter();
    delay.delayTime.value = .078; wall.frequency.value = 1900;
    this.echo = c.createGain(); this.echo.gain.value = 0;
    g.connect(delay); this.n.tyre.g.connect(delay);
    delay.connect(wall); wall.connect(this.echo); this.echo.connect(this.fx);
    this.horn = c.createGain(); this.horn.gain.value = 0; for (const h of [420, 525]) { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = h; const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 1800; o.connect(l); l.connect(this.horn); o.start(); } this.horn.connect(this.fx);
    { const o = c.createOscillator(), gg = c.createGain(), p = c.createStereoPanner(); o.type = 'triangle'; gg.gain.value = 0; o.connect(gg); gg.connect(p); p.connect(this.fx); o.start(); this.siren = { g: gg, o, p }; }
  }
  set(vol: number, music: number) { this.vol = vol; this.music = music; if (this.c) { this.out.gain.setTargetAtTime(vol, this.c.currentTime, .05); this.amb?.level(music); } }
  /** Music and air of an outing. null = silence. */
  stage(kind: Air | null) { if (!this.c || !kind && !this.amb) return; this.amb ??= new Ambience(this.c, this.out); this.amb.level(this.music); this.amb.play(kind); } amb: Ambience | null = null;
  mute(on: boolean) { if (this.c) this.fx.gain.setTargetAtTime(on ? 0 : 1, this.c.currentTime, .08); }

  update(d: Drive, inside: boolean, horn: boolean, blink: boolean, air: Now) {
    const c = this.c; if (!c || !this.e) return; const t = c.currentTime, v = d.car.speed, s = d.car.spec, k = .05, th = d.last.throttle; this.ev = !!s.ev; const to = (p: AudioParam, x: number, q = k) => p.setTargetAtTime(x, t, q);
    const f = this.ev ? 90 + v * 14 : Math.max(20, d.car.rpm / 60 * 2); [1, .5, 1.005, 2].forEach((m, i) => to(this.e!.osc[i].frequency, f * m)); /* a broken engine runs rough, a dead one is silent */ const hurt = s.id === 'bike_pedal' ? 1 : 1 - d.car.power, cough = hurt ? 1 - hurt * Math.random() * .8 : 1; if (hurt) [1, .5, 1.005, 2].forEach((m, i) => to(this.e!.osc[i].frequency, f * m * (1 + hurt * .3 * (Math.random() - .5)), .02)); to(this.e.f.frequency, (this.ev ? 500 : 180) + d.car.rpm * .16 + th * 900); to(this.e.g.gain, (this.ev ? .015 + v * .0012 : .10 + th * .13 + d.car.rpm / s.redline * .06) * (inside ? .65 : 1) * (d.car.power && s.id !== 'bike_pedal' ? cough : 0), hurt ? .02 : k); to(this.n.intake.g.gain, this.ev ? 0 : th * .05); to(this.n.intake.f.frequency, 150 + d.car.rpm * .09);
    const rough = d.car.offWheels >= 2 ? 2.2 : 1; to(this.n.tyre.g.gain, Math.min(.22, v * .006) * rough); to(this.n.tyre.f.frequency, 180 + v * 22 * (rough > 1 ? .6 : 1));  to(this.n.skid.g.gain, d.car.paved ? Math.min(.22, d.car.slip * 1.4 + d.car.spin * .05) * Math.min(1, v / 4) : 0); this.sky(air, v, inside); to(this.horn.gain, horn ? .14 : 0, .01);
    const a = d.traffic.agents.find(q => q.siren); if (a) { const dx = a.x - d.car.x, dy = a.y - d.car.y, l = Math.hypot(dx, dy), r = (dx * Math.sin(d.car.heading) - dy * Math.cos(d.car.heading)) / Math.max(l, 1); to(this.siren.g.gain, .16 / (1 + (l / 45) ** 2)); to(this.siren.o.frequency, 850 + Math.sin(t * 4.2) * 350, .03); to(this.siren.p.pan, r, .1); } else to(this.siren.g.gain, 0, .2);
    const levels = passing(d.car.x,d.car.y,d.car.z,d.car.heading,d.traffic.agents,inside);
    this.sides.forEach((bus,i) => to(bus.gain,levels[i],.09));
    to(this.echo.gain, ((d.pos?.edge.flags ?? 0) & EF.TUNNEL) ? (inside ? .11 : .23) : 0, .22);
    this.backing(d);
    if (blink !== this.blink) { this.blink = blink; if (d.ind !== 'off') this.tick(blink ? 1500 : 1150, .03, .02); }
  }
  /** Rain and wind, in the car and on foot. It runs in every picture of the game, so the sound ends with the rain. v = speed through the air. */
  sky(air: Now, v = 0, inside = false) {
    const c = this.c; if (!c || !this.n) return; const t = c.currentTime, R = this.n.rain, W = this.n.wind; R.g.gain.setTargetAtTime(rainLevel(air.rain, v, inside), t, .5); R.f.frequency.setTargetAtTime(inside ? 1500 : 2500, t, .3);
    W.g.gain.setTargetAtTime(Math.min(.26, v * v * .00016 + Math.max(0, air.wind - .25) * .14) * (inside ? .7 : 1), t, .05); W.f.frequency.setTargetAtTime(400 + v * 14, t, .05);
  }
  /** The radio of the car. It goes through the same mixer as the car, so it stops with the pause. */
  private set1: Radio | null = null; radio(s: Station, over: Over) { if (!this.c || !this.e || s === 'off' && !this.set1) return; (this.set1 ??= new Radio(this.c, this.fx)).step(s, this.music, over); }
  tick(f: number, g: number, l: number) { const c = this.c; if (!c) return; const o = c.createOscillator(), q = c.createGain(); o.type = 'square'; o.frequency.value = f; q.gain.setValueAtTime(g, c.currentTime); q.gain.exponentialRampToValueAtTime(.0001, c.currentTime + l); o.connect(q); q.connect(this.fx); o.start(); o.stop(c.currentTime + l + .02); }
  /** The car that was taken: the starter and one short rev, or two soft notes when it is electric. */
  ignite(ev: boolean, redline: number) {
    const c = this.c; if (!c) return; const t = c.currentTime; if (ev) { [392, 587].forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), a = t + i * .16; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(.09, a + .03); g.gain.exponentialRampToValueAtTime(.0001, a + .5); o.connect(g).connect(this.fx); o.start(a); o.stop(a + .52); }); return; }
    const k = redline / 6000, out = c.createGain(), low = c.createBiquadFilter(); low.type = 'lowpass'; low.frequency.setValueAtTime(420, t); low.frequency.linearRampToValueAtTime(1500, t + .55); low.frequency.linearRampToValueAtTime(500, t + 1.2); out.gain.setValueAtTime(.0001, t); for (let i = 0; i < 4; i++) { out.gain.linearRampToValueAtTime(.05, t + .03 + i * .08); out.gain.linearRampToValueAtTime(.015, t + .07 + i * .08); } out.gain.linearRampToValueAtTime(.16, t + .46); out.gain.exponentialRampToValueAtTime(.0001, t + 1.35);
    for (const [q, g0] of [[1, .6], [.5, .5], [1.5, .22]] as const) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; g.gain.value = g0; o.frequency.setValueAtTime(62 * q, t); o.frequency.setValueAtTime(70 * q, t + .34); o.frequency.exponentialRampToValueAtTime(175 * q * k, t + .55); o.frequency.exponentialRampToValueAtTime(78 * q * k, t + 1.3); o.connect(g).connect(low); o.start(t); o.stop(t + 1.4); } low.connect(out).connect(this.fx);
  }
  /** Parking sensors. gap = seconds between two beeps, 0 = one long tone, null = silence. */
  private beepT = 0;
  sensor(gap: number | null, front: boolean) { const c = this.c; if (!c || gap === null) return; if (c.currentTime < this.beepT) return; this.beepT = c.currentTime + Math.max(.1, gap); this.tone(front ? 1480 : 1050, .07, gap ? .055 : .12); }
  private tone(f: number, g: number, l: number) { const c = this.c!, o = c.createOscillator(), q = c.createGain(), t = c.currentTime; o.type = 'sine'; o.frequency.value = f; q.gain.setValueAtTime(0, t); q.gain.linearRampToValueAtTime(g, t + .006); q.gain.setValueAtTime(g, t + l); q.gain.linearRampToValueAtTime(0, t + l + .02); o.connect(q); q.connect(this.fx); o.start(); o.stop(t + l + .04); }
  /** Trucks and buses warn while they back up. The nearest one within 60 m is heard. */
  private backT = 0;
  private backing(d: Drive) { const t = this.c!.currentTime; if (t < this.backT) return; let m = 60; for (const a of d.traffic.agents) if (a.back > 0 && HEAVY.has(a.kind)) m = Math.min(m, Math.hypot(a.x - d.car.x, a.y - d.car.y)); if (m >= 60) return; this.backT = t + .95; this.tone(1250, .09 / (1 + (m / 14) ** 2), .42); }
  /** Near thunder cracks first, far thunder only rolls. */
  thunder(power: number) {
    const c = this.c; if (!c || !this.n) return; const l = 4 + power * 3, n = Math.floor(c.sampleRate * l), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0), hits = Array.from({ length: 7 }, (_, i) => ({ at: i ? Math.random() * l * .6 : 0, g: i ? .3 + Math.random() * .7 : 1 })); let s = 0;
    for (let i = 0; i < n; i++) { const t = i / c.sampleRate; let e = 0; for (const h of hits) if (t >= h.at) e += h.g * Math.min(1, (t - h.at) * 12) * Math.exp(-(t - h.at) * 1.5); const w = Math.random() * 2 - 1; s = s * .985 + w * .015; d[i] = (s * 5 + w * .35 * power * Math.exp(-t * 7)) * e * .5 * Math.min(1, (l - t) * 1.2); }
    const o = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = 180 + 2600 * power * power; g.gain.value = .12 + .5 * power; o.buffer = b; o.connect(f); f.connect(g); g.connect(this.fx); o.start();
  }
  /** For sounds in other files. */ get mix() { return this.c && this.fx ? { c: this.c, out: this.fx } : null; } /** The engine is off and nothing rolls: you are out of the car. */ rest() { const c = this.c; if (c && this.e) for (const g of [this.e.g.gain, this.n.tyre.g.gain, this.n.skid.g.gain, this.n.intake.g.gain, this.horn.gain, this.siren.g.gain]) g.setTargetAtTime(0, c.currentTime, .15); }
  chime(good: boolean) { if (!this.c) return; const c = this.c; (good ? [660, 880] : [440, 350]).forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * .11; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .35); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + .4); }); }
  /** A rubber stamp on paper: a dull knock, then two bright notes. */
  stamp() { const c = this.c; if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(55, t + .16); g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.001, t + .22); o.connect(g).connect(this.fx); o.start(t); o.stop(t + .24); setTimeout(() => this.chime(true), 260); }
  crash(v: number) { const c = this.c; if (!c) return; const l = .25 + Math.min(.5, v * .03), b = c.createBuffer(1, c.sampleRate * l, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 7); const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900 + v * 120; g.gain.value = Math.min(.8, .15 + v * .06); s.buffer = b; s.connect(f); f.connect(g); g.connect(this.fx); s.start(); }
}
