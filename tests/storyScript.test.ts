import { beforeAll, describe, expect, test } from 'vitest';
import type { RoadGraph } from '../src/core/graph';
import type { Lang } from '../src/game/api';
import { MISSIONS, P, PROPERTIES } from '../src/game/content';
import { SP, STORY_MISSIONS, STORY_WORDS } from '../src/game/story/missions';
import { SCRIPT } from '../src/game/story/script';
import type { Beat, Text } from '../src/game/story/types';
import ar from '../src/ui/lang/content/ar';
import hi from '../src/ui/lang/content/hi';
import { loadGraph } from './util';

const L = SCRIPT.beats, langs: Lang[] = ['en', 'ar', 'hi'], START = 6000, at = (f: (b: Beat) => boolean) => L.findIndex(f), byId = (id: string) => at(b => b.id === id);
const all = [...STORY_MISSIONS, ...MISSIONS()], mission = (id: string) => all.find(m => m.id === id);
/** Every text of a beat, with a name for the error message. */
const texts = (b: Beat): [string, Text][] => [['title', b.title], ['goal', b.goal], ...(b.t === 'card' ? [['text', b.text]] : []) as [string, Text][], ...('lines' in b && b.lines ? b.lines.map((l, i) => [`line ${i}`, l.text]) : []) as [string, Text][],
  ...(b.t === 'choice' ? [['ask', b.ask], ...b.options.flatMap(o => [[o.id, o.text], ...(o.note ? [[`${o.id} note`, o.note]] : []), ...(o.reply ?? []).map((l, i) => [`${o.id} reply ${i}`, l.text])])] : []) as [string, Text][], ...(b.t === 'drive' && b.retry ? [['retry', b.retry]] : []) as [string, Text][]];
const every = [...SCRIPT.chapters.flatMap(c => [[`chapter ${c.id}`, c.title], [`chapter ${c.id} place`, c.place]] as [string, Text][]), ...L.flatMap(b => texts(b).map(([n, t]) => [`${b.id} ${n}`, t] as [string, Text]))];
const missionLines = STORY_MISSIONS.flatMap(m => [m.title, m.brief, ...m.objectives, ...m.hazards]);
/** Words the style rules keep out of the English text. */
const BANNED = /\b(can|may|just|that|very|really|actually|certainly|probably|basically|could|maybe|imagine|unlock|discover|embark)\b/i;

describe('structure', () => {
  test('ids are unique and each chapter exists, in order', () => {
    expect(new Set(L.map(b => b.id)).size).toBe(L.length); expect(L.length).toBeGreaterThan(44); const C = SCRIPT.chapters.map(c => c.id); expect(C.length).toBe(8);
    const seen = L.map(b => C.indexOf(b.chapter)); expect(seen).not.toContain(-1); expect([...seen].sort((a, b) => a - b)).toEqual(seen); expect(new Set(seen).size).toBe(8);
  });
  test('days never go back', () => { expect(L[0].day).toBe(1); for (let i = 1; i < L.length; i++) expect(L[i].day, L[i].id).toBeGreaterThanOrEqual(L[i - 1].day); });
  test('every kind of beat is in use', () => expect([...new Set(L.map(b => b.t))].sort()).toEqual(['call', 'card', 'chat', 'choice', 'drive', 'ride', 'scene', 'theory', 'yard']));
  test('talks have a fair length and everybody who speaks in a scene stands in it', () => {
    for (const b of L) {
      if (b.t === 'scene' || b.t === 'call' || b.t === 'chat') { expect(b.lines.length, b.id).toBeGreaterThanOrEqual(3); expect(b.lines.length, b.id).toBeLessThanOrEqual(12); }
      if (b.t === 'ride' || b.t === 'drive') { const n = b.lines?.length ?? 0; expect(n, b.id).toBeGreaterThanOrEqual(2); expect(n, b.id).toBeLessThanOrEqual(6); }
      if (b.t === 'scene') for (const l of b.lines) expect(b.cast.some(c => c.who === l.who), `${b.id}: ${l.who}`).toBe(true);
      if (b.t === 'call' || b.t === 'chat') expect(b.lines.some(l => l.who === b.from), b.id).toBe(true);
      if (b.t === 'choice') { expect(b.options.length, b.id).toBeGreaterThanOrEqual(2); expect(new Set(b.options.map(o => o.id)).size).toBe(b.options.length); for (const o of b.options) if (o.home) expect(PROPERTIES.some(p => p.id === o.home), o.home).toBe(true); }
      if (b.t === 'drive') expect(b.retry, b.id).toBeTruthy();
    }
  });
});

describe('texts', () => {
  test('three languages, each in its own script, short, without em dashes', () => {
    for (const [n, t] of every) for (const l of langs) {
      const s = t[l]; expect(s?.trim(), `${n} ${l}`).toBeTruthy(); expect(s, `${n} ${l}`).not.toMatch(/[\u2013\u2014]/); if (!/retry$/.test(n)) expect(s.length, `${n} ${l}: ${s}`).toBeLessThan(140);
      if (/[a-z]{2}/i.test(t.en) && l === 'hi' && !/^[\w .]+$/.test(s)) expect(s, `${n} hi`).toMatch(/[\u0900-\u097f]/); if (l === 'ar') expect(s, `${n} ar`).toMatch(/[\u0600-\u06ff]/);
    }
  });
  test('the name of the player stands in the same lines everywhere, and nothing else is a blank', () => { for (const [n, t] of every) { const k = langs.map(l => (t[l].match(/\{\w*\}/g) ?? []).join()); expect(new Set(k).size, `${n}: ${k}`).toBe(1); expect(k[0].replaceAll('{name}', '').replaceAll(',', ''), n).toBe(''); expect(t.en.replaceAll('{name}', ''), n).not.toMatch(/[{}]/); } });
  test('English follows the style rules', () => { for (const [n, t] of every) expect(t.en.match(BANNED)?.[0], `${n}: ${t.en}`).toBeUndefined(); for (const s of missionLines) expect(s.match(BANNED)?.[0], s).toBeUndefined(); });
  test('tests say that they are not official', () => { for (const k of ['theory-test', 'yard-test']) expect(L[byId(k)].goal.en, k).toMatch(/not an official RTA test/i); expect(mission('s-road-test')!.brief).toMatch(/not an official RTA test/); expect(texts(L[byId('examiner')]).some(([, t]) => /not an official RTA test/.test(t.en))).toBe(true); });
  test('messages from an authority say that they belong to the game', () => { for (const b of L) if (b.t === 'chat' && b.from === 'system') expect(b.lines.some(l => /belongs to the game/.test(l.text.en)), b.id).toBe(true); });
});

describe('missions', () => {
  let g: RoadGraph; beforeAll(async () => { g = await loadGraph(); });
  const go = (m: (typeof all)[number]) => { const s = [m.from, ...(m.via ?? []), m.to].map(p => g.snap(p.x, p.y)!); s[0] = g.leaving(s[0], s[1]); return s.length > 2 ? g.routeVia(s) : g.route(s[0], s[1]); };
  test('ids start with s- and are new; every mission of a beat exists', () => { const old = new Set(MISSIONS().map(m => m.id)); for (const m of STORY_MISSIONS) { expect(m.id).toMatch(/^s-/); expect(old.has(m.id)).toBe(false); } expect(new Set(STORY_MISSIONS.map(m => m.id)).size).toBe(STORY_MISSIONS.length); for (const b of L) if (b.t === 'drive' || b.t === 'ride') expect(mission(b.mission), `${b.id}: ${b.mission}`).toBeTruthy(); });
  test('no story mission is left over', () => { const used = new Set(L.flatMap(b => b.t === 'drive' || b.t === 'ride' ? [b.mission] : [])); expect(STORY_MISSIONS.filter(m => !used.has(m.id)).map(m => m.id)).toEqual([]); });
  test('Arabic and Hindi for every mission text, and an Arabic name for every place', () => {
    for (const s of missionLines) for (const [l, main] of [['ar', ar], ['hi', hi]] as const) expect(STORY_WORDS[l][s] ?? (main as Record<string, string>)[s], `${l}: ${s}`).toBeTruthy();
    for (const p of Object.values(SP)) expect(p.ar, p.name).toMatch(/[\u0600-\u06ff]/); expect(Object.keys(STORY_WORDS.ar)).toEqual(Object.keys(STORY_WORDS.hi)); for (const v of Object.values(STORY_WORDS.ar)) expect(v).toMatch(/[\u0600-\u06ff]/);
  });
  test('every place lies within 120 m of a public road', () => { const pts = [...Object.values(SP), ...L.flatMap(b => b.t === 'scene' ? [b.at] : [])]; for (const p of pts) expect(g.snap(p.x, p.y)?.d ?? 999, p.name).toBeLessThan(120); });
  test('every story mission has a route of a fair length', () => { for (const m of STORY_MISSIONS) { const r = go(m); expect(r, m.id).toBeTruthy(); expect(r!.length, m.id).toBeGreaterThan(1500); expect(r!.length, m.id).toBeLessThan(15000); } });
  test('rides are short, the player only watches', () => { for (const b of L) if (b.t === 'ride') expect(go(mission(b.mission)!)!.length, b.id).toBeLessThan(6000); });
  test('the road test is a short city route', () => { const r = go(mission('s-road-test')!)!; expect(r.length).toBeGreaterThan(2500); expect(r.length).toBeLessThan(5000); });
  test('the highway lesson uses Sheikh Zayed Road', () => { const r = go(mission('s-lesson-highway')!)!; expect(r.arcs.some(a => g.roadName(a >> 1).startsWith('Sheikh Zayed Road'))).toBe(true); });
});

describe('money and papers', () => {
  test('nobody runs out of money, whatever they choose and without any mission reward', () => { let low = START, high = START; for (const b of L) { const o = b.t === 'choice' ? b.options.map(q => q.money ?? 0) : [0]; low += (b.money ?? 0) + Math.min(...o); high += (b.money ?? 0) + Math.max(...o); expect(low, b.id).toBeGreaterThanOrEqual(0); } expect(high).toBeGreaterThan(low); });
  test('each option is affordable for the poorest player at the moment of the choice', () => { let low = START; for (const b of L) { if (b.t === 'choice') for (const o of b.options) expect(low + (o.money ?? 0), `${b.id} ${o.id}`).toBeGreaterThanOrEqual(0); low += (b.money ?? 0) + (b.t === 'choice' ? Math.min(...b.options.map(o => o.money ?? 0)) : 0); } });
  test('papers come once and in order', () => expect(L.flatMap(b => b.gives ? [b.gives] : [])).toEqual(['contract', 'visa', 'eid', 'learner', 'licence', 'car']));
  test('the steps to the licence hold their order', () => {
    const one = (k: string) => { const l = L.filter(b => b.id.startsWith(k)); expect(l.length, k).toBe(1); return L.indexOf(l[0]); }, gives = (k: string) => at(b => b.gives === k);
    const steps = [gives('contract'), byId('medical'), byId('biometrics'), at(b => b.t === 'choice' && b.options.some(o => !!o.home)), gives('visa'), gives('eid'), one('file'), gives('learner'), one('eye'), one('lecture'), at(b => b.t === 'theory' && b.kind === 'practice'), at(b => b.t === 'theory' && b.kind === 'test'), at(b => b.t === 'drive'), at(b => b.t === 'yard' && !b.test), at(b => b.t === 'yard' && b.test), byId('assessment'), byId('lesson-highway'), at(b => b.t === 'drive' && b.exam === 'road'), gives('licence'), byId('burj-drive'), gives('car')];
    expect(steps).not.toContain(-1); expect([...steps].sort((a, b) => a - b)).toEqual(steps); for (const f of [(b: Beat) => b.t === 'theory' && b.kind === 'test', (b: Beat) => b.t === 'yard' && b.test, (b: Beat) => b.t === 'drive' && b.exam === 'road']) expect(L.filter(f).length).toBe(1);
  });
  test('before the licence every drive has an instructor or examiner on board', () => { const n = at(b => b.gives === 'licence'); for (const b of L.slice(0, n)) if (b.t === 'drive') expect(b.lines!.some(l => l.who === 'instructor' || l.who === 'examiner'), b.id).toBe(true); });
  test('the road test asks for 75 points, and the yard test for all five tasks', () => { const r = L.find(b => b.t === 'drive' && b.exam === 'road')!, y = L.find(b => b.t === 'yard' && b.test)!; expect(r.t === 'drive' && r.pass).toBe(75); expect(y.t === 'yard' && [...y.tasks].sort()).toEqual(['angle', 'brake', 'garage', 'hill', 'parallel']); });
});
