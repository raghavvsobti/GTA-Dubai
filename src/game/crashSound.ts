/** Crash, scrape and rustle, all synthesised: noise and a few ringing tones. */
export type Stuff = 'metal' | 'stone' | 'glass' | 'bush';
export interface Bus { c: AudioContext; out: AudioNode }
/** Ringing parts (Hz, share) and the filtered noise of each material. */
const KIT: Record<Stuff, { type: BiquadFilterType; f: number; q: number; long: number; ring: [number, number][] }> = {
  metal: { type: 'lowpass', f: 2600, q: .7, long: .35, ring: [[182, .5], [437, .35], [1190, .18]] },
  stone: { type: 'lowpass', f: 900, q: .8, long: .45, ring: [[62, .8], [97, .4]] },
  glass: { type: 'highpass', f: 2800, q: .5, long: .5, ring: [[3130, .12], [4470, .09], [6020, .06]] },
  bush: { type: 'bandpass', f: 4200, q: .9, long: .4, ring: [] },
};
/** 0 a touch, 1 a hard crash. v in m/s. */
export const strength = (v: number) => Math.max(0, Math.min(1, (v - .6) / 12));
let noise: AudioBuffer | null = null;
function hiss(c: AudioContext) { if (noise?.sampleRate !== c.sampleRate) { noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noise; }
export function crashSound(bus: Bus, what: Stuff, v: number) {
  const { c, out } = bus, k = KIT[what], s = strength(v), t = c.currentTime, long = k.long * (.5 + s), top = what === 'bush' ? .12 + .1 * s : .18 + .62 * s;
  const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = hiss(c); f.type = k.type; f.frequency.value = k.f * (.7 + .6 * s); f.Q.value = k.q;
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(top, t + (what === 'bush' ? .06 : .004)); g.gain.exponentialRampToValueAtTime(.001, t + long); n.connect(f); f.connect(g); g.connect(out); n.start(t, Math.random() * .4); n.stop(t + long + .05);
  for (const [hz, share] of k.ring) { const o = c.createOscillator(), q = c.createGain(), l = long * (what === 'glass' ? 1.2 : .8); o.type = what === 'stone' ? 'sine' : 'triangle'; o.frequency.setValueAtTime(hz * (.95 + Math.random() * .1), t); if (what === 'stone') o.frequency.exponentialRampToValueAtTime(hz * .6, t + l); q.gain.setValueAtTime(top * share, t); q.gain.exponentialRampToValueAtTime(.001, t + l); o.connect(q); q.connect(out); o.start(t); o.stop(t + l + .05); }
}
/** The noise of a car that rubs along something. Set the level every frame, 0 when it does not. */
export class Scrape {
  private g: GainNode | null = null; private f!: BiquadFilterNode; private c: AudioContext | null = null;
  set(bus: Bus | null, what: Stuff, v: number) {
    const level = v > 1 ? Math.min(.35, .06 + v * .018) : 0;
    if (!this.g || this.c !== bus?.c) { if (!bus || !level) return; const n = bus.c.createBufferSource(); this.c = bus.c; this.f = bus.c.createBiquadFilter(); this.g = bus.c.createGain(); this.g.gain.value = 0; n.buffer = hiss(bus.c); n.loop = true; this.f.type = 'bandpass'; n.connect(this.f); this.f.connect(this.g); this.g.connect(bus.out); n.start(); }
    const t = this.c!.currentTime; this.g.gain.setTargetAtTime(level * (.7 + Math.random() * .6), t, .03); this.f.frequency.setTargetAtTime((what === 'metal' ? 2300 : 750) + v * 40 + Math.random() * 300, t, .03); this.f.Q.value = what === 'metal' ? 5 : 1.2;
  }
}
/** Gamepads shake where the browser can. Phones do it in phone.ts, with its own switch in the settings. */
export function shake(s: number) {
  try {
    if (s < .04) return;
    for (const p of navigator.getGamepads?.() ?? []) void (p as any)?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 80 + 320 * s, strongMagnitude: Math.min(1, .2 + s), weakMagnitude: Math.min(1, .4 + s) })?.catch?.(() => {});
  } catch { /* not every browser allows it */ }
}
