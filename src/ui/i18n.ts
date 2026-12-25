import type { Lang, Mission, PlacePoint } from '../game/api';
import type { RoadGraph } from '../core/graph';
import type { Phrase } from '../core/guidance';
import type en from './lang/en';

export type Key = keyof typeof en.ui;
export type Params = Record<string, string | number>;
/** Values a dictionary needs to build one spoken sentence. road is '' when the road has no name. */
export interface SayContext { m: number; road: string; exit: number; ref: string; n: number; est: boolean }
export interface Dict {
  /** the language's own name */ name: string; dir: 'ltr' | 'rtl'; locale: string; voice: string;
  /** second language on bilingual signs */ companion: string;
  ui: Record<Key, string>; say(key: string, c: SayContext): string; coach: Record<string, string>;
  /** missions, rules, cars and homes by their English wording. English needs none. */ content?: Record<string, string>;
}

/** Every file in ./lang is a language. The file name is its code. */
const files = import.meta.glob<{ default: Dict }>('./lang/*.ts', { eager: true });
const dicts = Object.fromEntries(Object.entries(files).map(([path, f]) => [path.slice(7, -3), f.default])) as Record<Lang, Dict>;

export const languages = Object.keys(dicts) as Lang[];
export const dict = (lang: Lang): Dict => dicts[lang] ?? dicts.en;

const fill = (s: string, p?: Params) => p ? s.replace(/\{(\w+)\}/g, (_, k) => String(p[k] ?? '')) : s;

export const t = (key: Key, lang: Lang, params?: Params): string => fill(dict(lang).ui[key] ?? dicts.en.ui[key] ?? key, params);

const NUM = /\d+(?:[.,]\d+)*/g, EST = ' (estimated road data)';
/** A line from the game files, a rule or the server in the player's language. English when there is no translation. */
export function tx(s: string, lang: Lang): string {
  const c = dict(lang).content; if (!c || !s) return s; if (c[s]) return c[s]; if (s.endsWith(EST)) return `${tx(s.slice(0, -EST.length), lang)} ${c[EST.trim()] ?? EST.trim()}`;
  const n: string[] = [], line = c[s.replace(NUM, m => `{${n.push(m) - 1}}`)]; return line ? line.replace(/\{(\d+)\}/g, (_, i) => n[i]) : s;
}

export const placeName = (p: PlacePoint, lang: Lang) => lang === 'ar' && p.ar || lang === 'hi' && p.hi || tx(p.name, lang);

/** Everything a mission says. Titles of trips and of daily and weekly drives come from their places. */
export function missionText(m: Mission, lang: Lang): Pick<Mission, 'title' | 'brief' | 'objectives' | 'hazards'> {
  const all = (l: string[]) => l.map(s => tx(s, lang)), stops = [m.from, ...m.via ?? [], m.to].map(p => placeName(p, lang));
  const title = m.kind === 'daily' ? t('daily_title', lang, { from: stops[0], to: stops[stops.length - 1] }) : m.kind === 'weekly' ? t('weekly_title', lang, { stops: stops.join(lang === 'ar' ? '، ' : ', ') }) : m.id === 'trip' ? placeName(m.to, lang) : tx(m.title, lang);
  return { title, brief: tx(m.brief, lang), objectives: all(m.objectives), hazards: all(m.hazards) };
}

/** One natural spoken sentence for a guidance phrase. */
export function speak(phrase: Phrase, lang: Lang, g: RoadGraph): string {
  const p = phrase.p ?? {}, road = p.named && p.road !== undefined ? g.roadName(Number(p.road), lang) : '';
  return dict(lang).say(phrase.key, { m: Number(p.m ?? 0), road, exit: Number(p.exit ?? 0), ref: String(p.ref ?? ''), n: Number(p.n ?? 1), est: !!p.est });
}

/** Instructor line for a detector, or null when there is none. */
export function coachText(id: string, lang: Lang, params?: Params): string | null {
  const s = dict(lang).coach[id] ?? dicts.en.coach[id];
  return s ? fill(s, params) : null;
}
