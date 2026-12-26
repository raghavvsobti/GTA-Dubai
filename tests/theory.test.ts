import { describe, expect, test } from 'vitest';
import type { Text } from '../src/game/story/types';
import { actorAt, CLIPS, egoAt, inSpan, LANE, SIZE, type Clip } from '../src/game/theory/clips';
import { describe as inWords } from '../src/game/theory/describe';
import { Clock, drawClips, drawPaper, drawPractice, drawShort, grade, isRight, QUOTA, scoreHazard, TEST, TOPICS } from '../src/game/theory/engine';
import { QUESTIONS } from '../src/game/theory/questions';
import { levelOf, sourceOf } from '../src/game/theory/sources';
import { STRINGS } from '../src/ui/screens/Theory';
import { SIGNS } from '../src/ui/signs/Sign';

const LANGS = ['en', 'ar', 'hi'] as const, SCRIPT = { en: /[a-z]/i, ar: /[\u0600-\u06ff]/, hi: /[\u0900-\u097f]/ };
const BANNED = /\b(can|may|just|that|very|really|actually|certainly|probably|basically|could|maybe|imagine|unlock|discover|embark)\b/i;
/** Problems of one text in three languages. Numbers and units need no translation. */
const faults = (id: string, t: Text) => LANGS.flatMap(l => { const s = t[l] ?? '', out: string[] = []; if (!s.trim()) out.push(`${id} ${l}: empty`); else if (!SCRIPT[l].test(s) && !/^[\d\s.,]*(AED|km\/h|m|s)?[\d\s.,]*$/.test(s)) out.push(`${id} ${l}: wrong script: ${s}`); if (/[\u2013\u2014]/.test(s)) out.push(`${id} ${l}: dash`); if (/\p{Extended_Pictographic}/u.test(s)) out.push(`${id} ${l}: emoji`); return out; }).concat(BANNED.test(t.en) ? [`${id}: ${t.en}`] : []);
const holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join();

describe('question bank', () => {
  test('has at least 120 questions with unique ids', () => { expect(QUESTIONS.length).toBeGreaterThanOrEqual(120); expect(new Set(QUESTIONS.map(q => q.id)).size).toBe(QUESTIONS.length); for (const l of LANGS) expect(new Set(QUESTIONS.map(q => q.ask[l] + JSON.stringify(q.pic ?? ''))).size).toBe(QUESTIONS.length); });
  test('is complete and clean in three languages', () => expect(QUESTIONS.flatMap(q => [q.ask, ...q.options, q.why].flatMap(t => faults(q.id, t)))).toEqual([]));
  test('offers 3 or 4 different options, so only one is right', () => { for (const q of QUESTIONS) { expect([3, 4], q.id).toContain(q.options.length); for (const l of LANGS) expect(new Set(q.options.map(o => o[l].trim())).size, `${q.id} ${l}`).toBe(q.options.length); } });
  test('names a source for every answer and uses no unverified rule', () => { for (const q of QUESTIONS) { const s = sourceOf(q.ref); expect(s, q.id).toBeTruthy(); expect(s!.url, q.id).toMatch(/^https:\/\//); expect(levelOf(q.ref), `${q.id} ${q.ref}`).toMatch(/^verified_/); } });
  test('shows only signs we have drawn, and describes every picture', () => { expect(SIGNS.length).toBeGreaterThanOrEqual(30); for (const q of QUESTIONS) if (q.pic) { if (q.pic.t === 'sign') expect(SIGNS, q.id).toContain(q.pic.id); for (const l of LANGS) expect(inWords(q.pic, l), `${q.id} ${l}`).toMatch(SCRIPT[l]); } });
  test('has enough questions for two different papers per topic', () => { for (const t of TOPICS) expect(QUESTIONS.filter(q => q.topic === t).length, t).toBeGreaterThanOrEqual(QUOTA[t] * 2); });
});

/** Letters without the marks above and below them, close to what a reader sees. */
const width = (s: string) => [...s].filter(c => !/\p{M}/u.test(c)).length;
/** Share of right answers as long as the longest option, and as short as the shortest. A tie counts. options[0] is right. */
const tell = (sets: Text[][], l: typeof LANGS[number]) => { const n = sets.map(o => o.map(t => width(t[l]))), part = (f: (r: number, w: number[]) => boolean) => n.filter(([r, ...w]) => f(r, w)).length / n.length; return { longest: part((r, w) => r >= Math.max(...w)), shortest: part((r, w) => r <= Math.min(...w)) }; };
test.each(LANGS)('the length of an option does not give the right answer away: %s', l => {
  const q = tell(QUESTIONS.map(x => x.options), l), c = tell(CLIPS.map(x => x.ask), l);
  expect(q.longest).toBeLessThanOrEqual(.35); expect(q.shortest).toBeGreaterThanOrEqual(.2); expect(q.shortest).toBeLessThanOrEqual(.45); expect(c.longest).toBeLessThanOrEqual(.35);
});

describe('texts of the screen', () => {
  test('are complete and clean, with the same blanks', () => { for (const [k, [en, ar, hi]] of Object.entries(STRINGS)) { expect(faults(k, { en, ar, hi })).toEqual([]); expect(holes(ar), k).toBe(holes(en)); expect(holes(hi), k).toBe(holes(en)); } });
  test('say what this test is', () => expect(STRINGS.official[0]).toMatch(/practice test of this game.*not an official RTA test/));
});

describe('paper', () => {
  test('meets the quota and never repeats a question', () => { expect(Object.values(QUOTA).reduce((a, b) => a + b)).toBe(TEST.questions); for (let s = 0; s < 200; s++) { const p = drawPaper(QUESTIONS, s); expect(new Set(p.map(i => i.id)).size).toBe(TEST.questions); for (const t of TOPICS) expect(p.filter(i => QUESTIONS.find(q => q.id === i.id)!.topic === t).length).toBe(QUOTA[t]); } });
  test('is the same for the same seed and different for another', () => { expect(drawPaper(QUESTIONS, 7)).toEqual(drawPaper(QUESTIONS, 7)); expect(drawPaper(QUESTIONS, 7)).not.toEqual(drawPaper(QUESTIONS, 8)); });
  test('spreads the right answer over all places', () => { const n = [0, 0, 0, 0]; for (let s = 0; s < 100; s++) for (const i of drawPaper(QUESTIONS, s)) { n[i.order.indexOf(0)]++; expect([...i.order].sort()).toEqual(i.order.map((_, k) => k)); } expect(Math.min(...n.slice(0, 3)) / Math.max(...n)).toBeGreaterThan(.8); });
  test('says so when a topic is too small', () => expect(() => drawPaper(QUESTIONS.filter(q => q.topic !== 'signs'), 1)).toThrow(/signs/));
  test('practice keeps to its topics', () => { const p = drawPractice(QUESTIONS, 3, 10, ['speed', 'parking']); expect(p.length).toBe(10); for (const i of p) expect(['speed', 'parking']).toContain(QUESTIONS.find(q => q.id === i.id)!.topic); });
  test('draws different clips', () => { const c = drawClips(CLIPS, 5); expect(new Set(c.map(x => x.id)).size).toBe(TEST.clips); });
});

describe('marks', () => {
  const paper = drawPaper(QUESTIONS, 11), right = paper.map(i => i.order.indexOf(0)), miss = (n: number) => right.map((a, i) => i < n ? (a + 1) % paper[i].order.length : a);
  test('everything right gives 100', () => expect(grade(QUESTIONS, paper, right, [5, 4, 3, 2, 1])).toMatchObject({ right: 35, seen: 5, score: 100, passed: true, wrong: [], missed: [], weak: [] }));
  test('30 of 40 passes, 29 fails', () => { expect(grade(QUESTIONS, paper, miss(10), [1, 1, 1, 1, 1])).toMatchObject({ right: 25, score: 75, passed: true }); expect(grade(QUESTIONS, paper, miss(11), [5, 5, 5, 5, 5]).passed).toBe(false); });
  test('32 of 35 questions right passes, whatever happens in the clips', () => { expect(grade(QUESTIONS, paper, miss(3), [0, 0, 0, 0, 0])).toMatchObject({ right: 32, seen: 0, passed: true }); expect(grade(QUESTIONS, paper, right, [5, 5, 0, 5, 5])).toMatchObject({ passed: true, missed: [2] }); });
  test('the short test: 7 of 10 passes, 6 fails', () => { const p = drawShort(QUESTIONS, 4), a = p.map(i => i.order.indexOf(0)), w = (n: number) => a.map((x, i) => i < n ? -1 : x); expect(p.length).toBe(10); expect(grade(QUESTIONS, p, w(3), [], 'short')).toMatchObject({ right: 7, score: 70, passed: true }); expect(grade(QUESTIONS, p, w(4), [], 'short').passed).toBe(false); });
  test('the short test draws ten topics and changes with the seed', () => { for (let s = 0; s < 50; s++) { const p = drawShort(QUESTIONS, s); expect(new Set(p.map(i => QUESTIONS.find(q => q.id === i.id)!.topic)).size).toBe(10); } expect(drawShort(QUESTIONS, 1)).not.toEqual(drawShort(QUESTIONS, 2)); });
  test('practice passes at 75 percent without clips', () => { const p = drawPractice(QUESTIONS, 2, 8), a = p.map(i => i.order.indexOf(0)); a[0] = a[1] = -1; expect(grade(QUESTIONS, p, a, [], 'practice')).toMatchObject({ score: 75, passed: true, wrong: [0, 1] }); a[2] = -1; expect(grade(QUESTIONS, p, a, [], 'practice').passed).toBe(false); });
  test('no answer counts as wrong', () => { expect(isRight(paper[0], undefined)).toBe(false); expect(grade(QUESTIONS, paper, []).right).toBe(0); expect(grade(QUESTIONS, [], []).score).toBe(0); });
  test('weak topics come worst first', () => { const at = (t: string) => paper.map((p, i) => QUESTIONS.find(q => q.id === p.id)!.topic === t ? i : -1).filter(i => i >= 0), a = [...right]; for (const i of at('speed')) a[i] = -1; a[at('priority')[0]] = -1; a[at('priority')[1]] = -1; expect(grade(QUESTIONS, paper, a).weak).toEqual(['speed', 'priority']); });
});

describe('hazard marks', () => {
  test('fall with the reaction time', () => expect([6, 6.7, 7.5, 8.3, 9.1, 10].map(t => scoreHazard(6, 10, [t]))).toEqual([5, 5, 4, 3, 2, 1]));
  test('are zero outside the window or without a press', () => { expect(scoreHazard(6, 10, [5.99])).toBe(0); expect(scoreHazard(6, 10, [10.01])).toBe(0); expect(scoreHazard(6, 10, [])).toBe(0); });
  test('forgive one wrong press, not a guesser', () => { expect(scoreHazard(6, 10, [2, 6.1])).toBe(5); expect(scoreHazard(6, 10, [2, 4, 6.1])).toBe(0); expect(scoreHazard(6, 10, Array.from({ length: 24 }, (_, i) => i / 2))).toBe(0); });
});

test('the clock stands still while the page is hidden or the device sleeps', () => {
  const c = new Clock(); c.tick(0); c.tick(500); expect(c.tick(1000)).toBeCloseTo(1); c.tick(1100, true); c.tick(60000, true); expect(c.tick(61000)).toBeCloseTo(1); expect(c.tick(61500)).toBeCloseTo(1.5); expect(c.tick(200000)).toBeCloseTo(1.5); expect(c.tick(200250)).toBeCloseTo(1.75);
});

describe('hazard clips', () => {
  const reach = (c: Clip) => Array.from({ length: Math.round(c.length * 20) + 1 }, (_, i) => i / 20);
  test('there are at least 12 with unique ids', () => { expect(CLIPS.length).toBeGreaterThanOrEqual(12); expect(new Set(CLIPS.map(c => c.id)).size).toBe(CLIPS.length); });
  test('carry their texts and a version in words', () => { for (const c of CLIPS) { expect([c.hazard, c.why, c.says, ...c.ask].flatMap(t => faults(c.id, t))).toEqual([]); expect(c.ask.length).toBe(3); for (const l of LANGS) expect(new Set(c.ask.map(a => a[l])).size).toBe(3); } });
  test('leave time before the hazard and room to react', () => { for (const c of CLIPS) { expect(c.from, c.id).toBeGreaterThanOrEqual(4); expect(c.to - c.from, c.id).toBeGreaterThanOrEqual(2.5); expect(c.length, c.id).toBeGreaterThan(c.to + 1); expect(c.length, c.id).toBeLessThanOrEqual(15); } });
  test('move through finite places in the right order of time', () => { for (const c of CLIPS) { for (const a of c.actors) for (let i = 1; i < a.path.length; i++) expect(a.path[i][0], `${c.id} ${a.k}`).toBeGreaterThan(a.path[i - 1][0]); let z = -1; for (const t of reach(c)) { const e = egoAt(c, t); expect(Number.isFinite(e.z) && e.z >= z - 1e-9 && e.v >= 0, `${c.id} ${t}`).toBe(true); z = e.z; for (const a of c.actors) expect(Object.values(actorAt(a, t)).every(v => typeof v === 'boolean' || Number.isFinite(v)), c.id).toBe(true); } } });
  test('never end in a crash: our car touches nothing', () => {
    const hits = new Set<string>(); for (const c of CLIPS) for (const t of reach(c)) { const z = egoAt(c, t).z; for (const a of c.actors) { const s = SIZE[a.k]; if (!s || (a.k === 'ball' || a.k === 'load') && t < (a.k === 'load' ? a.path[1][0] : a.path[0][0])) continue; const p = actorAt(a, t), r = p.h * Math.PI / 180, l = Math.abs(Math.cos(r)) * s[0] + Math.abs(Math.sin(r)) * s[1], w = Math.abs(Math.sin(r)) * s[0] + Math.abs(Math.cos(r)) * s[1]; if (Math.abs(p.x) < w + .9 && p.z + l > z - 3 && p.z - l < z + 1.2) hits.add(`${c.id} ${a.k} at ${t}`); } } expect([...hits]).toEqual([]);
  });
  test('keep traffic on the right side of the road', () => { for (const c of CLIPS) for (const a of c.actors) if (a.path.length > 1 && a.path[a.path.length - 1][2] < a.path[0][2] - 5 && a.path[0][3] === 180) expect(actorAt(a, 0).x, `${c.id} ${a.k}`).toBeLessThanOrEqual(-(c.own + .5) * LANE); });
  test('know their spans', () => { expect(inSpan([2, 3], 2)).toBe(true); expect(inSpan([2, 3], 3)).toBe(false); expect(inSpan(undefined, 1)).toBe(false); });
});
