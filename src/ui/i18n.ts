import type { Lang } from '../game/api';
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
}

/** Every file in ./lang is a language. The file name is its code. */
const files = import.meta.glob<{ default: Dict }>('./lang/*.ts', { eager: true });
const dicts = Object.fromEntries(Object.entries(files).map(([path, f]) => [path.slice(7, -3), f.default])) as Record<Lang, Dict>;

export const languages = Object.keys(dicts) as Lang[];
export const dict = (lang: Lang): Dict => dicts[lang] ?? dicts.en;

const fill = (s: string, p?: Params) => p ? s.replace(/\{(\w+)\}/g, (_, k) => String(p[k] ?? '')) : s;

export const t = (key: Key, lang: Lang, params?: Params): string => fill(dict(lang).ui[key] ?? dicts.en.ui[key] ?? key, params);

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
