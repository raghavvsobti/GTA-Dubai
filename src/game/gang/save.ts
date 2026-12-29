/** The saved game of this mode, beside the profile and never mixed with it. */
import { GOALS, type GoalId } from './goals';
import type { Purse } from './purse';
import { DARES, type DareId } from './dares';
import { JUMPS } from './sites';
import { readStock, type Stock } from './arms';

const KEY = 'dd.gang.v1';
export interface GangSave extends Purse { v: 1; /** the player has said: 18 or older */ adult: boolean; /** the car you begin with, '' = the last one of Explore Dubai */ car: string; /** where you slept or stood last */ at: { x: number; y: number; h: number } | null; day: number; done: GoalId[]; cars: number; best: number; /** the first hint has been shown */ told: boolean; /** what you carry */ arms: Stock; /** what you have picked up today, by its number */ found: number[]; /** ramps you have landed from, by number */ jumps: number[]; /** challenges won */ dares: DareId[] }
export const fresh = (): GangSave => ({ v: 1, adult: false, car: '', cash: 0, earned: 0, at: null, day: 0, done: [], cars: 0, best: 0, told: false, arms: {}, found: [], jumps: [], dares: [] });
const num = (v: unknown, max = 1e12) => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(max, Math.floor(v)) : 0;
/** Anything may be in the store: every field is read by itself. */
export function readGang(raw: unknown): GangSave {
  const s = fresh(), r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {}; s.adult = r.adult === true; if (typeof r.car === 'string' && r.car.length < 24) s.car = r.car; s.cash = num(r.cash); s.earned = typeof r.earned === 'number' ? num(r.earned) : s.cash; /* cash from a cheat gives no rank */ s.day = num(r.day); s.cars = num(r.cars); s.best = num(r.best, 7); s.told = r.told === true; s.arms = readStock(r.arms); if (Array.isArray(r.found)) s.found = r.found.filter((n): n is number => Number.isInteger(n)).slice(0, 99);
  if (Array.isArray(r.jumps)) s.jumps = [...new Set(r.jumps.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < JUMPS.length))]; if (Array.isArray(r.dares)) s.dares = DARES.map(d => d.id).filter(d => (r.dares as unknown[]).includes(d));
  const a = r.at as Record<string, unknown> | null; if (a && [a.x, a.y, a.h].every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e6)) s.at = { x: a.x as number, y: a.y as number, h: a.h as number };
  if (Array.isArray(r.done)) s.done = [...new Set(r.done.filter((g): g is GoalId => typeof g === 'string' && Object.hasOwn(GOALS, g)))]; return s;
}
export const loadGang = (): GangSave => { try { return readGang(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return fresh(); } };
export const keepGang = (s: GangSave) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* no room or no store: this round still works */ } };

/** Which of the two open cities was driven last, for the first button of the home screen. */
export type OpenMode = 'explore' | 'gang';
const MODE = 'dd-mode'; let now: OpenMode | null = null;
export const keepMode = (m: OpenMode) => { now = m; try { localStorage.setItem(MODE, m); } catch { /* no store: known for this visit */ } };
export const lastMode = (): OpenMode => { if (!now) try { now = localStorage.getItem(MODE) === 'gang' ? 'gang' : 'explore'; } catch { now = 'explore'; } return now ?? 'explore'; };
