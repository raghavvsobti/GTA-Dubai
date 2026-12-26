/** The theory test: draws a paper, marks it, times it. Pure functions. The facts behind the numbers are in docs/THEORY_TEST.md. */
import type { Text } from '../story/types';
import type { Pic } from './pictures';
import type { Source } from './sources';

export const TOPICS = ['signs', 'markings', 'priority', 'speed', 'parking', 'distance', 'weather', 'people', 'papers', 'safety', 'checks', 'roundabout', 'highway'] as const;
export type Topic = typeof TOPICS[number];
/** options[0] is the right one. The paper mixes the order. ref is a rule id of data/rules or a key of SOURCES. */
export interface Question { id: string; topic: Topic; ref: string | Source; pic?: Pic; ask: Text; options: Text[]; why: Text }
/** One question on a paper. order[i] is the option that stands at place i. */
export interface Item { id: string; order: number[] }

/** 40 marks: 35 questions and 5 hazard clips. 30 are needed. */
export const TEST = { questions: 35, clips: 5, need: 30, /** our own limit, no official page states one */ minutes: 30 };
/** The short test: ten questions, seven right. The player chooses it in place of the long one. */
export const SHORT = { questions: 10, clips: 0, need: 7, minutes: 10 };
export type Paper = 'long' | 'short';
export const RULES: Record<Paper, typeof TEST> = { long: TEST, short: SHORT };
/** A practice round passes at the same share as the long test. */
export const SHARE = TEST.need / (TEST.questions + TEST.clips);
export const QUOTA: Record<Topic, number> = { signs: 7, markings: 3, priority: 4, speed: 3, parking: 2, distance: 2, weather: 2, people: 3, papers: 2, safety: 2, checks: 1, roundabout: 2, highway: 2 };

/** Seeded random numbers from 0 to 1. */
export function random(seed: number) { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function shuffle<T>(list: readonly T[], r: () => number): T[] { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const item = (q: Question, r: () => number): Item => ({ id: q.id, order: shuffle(q.options.map((_, i) => i), r) });

/** A full paper: the quota of every topic, no question twice, topics mixed. */
export function drawPaper(bank: Question[], seed: number, quota: Record<Topic, number> = QUOTA): Item[] {
  const r = random(seed); return shuffle(TOPICS.flatMap(t => { const all = bank.filter(q => q.topic === t); if (all.length < quota[t]) throw new Error(`topic ${t} has ${all.length} questions, the paper needs ${quota[t]}`); return shuffle(all, r).slice(0, quota[t]); }), r).map(q => item(q, r));
}
/** The short paper: ten different topics, one question each. */
export function drawShort(bank: Question[], seed: number): Item[] { const r = random(seed); return shuffle(TOPICS, r).slice(0, SHORT.questions).map(t => item(shuffle(bank.filter(q => q.topic === t), r)[0], r)); }
/** A practice round of n questions, from some topics or from all. */
export function drawPractice(bank: Question[], seed: number, n: number, topics: readonly Topic[] = TOPICS): Item[] { const r = random(seed); return shuffle(bank.filter(q => topics.includes(q.topic)), r).slice(0, n).map(q => item(q, r)); }
export const drawClips = <T extends { id: string }>(clips: readonly T[], seed: number, n = TEST.clips): T[] => shuffle(clips, random(seed ^ 0x5bd1e995)).slice(0, n);

/** answers[i] is the place the player picked on question i, -1 = none. */
export const isRight = (it: Item, answer: number | undefined) => answer !== undefined && it.order[answer] === 0;
export interface TopicMark { topic: Topic; right: number; of: number }
export interface Marks { /** questions */ right: number; questions: number; /** clips */ seen: number; clips: number; /** percent of all marks */ score: number; passed: boolean; topics: TopicMark[]; /** topics below 75 percent, the worst first */ weak: Topic[]; /** places on the paper with a wrong or no answer */ wrong: number[]; missed: number[] }
/** clips holds the marks of each hazard clip, 0 to 5. The marks alone decide: 30 of 40 on the long paper, 7 of 10 on the short one. A missed clip costs its one mark and nothing more. */
export function grade(bank: Question[], paper: Item[], answers: number[], clips: number[] = [], kind: 'practice' | Paper = 'long'): Marks {
  const by = new Map(bank.map(q => [q.id, q])), tally = new Map<Topic, TopicMark>(), wrong: number[] = [];
  paper.forEach((it, i) => { const topic = by.get(it.id)!.topic, m = tally.get(topic) ?? { topic, right: 0, of: 0 }, ok = isRight(it, answers[i]); m.of++; if (ok) m.right++; else wrong.push(i); tally.set(topic, m); });
  const missed = clips.flatMap((m, i) => m > 0 ? [] : [i]), right = paper.length - wrong.length, seen = clips.length - missed.length, all = paper.length + clips.length, share = all ? (right + seen) / all : 0;
  const topics = TOPICS.flatMap(t => tally.get(t) ?? []), weak = topics.filter(t => t.right / t.of < SHARE).sort((a, b) => a.right / a.of - b.right / b.of).map(t => t.topic);
  return { right, questions: paper.length, seen, clips: clips.length, score: Math.round(share * 100), passed: kind === 'practice' ? share >= SHARE : right + seen >= RULES[kind].need, topics, weak, wrong, missed };
}

/** Presses allowed on one clip. One wrong press is forgiven, more look like guessing. */
export const PRESSES = 2;
/** Marks for a hazard clip: 5 for a press right after the hazard starts, down to 1 at the end of the window, 0 outside it. */
export function scoreHazard(from: number, to: number, presses: number[]): number {
  if (presses.length > PRESSES) return 0; const hit = presses.find(t => t >= from && t <= to); return hit === undefined ? 0 : Math.max(1, 5 - Math.floor((hit - from) / (to - from) * 5));
}

/** A clock that stands still while the page is hidden. A gap longer than a second means that the device slept or the page stopped, so it does not count. */
export class Clock {
  time = 0; private last: number | null = null;
  /** now in milliseconds. Returns the running time in seconds. */
  tick(now: number, hidden = false): number { const d = this.last === null ? 0 : now - this.last; this.last = hidden ? null : now; if (!hidden && d > 0 && d <= 1000) this.time += d / 1000; return this.time; }
}
