/** How somebody talks and listens: lips from the sound of the clip, nods and hands on the syllables that count, short looks away. Without a clip the syllables are made up. */
import { tone, type Tone } from '../core/heard';
import { Spring } from './foot/follow';

const OPEN = [['aa', .8], ['ee', .7], ['ih', .7], ['oh', .75], ['ou', .7]] as const, SHUT = [['pp', .8], ['ff', .7], ['ss', .6], ['nn', .6]] as const;
export const MOUTH = [...OPEN, ...SHUT].map(k => k[0]);
export class Speech {
  /** strength of each shape of the mouth */ readonly mouth = new Map<string, number>(MOUTH.map(k => [k, 0])); jaw = 0; brow = 0; /** radians: head down, head and eyes to the side */ nod = 0; aside = 0; /** 0 to 1 and over once: the hand comes down on a syllable */ hand = 0; /** which hand leads */ left = false; /** how much the smile moves with a vowel */ warm = 0;
  private say = 0; private syl = [0, .5, .5]; private t: Tone = { loud: 0, hiss: 0, stress: 0 }; private was = 0; private vowel = 0; private down = new Spring(10, .55); private beat = new Spring(13, .5); private up = 0; private away = 0; private side = 1; private next = 2; private agree = 2; private rest = 0; private two = 0; private pull = 0; private push = 0;
  constructor(private rnd: () => number) {}
  step(dt: number, speaks: boolean, listens: boolean, talks = true) {
    const S = this.syl, T = this.t, R = this.rnd, ease = (v: number, to: number, r: number) => v + (to - v) * (1 - Math.exp(-dt * r)); let key = '', much = 0, loud = 0, hit = false; this.rest -= dt;
    if (speaks && tone(T)) { /* a new syllable gets another vowel */ if (T.loud > this.was + .015 && this.pull) { this.vowel = Math.floor(R() * OPEN.length); this.pull = 0; } else if (T.loud < this.was - .015) this.pull = 1; loud = T.loud; hit = T.stress > .5; if (loud > .05 && T.hiss > .45) { key = T.hiss > .75 ? 'ss' : 'ff'; much = .4 + .5 * loud; } else if (loud > .1) { key = OPEN[this.vowel][0]; much = OPEN[this.vowel][1] * Math.min(1, .3 + loud); } else if (this.was > .1 || this.push > 0) { this.push = this.push > 0 ? this.push - dt : .09; key = 'pp'; much = .55; } this.was = T.loud; this.jaw = ease(this.jaw, loud > .1 && T.hiss < .5 ? loud * .3 : 0, 26); }
    else if (speaks) { this.say += dt * (4.6 + S[1] * 2.8); if (this.say > 1) { this.say %= 1; const gap = R() < .13; S[0] = gap ? 0 : .45 + R() * .55; S[1] = R(); S[2] = R(); hit = S[0] > .82; } /* a syllable starts with closed lips or teeth and opens into a vowel */ const w = Math.sin(Math.PI * this.say) ** .7 * S[0], lead = this.say < .28 && S[1] < .6, [k, m] = lead ? SHUT[Math.floor(S[2] * SHUT.length)] : OPEN[Math.floor(S[2] * OPEN.length)]; if (S[0]) { key = k; much = (lead ? S[0] : w) * m; loud = lead ? 0 : w; } this.jaw = ease(this.jaw, 0, 20); }
    else { S[0] = this.was = 0; this.jaw = ease(this.jaw, 0, 20); } this.warm = loud;
    for (const k of MOUTH) this.mouth.set(k, ease(this.mouth.get(k)!, k === key ? much : 0, 26));
    if (hit && this.rest < 0) { this.rest = .5; this.up = .22; if (R() < .3) this.left = !this.left; if (R() < .6) this.down.v += 1.1; if (talks) this.beat.v += 11 * (.6 + .5 * R()); }
    /* who listens agrees now and then with one nod or two */ if (listens && !speaks && (this.agree -= dt) < 0) { this.down.v += 1.0; this.two = this.two ? 0 : R() < .55 ? 1 : 0; this.agree = this.two ? .42 : 2.4 + R() * 4; if (R() < .3) this.up = .5; }
    this.up -= dt; this.brow = ease(this.brow, this.up > 0 ? .62 : .04, 9); this.nod = this.down.to(0, dt); this.hand = this.beat.to(0, dt);
    /* nobody looks into the eyes of another one all the time */ if ((this.next -= dt) < 0) { this.away = this.away || !(speaks || listens) ? 0 : 1; this.next = this.away ? .5 + R() * .9 : speaks ? 2.2 + R() * 3.2 : 4 + R() * 5; if (this.away) this.side = (R() < .5 ? -1 : 1) * (.16 + R() * .2); } this.aside = ease(this.aside, this.away && (speaks || listens) ? this.side : 0, 7);
  }
}
