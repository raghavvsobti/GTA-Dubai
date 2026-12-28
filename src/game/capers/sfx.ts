/** The noises of the capers, made on the device. */
import { VOICES } from './voices';

interface Bus { c: AudioContext; out: GainNode }
export function sfx(b: Bus | null, name: string, who = '', text = '') {
  if (!b) return; const { c, out } = b, t0 = c.currentTime + .01;
  const tone = (f: number, to: number, at: number, l: number, v: number, type: OscillatorType = 'sine') => { const o = c.createOscillator(), g = c.createGain(), t = t0 + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + l); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.02, l / 3)); g.gain.exponentialRampToValueAtTime(.0001, t + l); o.connect(g).connect(out); o.start(t); o.stop(t + l + .02); };
  const hiss = (at: number, l: number, v: number, f: number) => { const n = Math.floor(c.sampleRate * l), q = c.createBuffer(1, n, c.sampleRate), d = q.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = c.createBufferSource(), g = c.createGain(), k = c.createBiquadFilter(); k.type = 'lowpass'; k.frequency.value = f; s.buffer = q; g.gain.value = v; s.connect(k); k.connect(g); g.connect(out); s.start(t0 + at); };
  switch (name) {
    case 'talk': { // a voice on a bad line: syllables without words, high or low like the person
      const v = VOICES[who as keyof typeof VOICES]?.pitch ?? 180, n = Math.min(14, Math.max(3, Math.round(text.length / 6))); let at = 0; for (let i = 0; i < n; i++) { const p = v * (1 + ((text.charCodeAt(i * 5 % Math.max(1, text.length)) || 7) % 9 - 4) * .045), l = .07 + (i * 7 % 3) * .025; tone(p, p * (i === n - 1 ? .8 : 1.05), at, l, .05, 'triangle'); tone(p * 2.6, p * 2.4, at, l * .8, .018, 'sine'); at += l + .025 + (i % 5 === 4 ? .09 : 0); } break; }
    case 'ring': for (const k of [0, .5]) for (let i = 0; i < 6; i++) tone(i % 2 ? 960 : 770, i % 2 ? 960 : 770, k + i * .05, .05, .06, 'square'); break;
    case 'good': tone(660, 660, 0, .18, .09); tone(880, 880, .1, .3, .09); break;
    case 'bad': tone(300, 210, 0, .3, .1, 'triangle'); tone(230, 120, .28, .6, .1, 'triangle'); break;
    case 'win': [523, 659, 784, 1047].forEach((f, i) => { tone(f, f, i * .11, .4, .09, 'triangle'); tone(f / 2, f / 2, i * .11, .4, .05); }); break;
    case 'tick': tone(1200, 1100, 0, .04, .05, 'square'); break;
    case 'cone': hiss(0, .12, .35, 1800); tone(210, 90, 0, .12, .12); break;
    case 'squash': hiss(0, .28, .5, 900); tone(170, 60, 0, .22, .14); tone(420, 160, .05, .12, .05); break;
    case 'answer': for (const i of [0, .22, .44]) { tone(470, 470, i, .13, .06, 'square'); tone(590, 590, i, .13, .05, 'square'); } break;
    case 'chorus': [330, 392, 415, 494, 523, 587, 349].forEach((f, i) => { tone(f, f, .1 + i * .09, .32, .035, 'square'); tone(f * 1.25, f * 1.25, .12 + i * .09, .3, .03, 'square'); }); break;
    case 'screech': tone(2600, 1700, 0, .5, .05, 'sawtooth'); tone(2450, 1600, .02, .45, .04, 'square'); break;
    case 'goat': for (let i = 0; i < 9; i++) tone(430 + (i % 2) * 45, 400 + (i % 2) * 45, i * .06, .07, .07, 'sawtooth'); break;
    case 'camel': tone(140, 210, 0, .35, .12, 'sawtooth'); tone(210, 95, .3, .7, .12, 'sawtooth'); break;
    case 'quack': tone(520, 330, 0, .13, .09, 'sawtooth'); tone(500, 310, .17, .13, .09, 'sawtooth'); break;
    case 'pop': hiss(0, .06, .5, 4000); tone(700, 200, 0, .08, .1); break;
    case 'winch': for (let i = 0; i < 6; i++) tone(95 + i * 4, 100 + i * 4, i * .05, .06, .06, 'sawtooth'); break;
    case 'door': hiss(0, .12, .4, 500); tone(110, 60, 0, .14, .14); break;
    case 'click': hiss(0, .05, .4, 5000); tone(1900, 900, 0, .03, .05, 'square'); break;
  }
}
