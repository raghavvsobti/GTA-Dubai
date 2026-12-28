/** The player gives gas and the car does not move: say what holds it and how to get away. */
import { Solid } from '../core/solids';
import type { Action, InputKind, Lang } from './api';
import { hands } from './device';

export type Why = 'wall' | 'rail' | 'car' | 'tree' | 'post' | 'column' | 'thing' | 'park' | 'neutral' | 'handbrake';
/** seconds of gas before the game speaks */
export const WAIT = 1.5;
export interface Held { touch: number; rub: { x: number; y: number; kind: Solid } | null; speed: number; gear: number; park: boolean; manual: boolean; byLever: boolean }
export const whatIs = (k: Solid): Why => k === Solid.HOUSE || k === Solid.MODEL ? 'wall' : k === Solid.BARRIER ? 'rail' : k === Solid.CAR ? 'car' : k === Solid.TREE ? 'tree' : k === Solid.POST ? 'post' : k === Solid.PIER ? 'column' : 'thing';

export class Stuck {
  private t = 0; why: Why | null = null;
  /** gas = the pedal that drives, after reverse has swapped the two. Returns what holds the car, or null. */
  step(dt: number, c: Held, gas: number, handbrake: boolean): Why | null {
    const still = c.speed < .7; this.t = gas > .25 && still ? this.t + dt : still ? Math.max(0, this.t - dt * .4) : 0;
    if (!still) return this.why = null;
    if (this.t < WAIT) return this.why;
    return this.why = c.park && !c.manual ? 'park' : handbrake ? 'handbrake' : c.gear === 0 ? 'neutral' : c.touch > 0 && c.rub ? whatIs(c.rub.kind) : this.why;
  }
  reset() { this.t = 0; this.why = null; }
}

type Three = [en: string, ar: string, hi: string];
const AGAINST: Record<Exclude<Why, 'park' | 'neutral' | 'handbrake'>, Three> = {
  wall: ['You are against a wall.', 'أنت ملتصق بجدار.', 'आप दीवार से सटे हैं।'], rail: ['You are against a barrier.', 'أنت ملتصق بحاجز.', 'आप रेलिंग से सटे हैं।'], car: ['You are against a car.', 'أنت ملتصق بسيارة.', 'आप एक गाड़ी से सटे हैं।'],
  tree: ['You are against a tree.', 'أنت ملتصق بشجرة.', 'आप पेड़ से सटे हैं।'], post: ['You are against a post.', 'أنت ملتصق بعمود.', 'आप खंभे से सटे हैं।'], column: ['You are against a column.', 'أنت ملتصق بعمود خرساني.', 'आप पिलर से सटे हैं।'], thing: ['Something is in the way.', 'هناك شيء يعترض طريقك.', 'रास्ते में कुछ है।'],
};
/** {k} is the key or the pedal. */
const DO = {
  holdKey: ['Let go of the gas and hold {k} to back out.', 'ارفع قدمك عن الوقود واضغط {k} مطولاً للرجوع.', 'गैस छोड़ें और पीछे निकलने के लिए {k} दबाए रखें।'],
  holdBrake: ['Let go of the gas and hold the brake to back out.', 'ارفع قدمك عن الوقود واضغط الفرامل مطولاً للرجوع.', 'गैस छोड़ें और पीछे निकलने के लिए ब्रेक दबाए रखें।'],
  select: ['Stop, choose R with {k} and back out.', 'توقف واختر R بـ {k} ثم ارجع.', 'रुकें, {k} से R चुनें और पीछे निकलें।'],
  selectTouch: ['Stop, choose R and back out.', 'توقف واختر R ثم ارجع.', 'रुकें, R चुनें और पीछे निकलें।'],
  forthKey: ['Let go and press {k} to drive forward.', 'ارفع قدمك واضغط {k} للتقدم.', 'छोड़ें और आगे बढ़ने के लिए {k} दबाएँ।'],
  forthGear: ['Choose D with {k} and drive forward.', 'اختر D بـ {k} ثم تقدم.', '{k} से D चुनें और आगे बढ़ें।'],
  forthTouch: ['Choose D and drive forward.', 'اختر D ثم تقدم.', 'D चुनें और आगे बढ़ें।'],
  park: ['The car is in P. Choose D with {k}.', 'السيارة على P. اختر D بـ {k}.', 'गाड़ी P में है। {k} से D चुनें।'], parkTouch: ['The car is in P. Choose D.', 'السيارة على P. اختر D.', 'गाड़ी P में है। D चुनें।'],
  neutral: ['The car is in N. Choose D with {k}.', 'السيارة على N. اختر D بـ {k}.', 'गाड़ी N में है। {k} से D चुनें।'], neutralTouch: ['The car is in N. Choose D.', 'السيارة على N. اختر D.', 'गाड़ी N में है। D चुनें।'],
  handbrake: ['The handbrake is on. Let go of {k}.', 'فرامل اليد مفعلة. ارفع يدك عن {k}.', 'हैंडब्रेक लगा है। {k} छोड़ें।'], handbrakeTouch: ['The handbrake is on. Release it.', 'فرامل اليد مفعلة. حررها.', 'हैंडब्रेक लगा है। उसे छोड़ें।'],
} satisfies Record<string, Three>;
const PART: Record<string, Three> = { space: ['Space', 'المسافة', 'Space'] };

export interface Hands { kind: InputKind; keys: Record<Action, string[]>; holdReverse: boolean }
/** The line on the screen, for the keyboard, the screen pedals or a gamepad. */
export function stuckText(why: Why, c: Pick<Held, 'gear' | 'manual' | 'byLever'>, h: Hands, lang: Lang): string {
  const i = lang === 'ar' ? 1 : lang === 'hi' ? 2 : 0, touch = hands(h.kind) === 'touch', pad = h.kind === 'gamepad', key = (a: Action) => { const k = (h.keys[a]?.[0] ?? '').replace(/^Key|^Digit|^Arrow/, ''); return k === 'Space' ? PART.space[i] : k; };
  const line = (d: keyof typeof DO, k = '') => DO[d][i].replace('{k}', k);
  if (why === 'park' || why === 'neutral') return touch || pad || h.kind === 'wheel' ? line(`${why}Touch`) : line(why, key('gearD'));
  if (why === 'handbrake') return touch || h.kind === 'wheel' ? line('handbrakeTouch') : line('handbrake', pad ? 'A' : key('handbrake'));
  let what: string;
  if (c.gear < 0) what = touch || h.kind === 'wheel' ? c.byLever || c.manual ? line('forthTouch') : line('forthTouch') : pad ? c.byLever ? line('forthTouch') : line('forthKey', 'RT') : c.byLever || c.manual ? line('forthGear', key(c.manual ? 'gearUp' : 'gearD')) : line('forthKey', key('throttle'));
  else if (c.manual || !h.holdReverse) what = touch || h.kind === 'wheel' ? line('selectTouch') : line('select', pad ? 'B' : key(c.manual ? 'gearDown' : 'gearR'));
  else what = touch || h.kind === 'wheel' ? line('holdBrake') : line('holdKey', pad ? 'LT' : key('brake'));
  return `${AGAINST[why as keyof typeof AGAINST][i]} ${what}`;
}
/** Where the camera behind the car goes so that the caught place is seen: its turn round the car in radians. f forward and s left of the car. */
export function lookSide(f: number, s: number): number { const side = Math.abs(s) < .25 ? 1 : Math.sign(s); return -side * (f > 0 ? 1.15 : .7); }
