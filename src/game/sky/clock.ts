/** The world clock. It counts seconds of driving and stands still in menus, in rooms and while the game is paused.
 *  From sunrise to sunset takes two hours of play, the night after it one hour, with dusk and dawn inside. */
export const DAY = 7200, NIGHT = 3600, ROUND = DAY + NIGHT;
/** Sunrise and sunset of the sun in src/render/scene.ts, as hours of the day. */
export const RISE = 6.35, SET = 18.35;
/** A new game begins on a bright morning, so the first drives have daylight. */
export const START = (8.5 - RISE) * 600;

const wrap = (v: number, n: number) => ((v % n) + n) % n;
/** Hour of the day, 0 to 24. t = 0 is the first sunrise. */
export function hourAt(t: number): number { const s = wrap(t, ROUND); return s < DAY ? RISE + s / DAY * (SET - RISE) : wrap(SET + (s - DAY) / NIGHT * (24 - SET + RISE), 24); }
/** The first moment from t on that has this hour. */
export function nextHour(t: number, hour: number): number { const h = wrap(hour - RISE, 24), day = SET - RISE, s = h < day ? h / day * DAY : DAY + (h - day) / (24 - day) * NIGHT; return t + wrap(s - t, ROUND); }

/** What the profile keeps. Older saves have none and begin on the first morning. */
export interface SkyState { v: 1; /** seconds of the world clock */ t: number }
export const newSky = (): SkyState => ({ v: 1, t: START });
export function readSky(v: unknown): SkyState { const t = (v as SkyState | null)?.t; return typeof t === 'number' && Number.isFinite(t) && t >= 0 ? { v: 1, t } : newSky(); }
/** The weather of a player follows from the id of the profile, so it is the same on every device. */
export function seedOf(id: string): number { let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return h >>> 0; }
