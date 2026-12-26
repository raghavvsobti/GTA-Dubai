import type { Weather } from '../api';
import { hourAt, ROUND, START } from './clock';

/** The weather of the world clock. A pure function of a seed and the seconds of play, so a save needs no weather of its own.
 *  All of it is made up by the game, none of it is live. */
export interface Spell { kind: Weather; /** seconds of the world clock */ from: number; to: number; /** seconds in which it takes over from the spell before */ fade: number }
/** from turns into to, k says how far. */
export interface Now { from: Weather; to: Weather; k: number; /** the one that counts for signs and rules */ kind: Weather; /** 0 to 1 */ rain: number; wind: number; storm: number }

/** rain, wind and lightning of each kind, and how far you see in metres. */
export const KIND: Record<Weather, { rain: number; wind: number; storm: number; sight: number }> = {
  clear: { rain: 0, wind: .12, storm: 0, sight: 20000 }, clouds: { rain: 0, wind: .2, storm: 0, sight: 18000 }, overcast: { rain: 0, wind: .3, storm: 0, sight: 9000 },
  drizzle: { rain: .35, wind: .35, storm: 0, sight: 4000 }, rain: { rain: .8, wind: .5, storm: 0, sight: 1600 }, storm: { rain: 1, wind: .85, storm: 1, sight: 1100 },
  haze: { rain: 0, wind: .1, storm: 0, sight: 4500 }, fog: { rain: 0, wind: .04, storm: 0, sight: 180 }, dust: { rain: 0, wind: .75, storm: 0, sight: 900 }, sandstorm: { rain: 0, wind: 1, storm: 0, sight: 150 },
};
export const KINDS = Object.keys(KIND) as Weather[];
export const isWeather = (v: unknown): v is Weather => typeof v === 'string' && Object.hasOwn(KIND, v);
export const wetKind = (w: Weather) => KIND[w].rain > 0;
/** Rain, fog and sand: slower, more distance, lights on. */
export const badSight = (w: Weather) => KIND[w].sight < 5000 && w !== 'haze';

export const SHORT = 600, LONG = 2100, FADE = [60, 120] as const;
/** A plan covers one round of the clock and begins in the last quarter of the night, so its first spell holds the dawn. */
const LEAD = 900;
/** Sunrise and the first hours after it. Fog later in the day does not happen. */
export const isDawn = (hour: number) => hour > 3 && hour < 8.6;

function random(seed: number) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const dice = (seed: number, day: number, salt: number) => random(Math.imul(seed ^ 0x9E3779B9, 2654435761) + Math.imul(day + 1, 40503) + salt * 7919)();
/** Rain of its own accord, and always on the day after a dry one. The first day has rain. */
export function rainy(seed: number, day: number): boolean { let n = 0; while (day > 0 && dice(seed, day, 1) > .4) { day--; n++; } return n % 2 === 0; }

const cache = new Map<string, Spell[]>();
/** The first day shows the living sky soon: clouds five minutes after the start of a new game, rain after about 21, a second rain in the late afternoon, then a clear sunset over wet roads. Its first spells are shorter than usual. */
function firstDay(seed: number): Spell[] {
  const r = random(Math.imul(seed, 31) + 77), S = START, one = <T>(...l: T[]) => l[Math.floor(r() * l.length)], a = S + 230 + r() * 100, b = S + 680 + r() * 80, c = S + 1190 + r() * 60, d = c + 720 + r() * 300, e = d + 620 + r() * 200, f = 4900 + r() * 150, g = f + 610 + r() * 60, h = 6640 + r() * 90, i = h + 1500 + r() * 400;
  const l: [Weather, number][] = [['clear', 500], ['clear', a], ['clouds', b], ['overcast', c], [one<Weather>('rain', 'storm', 'rain'), d], ['clouds', e], [one<Weather>('clear', 'haze'), f], ['overcast', g], [one<Weather>('rain', 'drizzle'), h], ['clear', i], [one<Weather>('clear', 'clouds'), ROUND - LEAD]]; let at = -LEAD;
  return l.map(([kind, to]) => { const s = { kind, from: at, to, fade: FADE[0] + r() * (FADE[1] - FADE[0]) }; at = to; return s; });
}
/** All spells of one day. */
export function plan(seed: number, day: number): Spell[] {
  const key = `${seed}/${day}`, old = cache.get(key); if (old) return old; if (day === 0) { const l = firstDay(seed); cache.set(key, l); return l; } const r = random(Math.imul(seed, 31) + Math.imul(day + 7, 1013904223)), n = 6 + Math.floor(r() * 3), wet = rainy(seed, day), kinds: Weather[] = [];
  const fair = (): Weather => { const q = r(); return q < .52 ? 'clear' : q < .84 ? 'clouds' : 'haze'; };
  for (let i = 0; i < n; i++) kinds.push(fair()); if (r() < .3) kinds[0] = 'fog';
  // Clouds come first, then rain, and clouds again after it.
  if (wet) { const i = 1 + Math.floor(r() * (n - 4)), q = r(); kinds[i] = 'overcast'; if (q < .34) { kinds[i + 1] = 'rain'; kinds[i + 2] = 'overcast'; } else if (q < .68) { kinds[i + 1] = 'drizzle'; kinds[i + 2] = r() < .5 ? 'clouds' : 'overcast'; } else { kinds[i + 1] = 'storm'; kinds[i + 2] = r() < .5 ? 'drizzle' : 'clouds'; if (kinds[i + 2] === 'drizzle' && i + 3 < n) kinds[i + 3] = 'clouds'; } }
  else { if (r() < .45) { const i = 1 + Math.floor(r() * (n - 3)); kinds[i] = 'haze'; kinds[i + 1] = 'dust'; if (r() < .35 && i + 3 < n) { kinds[i + 2] = 'sandstorm'; kinds[i + 3] = 'dust'; } } if (!kinds.some(k => k === 'clouds' || k === 'overcast')) { const free = kinds.map((k, i) => k === 'clear' || k === 'haze' && kinds[i + 1] !== 'dust' ? i : -1).filter(i => i >= 0); kinds[free.length ? free[Math.floor(r() * free.length)] : n - 1] = r() < .6 ? 'clouds' : 'overcast'; } }
  if (KIND[kinds[n - 1]].rain) kinds[n - 1] = 'overcast';
  // Lengths between ten and 35 minutes that fill the round. Fog ends soon after sunrise.
  const w = kinds.map(() => .35 + r()), len = kinds.map(() => SHORT), cap = kinds.map((k, i) => i === 0 && k === 'fog' ? 1500 : k === 'sandstorm' ? 1000 : k === 'storm' ? 1500 : LONG); let rest = ROUND - n * SHORT;
  for (let g = 0; g < 40 && rest > .01; g++) { const open = len.map((l, i) => l < cap[i] - .001 ? i : -1).filter(i => i >= 0), sum = open.reduce((a, i) => a + w[i], 0); let used = 0; for (const i of open) { const d = Math.min(cap[i] - len[i], rest * w[i] / sum); len[i] += d; used += d; } rest -= used; }
  let at = day * ROUND - LEAD; const out = kinds.map((kind, i): Spell => { const s = { kind, from: at, to: at + len[i], fade: FADE[0] + r() * (FADE[1] - FADE[0]) }; at = s.to; return s; }); if (cache.size > 60) cache.clear(); cache.set(key, out); return out;
}
export const dayOf = (t: number) => Math.floor((t + LEAD) / ROUND);
/** The spell at a moment and the one before it. */
export function spellAt(seed: number, t: number): [now: Spell, before: Spell] { const d = dayOf(t), l = plan(seed, d), i = Math.max(0, l.findIndex(s => t < s.to)); return [l[i], i ? l[i - 1] : plan(seed, d - 1).at(-1)!]; }

const ease = (x: number) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); }, wave = (seed: number, t: number) => .5 + .5 * Math.sin(t / 47 + seed % 97) * Math.sin(t / 113 + seed % 31);
export function mixed(from: Weather, to: Weather, k: number, gust = 1): Now {
  const a = KIND[from], b = KIND[to], m = (q: 'rain' | 'wind' | 'storm') => a[q] + (b[q] - a[q]) * k; return { from, to, k, kind: k < .5 ? from : to, rain: m('rain') * (.72 + .28 * gust), wind: m('wind') * (.75 + .25 * gust), storm: Math.max(0, m('storm') * 2 - 1) };
}
/** The weather of the world clock. hour is another one than that of the clock when the player holds the time of day. */
export function weatherAt(seed: number, t: number, hour = hourAt(t)): Now { const [s, b] = spellAt(seed, t), dawn = (k: Weather): Weather => k === 'fog' && !isDawn(hour) ? 'haze' : k; return mixed(dawn(b.kind), dawn(s.kind), ease((t - s.from) / s.fade), wave(seed, t)); }
/** A drive, a room or a picture with one kind of weather. */
export const steady = (w: Weather, t = 0): Now => mixed(w, w, 1, wave(1, t));

/** Water on the road, 0 to 1. Heavy rain wets it in three minutes. The sun dries it in a quarter of an hour, a cloudy sky or the night takes twice as long. */
export function wetStep(wet: number, dt: number, rain: number, hour: number, kind: Weather): number {
  if (rain > .02) { const top = Math.min(1, .42 + rain * .72); return wet < top ? Math.min(top, wet + dt * rain / 150) : Math.max(top, wet - dt / 1200); }
  const sun = hour > 7.5 && hour < 17.5 && (kind === 'clear' || kind === 'clouds' || kind === 'haze'); return Math.max(0, wet - dt / (sun ? 900 : 1800));
}
/** Water on the road at a moment, from the hour before it. */
export function wetAt(seed: number, t: number): number { let w = 0; for (let s = Math.max(0, t - 3600); s < t; s += 10) { const n = weatherAt(seed, s); w = wetStep(w, Math.min(10, t - s), n.rain, hourAt(s), n.kind); } return w; }
/** Wet road of a drive with one kind of weather from start to end. */
export const steadyWet = (w: Weather) => Math.min(1, KIND[w].rain ? .42 + KIND[w].rain * .72 : 0);

/** How the traffic answers: share of speed it takes off, seconds of distance it adds. Below the limit only, no rule comes from here. */
export function trafficAir(n: Now, wet: number): { slow: number; gap: number } { const s = (w: Weather) => { const m = KIND[w].sight; return m < 200 ? .45 : m < 1000 ? .2 : m < 1700 ? .16 : m < 5000 && w !== 'haze' ? .08 : 0; }, slow = s(n.from) + (s(n.to) - s(n.from)) * n.k; return { slow: Math.max(slow, wet * .08), gap: Math.max(wet * .9, slow * 3) }; }
/** Drivers have their lights on: rain, fog, sand and thick clouds. */
export const lightsOn = (n: Now) => badSight(n.kind) || n.rain > .1;
/** The light sensor of the car. Low beam goes on when it gets dark or the sight gets bad, and off again after that. The switch of the driver counts more: after a press it waits for the next change. */
export class LampSensor {
  private need = false; private mine = false; private off = false;
  /** Lessons, the yard and the tests teach the lights, so there the sensor is off and the driver does it from the first metre. Gives the light at the start. */
  start(need: boolean, mode: string, yard: boolean, auto = false): 'off' | 'low' { this.off = !auto && (yard || mode === 'school' || mode === 'assessment'); this.need = need; this.mine = need && !this.off; return this.mine ? 'low' : 'off'; }
  /** The driver used the switch. */ hand() { this.mine = false; }
  step(need: boolean, now: 'off' | 'low' | 'high'): 'off' | 'low' | 'high' {
    if (this.off || need === this.need) return now; this.need = need; if (need) { this.mine = now === 'off'; return this.mine ? 'low' : now; }
    const off = this.mine; this.mine = false; return off ? 'off' : now;
  }
}

/** Missions without a sky of their own get the same fair one for everybody on that day, so scores stay comparable. day = number of the calendar day in Dubai. */
export function fairSky(day: number): { weather: Weather; hour: number } { const d = ((day % 35) + 35) % 35; return { weather: (['clear', 'clouds', 'clear', 'haze', 'clouds', 'clear', 'overcast'] as const)[d % 7], hour: [9, 16.5, 11, 15, 17][d % 5] }; }
/** Missions, lessons, tests, the yard and the track have one sky from start to end, so scores stay comparable. Their own hour and weather count, the rest is the fair sky of the day, the same for everybody. null = the sky of the world clock. */
export function ownSky(m: { weather?: Weather; time?: number } | null, track: boolean, story: boolean, day: number): { weather: Weather; hour: number } | null {
  if (track) return { weather: 'clear', hour: 16.5 }; if (!m) return story ? { weather: 'clear', hour: 10 } : null; const f = fairSky(day); return { weather: m.weather ?? (story ? 'clear' : f.weather), hour: m.time ?? (m.weather === 'fog' ? 7 : f.hour) };
}
