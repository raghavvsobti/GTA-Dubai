/** Three-way merge of player profiles. No Node imports: the game client uses this file as well.
 *  base is the last profile both sides agreed on, or null when nobody knows it.
 *  The result does not depend on the order of a and b, and earned progress never goes down. */
import type { Commute, OwnedCar, PlacePoint, Profile } from '../src/game/api';
import { carId } from '../src/core/carIds';
import { mergeRace } from '../src/game/race/merge';
import type { LifeState } from '../src/game/life';
import type { StoryState } from '../src/game/story/types';

const HISTORY = 200, RECENT = 20;
const time = (s: string | undefined) => { const t = Date.parse(s ?? ''); return Number.isNaN(t) ? 0 : t; };
const canon = (v: unknown): string => Array.isArray(v) ? `[${v.map(canon).join()}]`
  : v !== null && typeof v === 'object' ? `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${canon((v as Record<string, unknown>)[k])}`).join()}}` : JSON.stringify(v) ?? 'null';
const max = (a: number | undefined, b: number | undefined) => Math.max(a ?? 0, b ?? 0);

/** Newest string timestamp, with a stable answer when two spellings mean the same instant. */
const later = (a = '', b = '') => time(a) !== time(b) ? (time(a) > time(b) ? a : b) : a > b ? a : b;
const earlier = (a: string, b: string) => time(a) !== time(b) ? (time(a) < time(b) ? a : b) : a < b ? a : b;

function records<T>(a: Record<string, T> = {}, b: Record<string, T> = {}, pick: (x: T, y: T) => T): Record<string, T> {
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
  return Object.fromEntries(keys.map(k => [k, !Object.hasOwn(a, k) ? b[k] : !Object.hasOwn(b, k) ? a[k] : pick(a[k], b[k])]));
}
/** Items of w first, then the items only l has. */
function union<T>(w: T[] = [], l: T[] = [], key: (t: T) => string, both: (w: T, l: T) => T = x => x): T[] {
  const m = new Map<string, T>();
  for (const t of w) if (!m.has(key(t))) m.set(key(t), t);
  for (const t of new Map(l.map(t => [key(t), t] as const)).values()) { const q = m.get(key(t)); m.set(key(t), q === undefined ? t : both(q, t)); }
  return [...m.values()];
}
/** A kept pin is its spot: the newer side says the name. */
const spotKey = (p: PlacePoint) => `${Math.round(p.x)}|${Math.round(p.y)}`;
const placeKey = (p: PlacePoint) => `${p.name}|${Math.round(p.x)}|${Math.round(p.y)}`;

/** Cars have no id. The n-th car of a model on one side is the n-th on the other, up to the number both sides started with. An id of an older version counts as the car that took its place. */
function cars(base0: OwnedCar[] | null, w0: OwnedCar[] = [], l0: OwnedCar[] = []): OwnedCar[] {
  const now = (list: OwnedCar[]) => list.map(c => ({ ...c, spec: carId(c.spec) })), base = base0 && now(base0), w = now(w0), l = now(l0);
  const bySpec = (list: OwnedCar[]) => { const m = new Map<string, OwnedCar[]>(); for (const c of list) m.set(c.spec, [...m.get(c.spec) ?? [], c]); return m; };
  // Without a car at the start, the story gave the first one to both.
  const L = bySpec(l), B = base && bySpec(base), gift = base && !base.length && w[0]?.spec === l[0]?.spec ? w[0]?.spec : '', pairs = (spec: string) => B ? Math.max(B.get(spec)?.length ?? 0, spec === gift ? 1 : 0) : Infinity, seen = new Map<string, number>(), used = new Map<string, number>(), out: OwnedCar[] = [];
  for (const c of w) {
    const i = seen.get(c.spec) ?? 0, mate = i < pairs(c.spec) ? L.get(c.spec)?.[i] : undefined;
    seen.set(c.spec, i + 1);
    if (mate) { used.set(c.spec, i + 1); out.push({ ...c, odometer: max(c.odometer, mate.odometer) }); } else out.push(c);
  }
  for (const [spec, list] of L) out.push(...list.slice(used.get(spec) ?? 0));
  return out;
}

/** The side that is further in the story wins. A player who left the story on one device has left it on both. */
function story(base: StoryState | null, w: StoryState | null, l: StoryState | null): StoryState | null {
  if (!w || !l) return base ? null : w ?? l; const n = (s: StoryState) => Object.keys(s.done).length, [a, b] = n(l) > n(w) ? [l, w] : [w, l], best = (k: 'theory' | 'yard' | 'road') => ({ tries: max(a.tests[k].tries, b.tests[k].tries), best: max(a.tests[k].best, b.tests[k].best), passed: a.tests[k].passed || b.tests[k].passed });
  return { ...b, ...a, done: records(a.done, b.done, earlier), choices: { ...b.choices, ...a.choices }, tests: { theory: best('theory'), yard: best('yard'), road: best('road') } };
}

/** The rented home, its deposit and the own home belong together, so they come from one side. paid = money that both sides moved for the same thing: the months both counted, and the move of the side whose home does not stay. */
function life(base: Profile | null, w: Profile, l: Profile): { life?: LifeState; home: string | null; paid: number } {
  const a = w.life, b = l.life; if (!a || !b) return { ...(a ?? b ? { life: a ?? b } : {}), home: a || !b ? w.home ?? (b ? null : l.home) ?? null : l.home, paid: 0 };
  // Without a base the money of the newer side counts, so its months count as well.
  if (!base) return { life: { ...a, out: records(a.out, b.out, max) }, home: w.home ?? null, paid: 0 };
  const o = base.life, sum = (x = 0, y = 0, z = 0) => Math.max(x, y, x + y - z), moved = (p: Profile) => p.life!.home !== (o?.home ?? '') || (p.home ?? null) !== (base.home ?? null) || p.life!.moved !== (o?.moved ?? 0), mw = moved(w), ml = moved(l), t = ml && !mw ? l : w;
  const drives = sum(a.drives, b.drives, o?.drives), again = Object.keys(b.months).filter(k => Object.hasOwn(a.months, k) && !(o && Object.hasOwn(o.months, k))).reduce((n, k) => n + b.months[k], 0), counts = (x: Record<string, number>, y: Record<string, number>, z: Record<string, number> = {}) => Object.fromEntries([...new Set([...Object.keys(x), ...Object.keys(y)])].sort().map(k => [k, sum(x[k], y[k], z[k])]));
  return { life: { ...a, home: t.life!.home, deposit: t.life!.deposit, late: t.life!.late, moved: t.life!.moved, drives, from: Math.min(drives, Math.max(a.from, b.from)), months: records(b.months, a.months, (_, y) => y), out: counts(a.out, b.out, o?.out), seen: records(a.seen, b.seen, max) }, home: t.home ?? null, paid: again + (mw && ml ? b.moved - (o?.moved ?? 0) : 0) };
}

/** Fields this file has no own rule for, such as sets a later version adds: a list of ids or a record of dates keeps what both sides have. */
const KNOWN = new Set(['id', 'name', 'created', 'updated', 'rev', 'xp', 'level', 'money', 'cars', 'activeCar', 'properties', 'home', 'commutes', 'saved', 'recent', 'history', 'achievements', 'skills', 'districts', 'roads', 'streak', 'missionsDone', 'distance', 'discovered', 'lastRentDay', 'story', 'life', 'play', 'sky']);
function others(w: object, l: object): object {
  const out: Record<string, unknown> = {}, words = (v: unknown): v is string[] => Array.isArray(v) && v.every(t => typeof t === 'string'), dates = (v: unknown): v is Record<string, string> => v !== null && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every(t => typeof t === 'string');
  for (const [k, a] of Object.entries(w)) { const b = (l as Record<string, unknown>)[k]; if (KNOWN.has(k) || b === undefined) continue; if (words(a) && words(b)) out[k] = union(a, b, String); else if (dates(a) && dates(b)) out[k] = records(a, b, earlier); }
  return out;
}

/** Money of a finished story step, with the answer the player gave there. */
export type Pay = (beat: string, choice?: string) => number;
/** With pay, a step that both sides finished since base counts its money once. */
export function mergeProfiles(base: Profile | null, a: Profile, b: Profile, pay: Pay = () => 0): Profile {
  const ca = canon(a), cb = canon(b);
  if (ca === cb) return a;
  const aWins = time(a.updated) !== time(b.updated) ? time(a.updated) > time(b.updated) : ca > cb;
  const [w, l] = aWins ? [a, b] : [b, a];
  const commute = (x: Commute, y: Commute): Commute => ({ ...x, runs: max(x.runs, y.runs), familiarity: max(x.familiarity, y.familiarity), best: max(x.best, y.best) });
  const twice = Object.keys(w.story?.done ?? {}).filter(k => l.story?.done[k] && !base?.story?.done[k]).reduce((n, k) => n + pay(k, l.story!.choices[k]), 0);
  const home = life(base, w, l);
  return {
    ...l, ...w, ...others(w, l), ...(home.life ? { life: home.life } : {}), ...(w.play || l.play ? { play: { v: 1 as const, best: records(w.play?.best, l.play?.best, max), cards: !!w.play?.cards || !!l.play?.cards, ...(w.play?.lap || l.play?.lap ? { lap: !w.play?.lap || l.play?.lap && l.play.lap.time < w.play.lap.time ? l.play!.lap : w.play.lap } : {}) } } : {}), ...(w.race || l.race ? { race: mergeRace(w.race, l.race) } : {}), ...(w.sky || l.sky ? { sky: (l.sky?.t ?? -1) > (w.sky?.t ?? -1) ? l.sky : w.sky } : {}),
    created: earlier(a.created, b.created), updated: later(a.updated, b.updated), rev: max(a.rev, b.rev),
    xp: max(a.xp, b.xp), level: max(a.level, b.level), distance: max(a.distance, b.distance),
    // Both sides spent and earned from the same starting balance.
    money: base ? Math.max(0, a.money + b.money - base.money - twice - home.paid) : w.money,
    cars: cars(base && (base.cars ?? []), w.cars, l.cars), activeCar: w.activeCar,
    properties: union(w.properties, l.properties, String), home: home.home,
    commutes: union(w.commutes, l.commutes, c => c.id, commute), saved: union(w.saved, l.saved, spotKey), recent: union(w.recent, l.recent, placeKey).slice(0, RECENT),
    history: union(w.history, l.history, h => h.id).sort((x, y) => time(y.date) - time(x.date) || (x.id < y.id ? 1 : x.id > y.id ? -1 : 0)).slice(0, HISTORY),
    achievements: records(a.achievements, b.achievements, earlier), missionsDone: records(a.missionsDone, b.missionsDone, max),
    districts: records(a.districts, b.districts, max), roads: records(a.roads, b.roads, max),
    streak: { days: max(a.streak?.days, b.streak?.days), last: later(a.streak?.last, b.streak?.last) },
    discovered: union(w.discovered, l.discovered, String), lastRentDay: later(a.lastRentDay, b.lastRentDay), story: story(base?.story ?? null, w.story ?? null, l.story ?? null),
  };
}
