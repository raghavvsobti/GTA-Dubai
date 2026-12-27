import { beforeAll, describe, expect, test } from 'vitest';
import type { RoadGraph } from '../src/core/graph';
import type { Lang, Profile } from '../src/game/api';
import { CARS, MISSIONS } from '../src/game/content';
import { depositFor, homeOf, housed, newLife, payMonth, RENTS } from '../src/game/life';
import { newProfile } from '../src/game/save';
import { AHEAD, newStory, RIDE, rideTime, Story } from '../src/game/story/engine';
import { SP, STORY_MISSIONS, STORY_WORDS } from '../src/game/story/missions';
import { SCRIPT } from '../src/game/story/script';
import { LOOK, type Beat, type Line, type StoryState, type Text } from '../src/game/story/types';
import ar from '../src/ui/lang/content/ar';
import hi from '../src/ui/lang/content/hi';
import { loadGraph } from './util';

const L = SCRIPT.beats, isAhead = (b: Beat) => b.t === 'drive' && !!b.ahead, langs: Lang[] = ['en', 'ar', 'hi'], START = 6000, at = (f: (b: Beat) => boolean) => L.findIndex(f), byId = (id: string) => at(b => b.id === id);
const all = [...STORY_MISSIONS, ...MISSIONS()], mission = (id: string) => all.find(m => m.id === id);
/** Every text of a beat, with a name for the error message. */
const texts = (b: Beat): [string, Text][] => [['title', b.title], ['goal', b.goal], ...(b.t === 'card' ? [['text', b.text]] : []) as [string, Text][], ...('lines' in b && b.lines ? b.lines.map((l, i) => [`line ${i}`, l.text]) : []) as [string, Text][],
  ...(b.t === 'choice' ? [['ask', b.ask], ...b.options.flatMap(o => [[o.id, o.text], ...(o.note ? [[`${o.id} note`, o.note]] : []), ...(o.reply ?? []).map((l, i) => [`${o.id} reply ${i}`, l.text])])] : []) as [string, Text][], ...(b.t === 'task' ? b.steps.flatMap((q, i) => [[`step ${i}`, q.text], ...(q.say ? [[`step ${i} say`, q.say.text]] : []), ...(q.after ? [[`step ${i} after`, q.after.text]] : [])]) : []) as [string, Text][], ...(b.t === 'drive' && b.retry ? [['retry', b.retry]] : []) as [string, Text][], ...(b.t === 'drive' && b.stop ? [['stop hint', b.stop.hint], ['stop done', b.stop.done]] : []) as [string, Text][]];
const every = [...SCRIPT.chapters.flatMap(c => [[`chapter ${c.id}`, c.title], [`chapter ${c.id} place`, c.place]] as [string, Text][]), ...L.flatMap(b => texts(b).map(([n, t]) => [`${b.id} ${n}`, t] as [string, Text]))];
const missionLines = STORY_MISSIONS.flatMap(m => [m.title, m.brief, ...m.objectives, ...m.hazards]);
/** Words the style rules keep out of the English text. */
const BANNED = /\b(can|may|just|that|very|really|actually|certainly|probably|basically|could|maybe|imagine|unlock|discover|embark)\b/i;

describe('structure', () => {
  test('ids are unique and each chapter exists, in order', () => {
    expect(new Set(L.map(b => b.id)).size).toBe(L.length); expect(L.length).toBeGreaterThan(44); expect(L.length).toBeLessThanOrEqual(60); const C = SCRIPT.chapters.map(c => c.id); expect(C.length).toBe(8);
    const seen = L.map(b => C.indexOf(b.chapter)); expect(seen).not.toContain(-1); expect([...seen].sort((a, b) => a - b)).toEqual(seen); expect(new Set(seen).size).toBe(8);
  });
  test('days never go back, and the look ahead lies behind the licence and the car', () => { const D = L.filter(b => !isAhead(b)); expect(D[0].day).toBe(1); for (let i = 1; i < D.length; i++) expect(D[i].day, D[i].id).toBeGreaterThanOrEqual(D[i - 1].day); for (const b of L.filter(isAhead)) for (const k of ['licence', 'car']) expect(b.day).toBeGreaterThan(L.find(q => q.gives === k)!.day); });
  test('every kind of beat is in use', () => expect([...new Set(L.map(b => b.t))].sort()).toEqual(['call', 'card', 'chat', 'choice', 'drive', 'ride', 'scene', 'task', 'theory', 'yard']));
  test('talks have a fair length and everybody who speaks in a scene stands in it', () => {
    for (const b of L) {
      // The faster script: a talk has at most four lines (it was 3 to 12), a drive or a ride two to four (it was 2 to 6).
      if (b.t === 'scene' || b.t === 'call' || b.t === 'chat') { expect(b.lines.length, b.id).toBeGreaterThanOrEqual(1); expect(b.lines.length, b.id).toBeLessThanOrEqual(4); }
      if (b.t === 'ride' || b.t === 'drive') { const n = b.lines?.length ?? 0; expect(n, b.id).toBeGreaterThanOrEqual(2); expect(n, b.id).toBeLessThanOrEqual(4); }
      if (b.t === 'choice') for (const o of b.options) expect(o.reply?.length ?? 0, `${b.id} ${o.id}`).toBeLessThanOrEqual(1);
      if (b.t === 'yard') expect(b.lines?.length ?? 0, b.id).toBeLessThanOrEqual(3);
      if (b.t === 'scene') for (const l of b.lines) expect(b.cast.some(c => c.who === l.who), `${b.id}: ${l.who}`).toBe(true);
      if (b.t === 'task') { expect(b.steps.length, b.id).toBeGreaterThanOrEqual(1); /* medical test, X-ray and fingerprints are one step each, tests/pace.test.ts */ expect(b.steps.length, b.id).toBeLessThanOrEqual(6); expect(b.room ?? b.live, b.id).toBeTruthy(); for (const q of b.steps) { if (q.do === 'hold') expect(q.sec, `${b.id} ${q.id}`).toBeGreaterThan(0); for (const l of [q.say, q.after].filter((l): l is Line => !!l)) expect(b.cast.some(c => c.who === l.who), `${b.id}: ${l.who}`).toBe(true); } }
      if (b.when) { const c = L.find(q => q.id === b.when!.choice); expect(L.indexOf(c!), b.id).toBeLessThan(L.indexOf(b)); for (const o of b.when.is) expect(c?.t === 'choice' && c.options.some(q => q.id === o), `${b.id} ${o}`).toBe(true); }
      if (b.t === 'call' || b.t === 'chat') expect(b.lines.some(l => l.who === b.from), b.id).toBe(true);
      if (b.t === 'choice') { expect(b.options.length, b.id).toBeGreaterThanOrEqual(2); expect(new Set(b.options.map(o => o.id)).size).toBe(b.options.length); for (const o of b.options) if (o.home) { const h = RENTS.find(q => q.id === o.home)!; expect(h, o.home).toBeTruthy(); expect(o.money, `${o.home}: first month and deposit`).toBe(-h.rent - depositFor(h)); for (const n of [h.rent, depositFor(h)]) expect(o.note!.en).toContain(n.toLocaleString('en')); } }
      if (b.t === 'drive') expect(b.retry, b.id).toBeTruthy();
    }
  });
});

describe('texts', () => {
  test('three languages, each in its own script, short, without em dashes', () => {
    for (const [n, t] of every) for (const l of langs) {
      const s = t[l]; expect(s?.trim(), `${n} ${l}`).toBeTruthy(); expect(s, `${n} ${l}`).not.toMatch(/[\u2013\u2014]/); expect(s.length, `${n} ${l}: ${s}`).toBeLessThanOrEqual(l === 'en' ? (/ note$/.test(n) ? 95 : 90) : 120); /* it was 140 */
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
  test('every place lies within 120 m of a public road', () => { const pts = [...Object.values(SP), ...L.flatMap(b => b.t === 'scene' || b.t === 'task' ? [b.at] : [])]; for (const p of pts) expect(g.snap(p.x, p.y)?.d ?? 999, p.name).toBeLessThan(120); });
  test('every story mission has a route of a fair length. The stretch over the sand has none: it starts where a road ends and leads off the roads', () => { const sand = L.flatMap(b => b.t === 'drive' && b.sand ? [b.mission] : []); expect(sand).toEqual(['s-safari-sand']); for (const m of STORY_MISSIONS) { if (sand.includes(m.id)) { expect(m.to, m.id).toBe(m.from); expect(m.reward, m.id).toBe(0); expect(g.snap(m.from.x, m.from.y)!.d, m.id).toBeLessThan(30); continue; } const r = go(m); expect(r, m.id).toBeTruthy(); expect(r!.length, m.id).toBeGreaterThan(1500); expect(r!.length, m.id).toBeLessThan(15000); } });
  test('rides are short, the player only watches', () => { for (const b of L) if (b.t === 'ride') expect(go(mission(b.mission)!)!.length, b.id).toBeLessThan(6000); });
  test('the road test is a short city route', () => { const r = go(mission('s-road-test')!)!; expect(r.length).toBeGreaterThan(2000); expect(r.length).toBeLessThan(5000); /* it was 2500: every drive of the story is shorter now */ });
  test('the highway lesson uses Sheikh Zayed Road', () => { const r = go(mission('s-lesson-highway')!)!; expect(r.arcs.some(a => g.roadName(a >> 1).startsWith('Sheikh Zayed Road'))).toBe(true); });
});

describe('money and papers', () => {
  /** Plays every mix of answers with the real rules of src/game/life.ts and no reward from any drive. */
  const paths = () => {
    type Run = { p: Profile; name: string; at: Record<string, number> }; let runs: Run[] = [{ p: { ...newProfile('A'), money: START, properties: [], home: null, cars: [], life: newLife(-1), story: newStory(SCRIPT, LOOK) }, name: '', at: {} }];
    const pay = (p: Profile, n: number, id: string): Profile => { expect(p.money + n, id).toBeGreaterThanOrEqual(0); return { ...p, money: p.money + n }; };
    for (const b of L) runs = runs.flatMap(r => {
      if (b.when && !b.when.is.includes(r.p.story!.choices[b.when.choice])) return [r]; const s = r.p.story!, base: Profile = { ...r.p, story: { ...s, done: { ...s.done, [b.id]: 'x' } }, cars: b.gives === 'car' ? [{ spec: 'x', colour: '', odometer: 0, damage: 0 }] : r.p.cars };
      const end = (p: Profile, name: string): Run => { let q = pay(p, b.money ?? 0, `${name} ${b.id}`); if (b.month) { q = payMonth(q, b.month === true ? b.id : b.month); expect(q.life!.late, `${name} ${b.id}`).toBe(0); } return { p: q, name, at: { ...r.at, [b.id]: q.money } }; };
      return b.t !== 'choice' ? [end(base, r.name)] : b.options.map(o => { const name = `${r.name} ${o.id}`; let p = pay({ ...base, story: { ...base.story!, choices: { ...s.choices, [b.id]: o.id } } }, o.money ?? 0, `${name} ${b.id}`); if (o.home) p = housed(p, o.home); return end(p, name); });
    });
    return runs;
  };
  test('nobody runs out of money, whatever they choose and without any mission reward', () => { const all = paths(); expect(all.length).toBeGreaterThan(50); const low = Math.min(...all.flatMap(r => Object.values(r.at))), end = all.map(r => r.p.money); expect(low).toBeGreaterThan(500); expect(Math.min(...end)).toBeGreaterThan(5000); for (const r of all) expect(homeOf(r.p.life!.home)!.step, r.name).toBe(2); });
  test('the amounts in the texts fit the account', () => { for (const r of paths()) for (const k of ['visa', 'half-way']) { const m = r.p.life!.months[k]; expect(m, `${r.name} ${k}`).toBeGreaterThan(5000); expect(m).toBeLessThan(6000); } expect(texts(L[byId('raise')]).some(([, t]) => /10,000/.test(t.en) && /3,000/.test(t.en))).toBe(true); });
  test('the first home is a partition, and the way out of it is a studio', () => { const o = (k: string) => { const b = L[byId(k)]; return b.t === 'choice' ? b.options.map(q => homeOf(q.home!)!.step) : []; }; expect(o('first-home')).toEqual([1, 1, 1]); expect(o('first-studio')).toEqual([2, 2]); const notice = at(b => b.t === 'drive' && !!b.lines?.some(l => l.who === 'flatmate' && /no permit/.test(l.text.en))); expect(notice).toBeGreaterThan(at(b => b.gives === 'car')); expect(byId('first-studio')).toBeGreaterThan(notice); /* Joel tells it on the phone now, it was the scene flat-check */ });
  test('before the club the zero rule stands with its fine, and no text sells alcohol', () => { const i = byId('club-way'); expect(i).toBeGreaterThan(-1); expect(i).toBeLessThan(byId('club-drive')); expect(i).toBeLessThan(byId('club-night')); const t = texts(L[i]).map(q => q[1].en).join(' '); /* the rule stands in the question itself now, it was the chat club-plan */ expect(t).toMatch(/limit is zero/); expect(t).toMatch(/20,000 to 100,000/); for (const [n, q] of every) expect(q.en, n).not.toMatch(/\b(beer|wine|vodka|whisky|cocktail|drunk)\b/i); });
  test('papers come once and in order', () => expect(L.flatMap(b => b.gives ? [b.gives] : [])).toEqual(['contract', 'visa', 'eid', 'learner', 'licence', 'car']));
  test('the steps to the licence hold their order', () => {
    const one = (k: string) => { const l = L.filter(b => b.id.startsWith(k)); expect(l.length, k).toBe(1); return L.indexOf(l[0]); }, gives = (k: string) => at(b => b.gives === k);
    // The new order: the first lesson on the road follows the permit at once. Eye test, lectures and theory lie between the lessons, and the theory test is passed before the yard test.
    const road = at(b => b.t === 'drive' && !b.ahead), steps = [gives('contract'), byId('medical-blood'), byId('medical-xray'), byId('biometrics'), at(b => b.t === 'choice' && b.options.some(o => !!o.home)), gives('visa'), gives('eid'), one('file'), gives('learner'), road, one('eye'), one('lecture'), at(b => b.t === 'theory' && b.kind === 'practice'), at(b => b.t === 'theory' && b.kind === 'test'), at(b => b.t === 'yard' && !b.test && b.tasks.length === 5), at(b => b.t === 'yard' && b.test), byId('assessment'), byId('lesson-highway'), at(b => b.t === 'drive' && b.exam === 'road'), gives('licence'), byId('burj-drive'), gives('car'), byId('club-night'), byId('studio-keys'), byId('safari-camp')];
    expect(steps).not.toContain(-1); expect([...steps].sort((a, b) => a - b)).toEqual(steps); for (const f of [(b: Beat) => b.t === 'theory' && b.kind === 'test', (b: Beat) => b.t === 'yard' && b.test, (b: Beat) => b.t === 'drive' && b.exam === 'road']) expect(L.filter(f).length).toBe(1);
  });
  test('before the licence every drive has an instructor or examiner on board', () => { const n = at(b => b.gives === 'licence'); for (const b of L.slice(0, n)) if (b.t === 'drive' && !b.ahead) expect(b.lines!.some(l => l.who === 'instructor' || l.who === 'examiner'), b.id).toBe(true); });
  test('the road test asks for 75 points, and the yard test for all five tasks', () => { const r = L.find(b => b.t === 'drive' && b.exam === 'road')!, y = L.find(b => b.t === 'yard' && b.test)!; expect(r.t === 'drive' && r.pass).toBe(75); expect(y.t === 'yard' && [...y.tasks].sort()).toEqual(['angle', 'brake', 'garage', 'hill', 'parallel']); });
});

/** How long a part lasts for a player who reads at a normal pace: one second for a line and one more for every 15 English letters. LOAD = seconds until a part with 3D stands. */
const read = (t: Text) => 1 + t.en.length / 15, said = (l: Line[]) => l.reduce((a, q) => a + read(q.text), 0), LOAD = 6, HANDS = { press: 1.5, fingers: 4, look: 2.5, sign: 2.5 };
const wheel = (b: Beat) => b.t === 'drive' || b.t === 'yard', in3d = (b: Beat) => ['scene', 'task', 'drive', 'ride', 'yard'].includes(b.t);
/** Seconds of a part without the wheel. A drive, a yard run and a theory test last as long as the player takes. */
const lasts = (b: Beat): number => b.t === 'card' ? read(b.text) : b.t === 'scene' || b.t === 'chat' ? said(b.lines) : b.t === 'call' ? 2 + said(b.lines) : b.t === 'ride' ? rideTime(b.lines)
  : b.t === 'choice' ? read(b.ask) + 6 + Math.max(...b.options.map(o => said(o.reply ?? []))) : b.t === 'task' ? b.steps.reduce((a, q) => a + (q.do === 'hold' ? q.sec! + 1 : HANDS[q.do]) + (q.say ? read(q.say.text) : 0) + (q.after ? read(q.after.text) : 0), 0) : 0;
const spoken = (b: Beat): Line[] => [...('lines' in b && b.lines ? b.lines : []), ...(b.t === 'choice' ? b.options.flatMap(o => o.reply ?? []) : []), ...(b.t === 'task' ? b.steps.flatMap(q => [q.say, q.after].filter((l): l is Line => !!l)) : [])];

describe('pace', () => {
  const first = at(b => b.t === 'drive' && !b.ahead), main = L.filter(b => !b.when);
  test('the wheel comes first: the story opens with a drive in the own car, and no talk stands in front of it', () => {
    const b = L[0]; expect(b.t === 'drive' && b.ahead).toBe(true); expect(b.t === 'drive' && b.pass).toBe(0); const m = mission((b as Extract<Beat, { t: 'drive' }>).mission)!; expect(m.reward).toBe(0); expect(m.to.name).toBe('Burj Khalifa'); expect(m.time).toBeGreaterThan(17.5); expect(m.time).toBeLessThan(18.7);
    expect(LOAD).toBeLessThan(60); expect(AHEAD).toBeGreaterThanOrEqual(75); expect(AHEAD).toBeLessThanOrEqual(100); const n = spoken(b); expect(n.length).toBeGreaterThanOrEqual(2); expect(n.length).toBeLessThanOrEqual(3); expect(n.some(l => l.who === 'friend')).toBe(true);
    expect(L[1].t).toBe('card'); expect(L[1].t === 'card' && L[1].text.en).toMatch(/^One year earlier/); expect(L[1].day).toBe(1);
  });
  test('the wheel is back within four minutes after the look ahead, and the first lesson starts within eight minutes of play', () => {
    /* the paid shifts before the permit came with the new script and are play, not waiting */ let t = LOAD + AHEAD, back = -1; for (const b of L.slice(1, first).filter(q => !(q.t === 'yard' && q.job && back >= 0))) { if (in3d(b)) t += LOAD; if (wheel(b)) { if (back < 0) back = t - LOAD - AHEAD; t += 45; } else t += lasts(b); }
    expect(back).toBeGreaterThan(0); expect(back).toBeLessThan(240); expect(t + LOAD).toBeLessThan(480); expect(L.slice(0, first).filter(b => !(b.t === 'yard' && b.job)).length).toBeLessThanOrEqual(14); expect(spoken(L[first]).some(l => l.who === 'instructor')).toBe(true);
  });
  test('the first wheel before the permit is a closed yard with the brake of the instructor, and it says so', () => {
    const y = L.find(b => b.t === 'yard')!; expect(L.indexOf(y)).toBeLessThan(at(b => b.gives === 'learner')); expect(y.t === 'yard' && y.tasks).toEqual(['brake']); expect(y.t === 'yard' && y.test).toBe(false); const t = spoken(y).map(l => l.text.en).join(' '); expect(t).toMatch(/Closed yard/); expect(t).toMatch(/my own brake/); expect(t).toMatch(/road needs a permit/);
  });
  test('no part without the wheel is longer than 40 seconds, and the hand tasks are short', () => { for (const b of L) if (!wheel(b) && b.t !== 'theory') expect(lasts(b), b.id).toBeLessThanOrEqual(40); for (const b of L) if (b.t === 'task') expect(lasts(b), b.id).toBeLessThanOrEqual(45); });
  test('after the first lesson the wheel is never more than two parts away, on every way through the story', () => {
    for (const taxi of [false, true]) { let n = 0; for (const b of L.slice(first)) { if (b.when && b.when.is.includes('drive') === taxi) continue; n = wheel(b) ? 0 : n + 1; expect(n, `${b.id}${taxi ? ' by taxi' : ''}`).toBeLessThanOrEqual(2); } }
  });
  test('a ride lasts 25 seconds at most, and there is one', () => { const r = L.filter(b => b.t === 'ride'); expect(r.length).toBe(1); for (const b of r) if (b.t === 'ride') { expect(rideTime(b.lines)).toBeLessThanOrEqual(RIDE); expect(b.lines.reduce((a, l) => a + 3.6 + Math.max(...Object.values(l.text).map(t => t.length)) * .055, 1.6)).toBeLessThanOrEqual(RIDE + 8); } });
  test('the whole script has 220 lines at most, 60 parts at most, and a chat has four messages at most', () => {
    const n = L.reduce((a, b) => a + spoken(b).length + (b.t === 'card' || b.t === 'choice' ? 1 : 0), 0); expect(n).toBeLessThanOrEqual(220); expect(n).toBeGreaterThan(120); for (const b of L) if (b.t === 'chat') expect(b.lines.length, b.id).toBeLessThanOrEqual(4); expect(main.length).toBeLessThanOrEqual(60);
  });
  test('every part that opens something says what, and the big steps do', () => {
    for (const k of ['learner', 'licence', 'car']) expect(L.find(b => b.gives === k)!.opens, k).toBeTruthy(); for (const k of ['first-home', 'studio-keys', 'club-night', 'safari-camp']) expect(L[byId(k)].opens, k).toBeTruthy(); for (const b of L) if (b.opens) for (const l of langs) expect(b.opens[l].length, b.id).toBeLessThanOrEqual(80);
  });
  test('after the licence no two drives in a row are alike: hour, weather or the voice beside you change', () => {
    const D = L.slice(at(b => b.gives === 'licence')).filter((b): b is Extract<Beat, { t: 'drive' }> => b.t === 'drive'), key = (b: Extract<Beat, { t: 'drive' }>) => { const m = mission(b.mission)!; return `${m.time! < 6.5 || m.time! > 18.2 ? 'night' : m.time! > 17 ? 'dusk' : 'day'} ${m.weather ?? 'clear'} ${[...new Set(b.lines!.filter(l => l.who !== 'hero').map(l => l.who))].join('+')}`; };
    for (let i = 1; i < D.length; i++) expect(key(D[i]), `${D[i - 1].id} and ${D[i].id}`).not.toBe(key(D[i - 1])); expect(new Set(D.map(b => mission(b.mission)!.weather ?? 'clear')).size).toBeGreaterThanOrEqual(3); for (const b of D) expect(mission(b.mission)!.brief, b.id).not.toMatch(/fast|quick|race|hurry/i);
  });
  test('after the licence one drive is in a car that a friend lends, a real car and not the own one, and never before the licence', () => {
    const lic = at(b => b.gives === 'licence'), lent = L.filter((b): b is Extract<Beat, { t: 'drive' }> => b.t === 'drive' && !!b.car); expect(lent.length).toBeGreaterThanOrEqual(1);
    for (const b of lent) { expect(L.indexOf(b), b.id).toBeGreaterThan(lic); expect(b.ahead, b.id).toBeUndefined(); expect(CARS.some(c => c.id === b.car), `${b.id}: ${b.car}`).toBe(true); expect(b.car, b.id).not.toBe('sunny'); expect(b.goal.en, b.id).toMatch(/Arjun|Leena|Salma|Saif/); }
  });
  test('three drives after the licence have a small stop on the way: fuel, a photo, a parcel. The route leads past it with a short detour', async () => {
    const g = await loadGraph(), lic = at(b => b.gives === 'licence'), S = L.filter((b): b is Extract<Beat, { t: 'drive' }> => b.t === 'drive' && !!b.stop); expect(S.length).toBe(3); expect(new Set(S.map(b => b.stop!.kind)).size).toBe(3);
    for (const b of S) {
      expect(L.indexOf(b), b.id).toBeGreaterThan(lic); expect(b.ahead, b.id).toBeUndefined(); expect(b.stop!.hint.en, b.id).toMatch(/^On the way: stop at /); expect(`${b.stop!.hint.en} ${b.stop!.done.en}`, b.id).not.toMatch(/fast|quick|hurry|race|AED|XP/i);
      const m = mission(b.mission)!, a = g.snap(m.from.x, m.from.y)!, z = g.snap(m.to.x, m.to.y)!, s = g.snap(b.stop!.x, b.stop!.y)!, plain = g.route(g.leaving(a, z), z)!, via = g.routeVia([g.leaving(a, z), s, z])!;
      expect(Math.hypot(s.x - b.stop!.x, s.y - b.stop!.y), `${b.id}: a road at the stop`).toBeLessThan(25); expect(via, `${b.id}: a way over the stop`).toBeTruthy(); expect(via.length - plain.length, `${b.id}: detour, ${Math.round(plain.length)} to ${Math.round(via.length)} m`).toBeLessThan(900); expect(via.length, b.id).toBeLessThan(5200);
    }
  });
  test('a save that waits at a part of the old script goes on, with its papers', () => {
    const run = (beat: string, done: string[], licence: StoryState['licence'] = 'none') => { let s: StoryState | null = { ...newStory(SCRIPT, LOOK), beat, licence, done: Object.fromEntries(done.map(k => [k, 'x'])) }; const y = new Story(SCRIPT, { load: () => s, save: q => { s = q; }, show: () => {}, drive: async () => {} }); y.refresh(); return { y, s: () => s! }; };
    for (const [old, now] of Object.entries(SCRIPT.moved!)) { expect(byId(old), old).toBe(-1); expect(byId(now), `${old} -> ${now}`).toBeGreaterThan(-1); }
    const a = run('coffee', ['dubai', 'landed', 'taxi-ride', 'contract', 'medical', 'medical-blood', 'medical-xray', 'result-medical', 'biometrics']); expect(a.s().beat).toBe('first-home'); expect(a.s().licence).toBe('none');
    const b = run('permit', ['contract', 'visa', 'emirates-id', 'money-home', 'the-plan', 'file-open', 'hours']); expect(b.s().beat).toBe('lesson-start'); expect(b.s().licence).toBe('learner'); b.y.result({ completed: true, score: 90, critical: false, km: 2, min: 5 }); expect(b.s().beat).toBe('eye-test');
    // Theory was passed before the first lesson in the old order: it does not come twice, and neither does the call that was paid.
    const c = run('training-car', ['contract', 'visa', 'emirates-id', 'money-home', 'file-open', 'hours', 'permit', 'eye-test', 'lectures', 'theory-practice', 'theory-test'], 'learner'); expect(c.s().beat).toBe('lesson-start'); c.y.result({ completed: true, score: 90, critical: false, km: 2, min: 5 }); expect(c.s().beat).toBe('lesson-lanes'); c.y.result({ completed: true, score: 90, critical: false, km: 2, min: 5 }); expect(c.s().beat).toBe('lesson-signals');
    const d = run('keys-call', ['licence'], 'full'); expect(d.s().beat).toBe('burj-drive'); expect(d.s().licence).toBe('full'); const e = run('dubai', []); expect(e.s().beat).toBe('one-year');
  });
});
