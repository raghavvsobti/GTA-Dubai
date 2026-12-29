/** What a race is made of, what it pays, and what the profile keeps of it. No drawing, no Game. */
import type { Level } from '../../core/raceField';
import { raceCar, type Course, type RaceCar } from '../../core/raceLine';
import { SPECS } from '../../core/vehicle';
import type { Weather } from '../api';
import type { T3 } from '../capers/types';
import { COURSES, course, type CourseDef } from './courses';

export interface RaceSetup { course: string; car: string; weather: Weather; hour: number; rivals: number; /** loops: laps. roads: kilometres, 0 = all of it */ size: number; level: Level; /** soft = less air in the tyres, for sand */ tyres: 'road' | 'soft' }
export interface RaceBest { t: number; car: string }
export interface RaceSave { v: 1; /** course:size:weather */ best: Record<string, RaceBest>; /** 3 gold, 2 silver, 1 bronze */ medals: Record<string, number>; last?: RaceSetup; /** the course of the day: day number and best place in it */ daily?: { day: number; place: number } }

export const LEVEL_IDS: readonly Level[] = ['easy', 'normal', 'hard', 'expert'];
export const ROAD_AIR: readonly Weather[] = ['clear', 'clouds', 'rain', 'fog', 'storm', 'sandstorm'];
export const HOURS = { dawn: 6.1, noon: 12, late: 16.6, sunset: 18.1, night: 21 } as const; export type Hour = keyof typeof HOURS;
export const nearHour = (h: number): Hour => (Object.keys(HOURS) as Hour[]).reduce((a, b) => Math.abs(HOURS[b] - h) < Math.abs(HOURS[a] - h) ? b : a);
/** Metres after the finish of a road that is not a loop, to slow down. */
export const tail = (d: CourseDef) => d.road?.tail ?? (d.sand ? 150 : 260);
/** Lengths to choose from: laps, or kilometres of a long road. */
export function sizes(d: CourseDef, c: Course | null): number[] { if (d.laps) return [...d.laps]; const all = c ? (c.len - c.from - tail(d)) / 1000 : 10; return [...[5, 10, 15].filter(k => k < all - 1.5), 0]; }
/** Metres from the start line to the finish. */
export function lengthOf(d: CourseDef, c: Course, size: number) { return d.laps ? size * c.len : Math.min(size ? size * 1000 : Infinity, c.len - c.from - tail(d)); }

/** These go over a dune as they are. */
/** What loose sand leaves of grip and takes in rolling, for the rivals and the forecast. Measured: with this a real car of the physics needs the same time for a lap of the dunes as their model of it, see tests/raceRoads.test.ts. */ export const RACE_SAND = { grip: .45, roll: .09 };
export const DUNE = ['patrol', 'lc300', 'gclass', 'jetour', 'fortuner', 'pajero', 'hilux', 'f150'] as const;
/** Heavy cars with four driven wheels get through, slower. */
const SOSO = new Set(['yukon', 'lx600', 'rangerover', 'x5']);
export type Fit = 'good' | 'so' | 'stuck';
export const fits = (car: string, d: { sand?: unknown }): Fit => !d.sand || (DUNE as readonly string[]).includes(car) ? 'good' : SOSO.has(car) ? 'so' : 'stuck';
export const raceCars = Object.keys(SPECS).filter(id => !id.startsWith('bike_'));

/** The car as it stands on the grid: soft tyres swim on the sand and give a little away on the road. */
export function tuned(id: string, tyres: RaceSetup['tyres'], sand: boolean) { const s = { ...SPECS[id] }; if (tyres === 'soft') { s.sandy = (s.sandy ?? 1) * .68; if (!sand) { s.grip *= .95; s.cda *= 1.08; } } return s; }
export const asRace = (id: string, tyres: RaceSetup['tyres'], sand: boolean): RaceCar => raceCar(tuned(id, tyres, sand));

/** How quick a car is, in one number: what pushes each kilogram, and the top speed. */
const quick = (id: string) => { const s = SPECS[id]; return Math.log(s.powerKw / s.mass) + .6 * Math.log(s.vmax); };
const LEND = ['corolla', 'civic', 'mini', 'camry', 'mustang', 'modely', 'x5', 'sclass', 'p911', 'rangerover', 'gclass', 'yukon', 'tucson', 'sportage', 'patrol', 'lc300', 'jetour', 'fortuner', 'pajero', 'hilux', 'f150'];
/** Cars that are about as quick as yours, no more than two of a kind. On the sand only ones that belong there. */
export function rivalCars(car: string, d: CourseDef, n: number, rand: () => number): string[] {
  const pool = (d.sand ? [...DUNE] : LEND).filter(id => SPECS[id]).sort((a, b) => Math.abs(quick(a) - quick(car)) - Math.abs(quick(b) - quick(car))), near = pool.slice(0, Math.max(4, Math.min(6, n))), out: string[] = []; for (let i = 0; i < n; i++) { const l = near.filter(id => out.filter(o => o === id).length < Math.ceil(n / near.length + (i < 2 ? 0 : .01))); out.push((l.length ? l : near)[Math.floor(rand() * (l.length || near.length))]); } return out;
}
/** Invented teams: name and colour. */
export const TEAMS: readonly { name: T3; hue: string }[] = [
  { name: ['Red Kite', 'الحدأة الحمراء', 'लाल चील'], hue: '#c0272d' }, { name: ['Blue Dhow', 'السنبوك الأزرق', 'नीली नाव'], hue: '#1f5fae' }, { name: ['Saffron', 'الزعفران', 'केसर'], hue: '#e39a1c' }, { name: ['Night Oryx', 'مها الليل', 'रात का ओरिक्स'], hue: '#2b2f3a' },
  { name: ['Green Ghaf', 'الغاف الأخضر', 'हरा ग़ाफ़'], hue: '#2f7d4f' }, { name: ['Quick Karak', 'الكرك السريع', 'तेज़ कड़क'], hue: '#b5713c' }, { name: ['Pearl', 'اللؤلؤة', 'मोती'], hue: '#e9e6dd' }, { name: ['Violet Hour', 'ساعة البنفسج', 'बैंगनी शाम'], hue: '#6d4aa5' },
];

export const dice = (a: number) => () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = <T>(l: readonly T[], r: () => number) => l[Math.floor(r() * l.length)];
/** Weathers for a course: rain and fog belong on roads, a sandstorm fits everywhere. */
export const airs = (d: CourseDef): readonly Weather[] => d.sand ? ['clear', 'clouds', 'haze', 'sandstorm'] : ROAD_AIR;
export const FIRST: RaceSetup = { course: 'szr', car: 'mustang', weather: 'clear', hour: 21, rivals: 5, size: 5, level: 'normal', tyres: 'road' };
/** Puts a setup right that a change of the course has made impossible. */
export function settle(s: RaceSetup, c: Course | null = null): RaceSetup {
  const d = course(s.course) ?? COURSES[0], l = sizes(d, c), car = SPECS[s.car] ? s.car : FIRST.car; return { ...s, course: d.id, car, weather: airs(d).includes(s.weather) ? s.weather : 'clear', rivals: Math.max(1, Math.min(7, Math.round(s.rivals) || 1)), size: l.includes(s.size) || !d.laps && [5, 10, 15, 0].includes(s.size) && !c ? s.size : d.laps ? l[Math.min(1, l.length - 1)] : l[0], tyres: s.tyres };
}
/** A course was chosen: its hour, a car that fits, tyres for its ground. */
export function onCourse(s: RaceSetup, id: string, c: Course | null, mine?: string): RaceSetup { const d = course(id)!, was = course(s.course), sand = !!d.sand; return settle({ ...s, course: id, hour: was?.id === id ? s.hour : d.hour, car: sand && fits(s.car, d) !== 'good' ? DUNE.includes(mine as never) ? mine! : 'patrol' : s.car, tyres: sand ? 'soft' : 'road' }, c); }
export function surprise(rand: () => number, was?: RaceSetup): RaceSetup {
  const l = COURSES.filter(d => d.id !== was?.course), d = pick(l, rand), base = onCourse({ ...(was ?? FIRST) }, d.id, null), cars = d.sand ? DUNE : LEND; return settle({ ...base, car: pick(cars, rand), weather: pick(airs(d), rand), hour: HOURS[pick(Object.keys(HOURS) as Hour[], rand)], rivals: 3 + Math.floor(rand() * 5), size: d.laps ? pick(d.laps, rand) : pick([5, 10], rand) });
}
/** One course a day, the same for everybody. */
export function daily(day: number): RaceSetup { const r = dice(day * 7919 + 13); return { ...surprise(r), rivals: 7, level: 'normal' }; }
/** The course of the day in any car. */ export const isDaily = (s: RaceSetup, day: number) => { const d = daily(day); return d.course === s.course && d.weather === s.weather && d.hour === s.hour && d.size === s.size && s.rivals === 7 && s.level !== 'easy'; };

export const key = (s: RaceSetup) => `${s.course}:${s.size}:${s.weather}`;
export const DAILY_PAY = 200;
const PAY: Record<Level, number> = { easy: 80, normal: 150, hard: 250, expert: 400 };
/** Small money: the place counts, a longer race a little more, and a course that already gave this medal pays a quarter. */
export function prize(s: RaceSetup, place: number, metres: number, had: number): number { const m = medal(place, s.rivals), part = m === 3 ? 1 : m === 2 ? .6 : m === 1 ? .35 : 0; return Math.round(PAY[s.level] * part * Math.max(.6, Math.min(1.6, metres / 9000)) * (s.rivals >= 3 ? 1 : .5) * (had >= m ? .25 : 1) / 5) * 5; }
/** 3 gold, 2 silver, 1 bronze. There has to be somebody behind you. */
export const medal = (place: number, rivals: number) => place <= 3 && place <= rivals ? 4 - place : 0;

export const newRace = (): RaceSave => ({ v: 1, best: {}, medals: {} });
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
/** Takes only what has the right shape. An old save has nothing here. */
export function readRace(v: unknown): RaceSave | undefined {
  if (!obj(v) || v.v !== 1) return undefined; const out = newRace(); for (const [k, q] of Object.entries(obj(v.best) ? v.best : {}).slice(0, 400)) if (obj(q) && typeof q.car === 'string' && Number.isFinite(q.t) && (q.t as number) > 0) out.best[k.slice(0, 60)] = { t: q.t as number, car: q.car.slice(0, 20) };
  for (const [k, q] of Object.entries(obj(v.medals) ? v.medals : {})) if (course(k) && [1, 2, 3].includes(q as number)) out.medals[k] = q as number;
  const l = v.last; if (obj(l) && typeof l.course === 'string' && typeof l.car === 'string' && Number.isFinite(l.hour) && Number.isFinite(l.rivals) && Number.isFinite(l.size) && LEVEL_IDS.includes(l.level as Level)) out.last = settle({ course: l.course, car: l.car, weather: l.weather as Weather, hour: l.hour as number, rivals: l.rivals as number, size: l.size as number, level: l.level as Level, tyres: l.tyres === 'soft' ? 'soft' : 'road' });
  if (obj(v.daily) && Number.isFinite(v.daily.day) && Number.isFinite(v.daily.place)) out.daily = { day: v.daily.day as number, place: v.daily.place as number }; return out;
}
export { mergeRace } from './merge';
