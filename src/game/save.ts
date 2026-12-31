import { steeringPrefs } from './steeringPrefs';
import { readLook, renewed } from './look';
import { readKhalas } from './khalas/ending';
import { readRace } from './race/setup';
import type { Action, PlacePoint, Profile, Settings } from './api';
import { phoneDefaults, readPhoneWish } from './phone';
import { carId } from '../core/carIds';
import { HOME_DEFAULT } from './content';
import { homeOf, migrate, newLife, type LifeState } from './life';
import { newPlay, readPlay } from './play/daily';
import { isStation } from './play/stations';
import { newSky, readSky } from './sky/clock';
import type { Kept } from './tripKeep';
import { isWeather } from './sky/weather';

const KEY = { profile: 'dd.profile', settings: 'dd.settings', base: 'dd.base', trip: 'dd.trip', acct: 'dd.account', bak: 'dd.profile.bak' };
export interface Trip { at: number; o: { mode: string; mission?: string; commute?: string; from?: PlacePoint | null; to?: PlacePoint; bay?: boolean }; x: number; y: number; z: number; h: number; t: number; belt: boolean; lights: 'off' | 'low' | 'high'; /** the world clock at that moment */ sky?: number; /** what the drive has counted, see tripKeep.ts */ keep?: Kept; /** out of the car */ foot?: import('./foot/onFoot').FootTrip }
export interface Account { token: string; user: string; rev: number; last: string }

/** The layout that players of big open city games know: Enter or F for the car, E horn, H lights, V view, C look back, Q radio. */
export const KEYS: Record<Action, string[]> = { throttle: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], handbrake: ['Space'], door: ['Enter', 'KeyF', 'NumpadEnter'], run: ['ShiftLeft', 'ShiftRight'], horn: ['KeyE'], lights: ['KeyH'], highBeam: ['KeyK'], camera: ['KeyV'], lookBack: ['KeyC'], radioNext: ['KeyQ', 'Period'], radioPrev: ['Comma'], indicatorLeft: ['KeyZ'], indicatorRight: ['KeyX'], hazard: ['KeyJ'], mirrorLeft: ['KeyT'], mirrorRight: ['KeyY'], wipers: ['KeyP'], seatbelt: ['KeyN'], zoomIn: ['Equal', 'NumpadAdd'], zoomOut: ['Minus', 'NumpadSubtract'], gearUp: ['KeyR'], gearDown: ['KeyG'], gearP: ['Digit1'], gearR: ['Digit2'], gearN: ['Digit3'], gearD: ['Digit4'], pause: ['Escape'], map: ['KeyM'], reset: ['Backspace'] };
/** Keys that had another job up to version 0.6.0. */
const BEFORE: Partial<Record<Action, string[]>> = { door: ['KeyG'], horn: ['KeyH'], lights: ['KeyL'], camera: ['KeyC'], lookBack: ['KeyB'], radioNext: ['Period'], indicatorLeft: ['KeyQ'], indicatorRight: ['KeyE'], hazard: ['KeyX'], mirrorLeft: ['KeyZ'], mirrorRight: ['KeyV'], gearDown: ['KeyF'] };
export const KEYS_V = 2;
/** The save of an older version holds every key. What the player never moved goes to the new layout, what they chose stays. */
export function newLayout(own: Partial<Record<Action, string[]>> | undefined, v: unknown) { if (!own || v === KEYS_V) return own; return Object.fromEntries(Object.entries(own).filter(([a, k]) => String(k) !== String(BEFORE[a as Action] ?? KEYS[a as Action]))) as typeof own; }
/** Keys from an older version lack the new controls. A new control gets its key only when the player does not use that key for something else. */
export function fillKeys(own: Partial<Record<Action, string[]>> | undefined): Record<Action, string[]> { const used = new Set(Object.values(own ?? {}).flat()), out = structuredClone(KEYS); for (const a of Object.keys(out) as Action[]) out[a] = Array.isArray(own?.[a]) ? own[a] : own ? out[a].filter(k => !used.has(k)) : out[a]; return out; }
export const defaultSettings = (): Settings => { const l = (typeof navigator !== 'undefined' ? navigator.language : 'en').slice(0, 2); return { lang: l === 'ar' || l === 'hi' ? l : 'en', voice: true, deviceVoice: false, volume: .7, music: .35, radio: 'oud', ghost: true, trackLine: true, wayLine: true, units: 'kmh', quality: 'auto', resolution: 'auto', fpsCap: 0, textScale: 1, colourblind: false, reduceMotion: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches, highContrast: false, camera: 'chase', transmission: 'auto', holdReverse: true, sensors: 'sound', calmStreets: false, mirrorDip: false, reverseHint: false, input: 'auto', steeringMode: 'balanced', laneAssist: false, steerSensitivity: 1, steerDeadzone: .06, tiltRange: 30, touchLayout: 'wheel', touchSwap: false, touchScale: 1, keys: structuredClone(KEYS), keysV: KEYS_V, density: 'normal', weather: 'auto', time: 16.5, timeFlow: true, skyV: 1, coach: 'full', minimap: 'heading', assists: { abs: true, tc: true, steer: true }, police: 'on', ...phoneDefaults() }; };
export const newProfile = (name: string): Profile => { const now = new Date().toISOString(); return { id: crypto.randomUUID?.() ?? String(Math.random()).slice(2), name: name.trim().slice(0, 24) || 'Driver', created: now, updated: now, rev: 0, figure: 2, xp: 0, level: 1, money: 6000, cars: [{ spec: 'sunny', colour: '#d9dadb', odometer: 0, damage: 0 }], activeCar: 0, properties: ['karama'], home: 'karama', commutes: [], saved: [HOME_DEFAULT], recent: [], history: [], achievements: {}, skills: { lane: 0, speed: 0, indicator: 0, route: 0, following: 0, mirrors: 0, signals: 0, braking: 0, steering: 0, hazard: 0, parking: 0 }, districts: {}, roads: {}, streak: { days: 0, last: '' }, missionsDone: {}, distance: 0, discovered: [], story: null, lastRentDay: '', life: newLife(), play: newPlay(), sky: newSky() }; };

const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
/** Numbers stay numbers, an unknown home becomes none. */
function readLife(v: Record<string, unknown>): LifeState {
  const d = newLife(), n = (k: keyof LifeState) => typeof v[k] === 'number' && Number.isFinite(v[k]) ? v[k] as number : d[k] as number, rec = (k: string) => Object.fromEntries(Object.entries(obj(v[k]) ? v[k] as object : {}).filter(([, q]) => Number.isFinite(q))) as Record<string, number>;
  return { v: 1, home: typeof v.home === 'string' && homeOf(v.home) ? v.home : '', deposit: Math.max(0, n('deposit')), drives: Math.max(0, n('drives')), from: n('from'), months: rec('months'), moved: n('moved'), late: Math.max(0, n('late')), out: rec('out'), seen: rec('seen'), note: obj(v.note) ? v.note as unknown as LifeState['note'] : null };
}
/** Accepts only a save with the right shape, and fills in fields that older versions lack. */
export function readProfile(raw: string | null): Profile | null {
  if (!raw) return null; let v: unknown; try { v = JSON.parse(raw); } catch { return null; } if (obj(v) && obj(v.profile)) v = v.profile; if (!obj(v) || typeof v.name !== 'string' || typeof v.id !== 'string') return null;
  const d = newProfile(v.name), o = { ...d } as unknown as Record<string, unknown>; for (const k of Object.keys(d) as (keyof Profile)[]) { const w = v[k]; if (w === undefined || w === null) continue; const q = d[k]; if (Array.isArray(q) ? Array.isArray(w) : obj(q) ? obj(w) : typeof q === typeof w || (typeof q === 'number' && Number.isFinite(w))) o[k] = obj(q) && obj(w) ? { ...q, ...w } : w; }
  const p = o as unknown as Profile; p.home = typeof v.home === 'string' ? v.home : obj(v.life) ? null : 'karama'; p.life = obj(v.life) ? readLife(v.life) : undefined; p.play = readPlay(v.play); p.sky = readSky(v.sky); if (obj(v.khalas)) p.khalas = readKhalas(v.khalas); if (typeof v.plate === 'string') p.plate = v.plate.slice(0, 5); if (typeof v.xpaint === 'string' && /^#[0-9a-f]{6}$/i.test(v.xpaint)) p.xpaint = v.xpaint; { const look = readLook(v.look) ?? readLook(p.story?.look); if (look) p.look = v.figure === 2 ? look : renewed(look); p.figure = 2; } if (typeof v.roof === 'string') p.roof = v.roof.slice(0, 20); { const r = readRace(v.race); if (r) p.race = r; } if (obj(v.police) && Number.isFinite(v.police.best) && Number.isFinite(v.police.m)) p.police = { best: Math.max(0, v.police.best as number), m: Math.max(0, v.police.m as number) }; p.cars = p.cars.filter(c => obj(c) && typeof c.spec === 'string').map(c => ({ ...c, spec: carId(c.spec) })); if (!p.cars.length && !obj(v.story)) p.cars = d.cars; p.activeCar = Math.max(0, Math.min(p.cars.length - 1, p.activeCar | 0)); for (const k of ['xp', 'money', 'distance'] as const) if (!Number.isFinite(p[k]) || p[k] < 0) p[k] = d[k]; return migrate(p);
}
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string | null) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return true; } catch { return false; } };
/** Clear weather was the default before the weather could change by itself, so an old save with it gets the new default. */
export const readSkyWish = (v: Partial<Settings>): Pick<Settings, 'weather' | 'skyV'> => ({ weather: isWeather(v.weather) && (v.skyV === 1 || v.weather !== 'clear') ? v.weather : 'auto', skyV: 1 });
export const save = {
  read: readProfile,
  profile: () => readProfile(get(KEY.profile)) ?? readProfile(get(KEY.bak)),
  /** The last good copy stays as a backup, so a cut write never loses the save. */
  setProfile(p: Profile) { const old = get(KEY.profile); if (old && readProfile(old)) set(KEY.bak, old); return set(KEY.profile, JSON.stringify(p)); },
  settings(): Settings { const d = defaultSettings(); try { const v = JSON.parse(get(KEY.settings) ?? '{}'); return { ...d, ...v, ...readSkyWish(v), ...readPhoneWish(v), keys: fillKeys(newLayout(v.keys, v.keysV)), keysV: KEYS_V, ...steeringPrefs(v, d), radio: isStation(v.radio) ? v.radio : d.radio, police: v.police === 'calm' || v.police === 'off' ? v.police : 'on' }; } catch { return d; } }, setSettings: (s: Settings) => set(KEY.settings, JSON.stringify(s)),
  trip(): Trip | null { try { const t = JSON.parse(get(KEY.trip) ?? 'null') as Trip | null; return t && Date.now() - t.at < 864e5 && Number.isFinite(t.x) ? t : null; } catch { return null; } }, setTrip: (t: Trip | null) => set(KEY.trip, t && JSON.stringify(t)),
  base: () => readProfile(get(KEY.base)), setBase: (p: Profile | null) => set(KEY.base, p && JSON.stringify(p)),
  account(): Account | null { try { return JSON.parse(get(KEY.acct) ?? 'null'); } catch { return null; } }, setAccount: (a: Account | null) => set(KEY.acct, a && JSON.stringify(a)),
  wipe() { for (const k of Object.values(KEY)) if (k !== KEY.settings) set(k, null); },
};
