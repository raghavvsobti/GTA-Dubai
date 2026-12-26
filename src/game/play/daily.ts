import type { JourneyResult, Mission, PlacePoint, SkillKey, Weather } from '../api';
import type { RoadGraph, Route } from '../../core/graph';
import FILE from './daily-routes.json';

/** Dubai keeps UTC+4 all year. */
const DUBAI = 4 * 3600e3, DAY = 864e5;
/** The number of the calendar day in Dubai, the same on every device in the world. */
export const dubaiDay = (now = Date.now()) => Math.floor((now + DUBAI) / DAY);
export const dayText = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
/** Seconds until the next route. */
export const untilNext = (now = Date.now()) => Math.round(((dubaiDay(now) + 1) * DAY - DUBAI - now) / 1000);

type Row = [name: string, ar: string, hi: string, x: number, y: number, kind: string, district: string];
/** routes: start and end as numbers of the list of places, length in metres on the map of the day the list was made. tests/daily.test.ts checks every one of them against the map and writes the list. */
export const ROUTES = FILE as unknown as { places: Row[]; routes: [from: number, to: number, metres: number][] };
const point = ([name, ar, hi, x, y, kind, district]: Row): PlacePoint => ({ name, ...(ar && { ar }), ...(hi && { hi }), x, y, kind, district });
/** One route after the other, so no route returns before all others had their day. */
export const routeOf = (n: number) => ROUTES.routes[((n % ROUTES.routes.length) + ROUTES.routes.length) % ROUTES.routes.length];

export const dailyId = (n: number) => `d-${n}`;
export const isDaily = (id: string) => /^d-\d+$/.test(id);
const SKY: Weather[] = ['clear', 'haze', 'clear', 'dust', 'clear', 'rain', 'fog'];
export function dailyMission(n = dubaiDay()): Mission {
  const [a, b] = routeOf(n), from = point(ROUTES.places[a]), to = point(ROUTES.places[b]);
  return { id: dailyId(n), kind: 'daily', title: `${from.name} to ${to.name}`, mode: 'mission', from, to, level: 1, reward: 1200, brief: 'One route a day, the same for everybody. A new one comes at midnight in Dubai.',
    objectives: ['Follow the rules on the whole way', 'Brake and steer smoothly', 'Stay in the correct lane', 'Arrive inside the time window. There are no points for a fast drive'], hazards: ['Different weather each day'], weather: SKY[n % 7], time: 7 + n % 13, density: 'normal' };
}
/** The same traffic for everybody. */
export const dailySeed = (n: number) => (Math.imul(n, 2654435761) >>> 1) % 1e6 + 1;

/** Seconds. early = the whole way at the limit without one stop: whoever is faster went over a limit. late leaves room for red lights and queues. */
export interface Window { early: number; late: number }
export const windowFor = (metres: number, atLimit: number): Window => ({ early: Math.round(atLimit), late: Math.round(atLimit * 2.4 + 180 + metres * .02) });

/** Seconds for a route at the limit of every road, without one stop. */
export const limitTime = (g: RoadGraph, r: Route) => r.arcs.reduce((t, a, i) => { const L = g.arcLen(a), s0 = i ? 0 : r.startS, s1 = i === r.arcs.length - 1 ? r.endS : L; return t + Math.max(0, s1 - s0) / (Math.max(20, g.speed[a >> 1]) / 3.6); }, 0);

export interface DailyParts { rules: number; smooth: number; lane: number; time: number; /** points lost for the time above a limit */ over: number }
export interface DailyScore { score: number; parts: DailyParts }
export interface DailyInput { overall: number; critical: boolean; skills: Partial<Record<SkillKey, number | null>>; /** seconds above a limit */ overT: number; /** length of the drive in seconds */ time: number; window: Window }
export const SHARE = { rules: .5, smooth: .2, lane: .2, time: .1 } as const;
const cap = (v: number) => Math.max(0, Math.min(100, v));
/** Clean driving only. Every arrival inside the window counts the same, an earlier one counts nothing, and each second above a limit costs points. */
export function dailyScore(i: DailyInput): DailyScore {
  const mean = (k: SkillKey[]) => { const v = k.map(q => i.skills[q]).filter((q): q is number => typeof q === 'number'); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : i.overall; };
  const { early, late } = i.window, time = i.time < early ? 0 : i.time <= late ? 100 : cap(100 * (1 - (i.time - late) / late));
  const parts: DailyParts = { rules: cap(i.overall), smooth: cap(mean(['braking', 'steering'])), lane: cap(mean(['lane'])), time, over: Math.min(40, i.overT * .5) };
  const s = parts.rules * SHARE.rules + parts.smooth * SHARE.smooth + parts.lane * SHARE.lane + parts.time * SHARE.time - parts.over; return { score: Math.round(Math.max(0, Math.min(i.critical ? 45 : 100, s))), parts: { rules: Math.round(parts.rules), smooth: Math.round(parts.smooth), lane: Math.round(parts.lane), time: Math.round(parts.time), over: Math.round(parts.over) } };
}

/** The same letters as in every other drive. */
export const gradeOf = (score: number, critical = false): JourneyResult['grade'] => critical ? 'Fail' : score >= 92 ? 'A' : score >= 82 ? 'B' : score >= 70 ? 'C' : 'D';

/** Part of the profile, so it goes into the cloud save. */
export interface PlayState { v: 1; /** best score of each mission and of each daily drive, by id */ best: Record<string, number>; /** the three cards before the first drive were shown */ cards: boolean; /** best clean lap of the circuit in seconds, and its car */ lap?: { time: number; car: string } }
const readLap = (v: unknown): PlayState['lap'] => { const l = v as PlayState['lap']; return l && typeof l === 'object' && Number.isFinite(l.time) && l.time > 10 && typeof l.car === 'string' ? { time: l.time, car: l.car } : undefined; };
export const betterLap = (a: PlayState['lap'], b: PlayState['lap']): PlayState['lap'] => !a || b && b.time < a.time ? b : a;
export const newPlay = (): PlayState => ({ v: 1, best: {}, cards: false });
/** The three cards come once, before the first drive on a street. Not in the story (an instructor explains), not on a track day, not when the car drives itself. While they are open the simulation stands still. */
export const cardsNeeded = (p: { play?: PlayState; history: ArrayLike<unknown> }, now: { story: boolean; track: boolean; auto: boolean }) => !p.play?.cards && !p.history.length && !now.story && !now.track && !now.auto;
/** Days of daily drives that stay in the save. */
const KEEP = 400;
export function readPlay(v: unknown): PlayState {
  const d = newPlay(); if (!v || typeof v !== 'object') return d; const o = v as Partial<PlayState>, best = o.best && typeof o.best === 'object' && !Array.isArray(o.best) ? o.best : {};
  return { v: 1, best: Object.fromEntries(Object.entries(best).filter(([, s]) => typeof s === 'number' && Number.isFinite(s)).map(([k, s]) => [k, Math.max(0, Math.min(100, s))])), cards: o.cards === true, ...(readLap(o.lap) ? { lap: readLap(o.lap) } : {}) };
}
/** Only a better score changes the record. */
export function putBest(p: PlayState, id: string, score: number): PlayState {
  if (id in p.best && p.best[id] >= score) return p; const best = { ...p.best, [id]: score }, days = Object.keys(best).filter(isDaily).sort((a, b) => +a.slice(2) - +b.slice(2)); for (const k of days.slice(0, Math.max(0, days.length - KEEP))) delete best[k]; return { ...p, best };
}
/** Days in a row with a finished daily drive. Today can still be open. */
export function dailyStreak(p: PlayState, today = dubaiDay()): number { let n = 0, d = dailyId(today) in p.best ? today : today - 1; while (dailyId(d) in p.best) { n++; d--; } return n; }
export type DailyResult = NonNullable<JourneyResult['daily']>;
