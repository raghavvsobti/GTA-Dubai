import type { Lang } from '../api';
import type { Maneuver, Phrase } from '../../core/guidance';
import type { NameRow, RoadGraph } from '../../core/graph';
import { dict, speak } from '../../ui/i18n';

/** Distances that have a recorded clip, in metres. A spoken distance is the nearest of them: the screen keeps the exact one. */
export const DISTANCES = [50, 100, 150, 200, 300, 400, 500, 600, 800, 1000, 1500, 2000];
/** The nearest spoken distance. Halfway between two, the shorter one: early is better than late. */
export const spokenDist = (m: number) => DISTANCES.reduce((a, b) => Math.abs(b - m) < Math.abs(a - m) ? b : a);

/** The name of a road as the game shows it in a language. The same rule as RoadGraph.roadName, for the rows of names.json. */
export const rowName = (r: NameRow, lang: Lang) => (lang === 'ar' ? r[1] || r[0] : r[0] || r[1]) || r[2];
/** The words of the clip that names a road after a turn. Hindi says the name alone, as it stands on the sign. */
export const roadLine = (name: string, lang: Lang) => lang === 'en' ? `Onto ${name}.` : lang === 'ar' ? `إلى ${name}.` : name;

export interface NavLines {
  /** Texts of the clips, played one after the other: the instruction without a street, then the street if the turn has one. */ clips: string[];
  /** The whole sentence with the exact distance, the street and the number of the exit, as the screen and the voice of the device have it. */ full: string;
  /** false = the clips leave out a word that matters: the number of an exit. */ whole: boolean;
}
/** What the navigation says for a phrase of the guidance. The instruction and the street are two clips, because no list of whole sentences can hold every street. */
export function navLines(phrase: Phrase, lang: Lang, g: RoadGraph): NavLines {
  const p = phrase.p ?? {}, key = phrase.key, turn = key.startsWith('in_') || key.startsWith('now_'), m = Number(p.m ?? 0);
  const main = dict(lang).say(key, { m: key.startsWith('in_') || key === 'arrive_soon' ? spokenDist(m) : m, road: '', exit: Number(p.exit ?? 0), ref: '', n: Number(p.n ?? 1), est: !!p.est });
  const road = turn && !key.endsWith('_uturn') && p.named && p.road !== undefined ? g.roadName(Number(p.road), lang) : '';
  return { clips: road ? [main, roadLine(road, lang)] : [main], full: speak(phrase, lang, g), whole: !(turn && key.includes('exit_') && p.ref) };
}

export type Turn = Maneuver | null | undefined;
/** The clips that the next turns need soon: what is said at the turn, and its street. The game fetches them when a turn comes up, so a street name is loaded only for the route that is driven. */
export function aheadLines(turns: Turn[], lang: Lang, g: RoadGraph): string[] {
  const out: string[] = [];
  for (const m of turns) if (m && m.kind !== 'straight' && m.kind !== 'arrive' && m.kind !== 'merge') out.push(...navLines({ key: 'now_' + m.kind, p: { m: 0, road: m.road, exit: m.exitNo, ref: m.ref, named: g.roadName(m.road) ? 1 : 0 } }, lang, g).clips);
  return out;
}
