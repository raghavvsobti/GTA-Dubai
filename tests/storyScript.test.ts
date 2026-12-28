import { beforeAll, describe, expect, test } from 'vitest';
import type { RoadGraph } from '../src/core/graph';
import type { Lang, Profile } from '../src/game/api';
import { CARS, MISSIONS } from '../src/game/content';
import { depositFor, homeOf, housed, newLife, payMonth, RENTS } from '../src/game/life';
import { newProfile } from '../src/game/save';
import { AHEAD, meets, newStory, RIDE, rideTime, Story, tell } from '../src/game/story/engine';
import { PICTURES } from '../src/game/story/pictures';
import { plays, TOYS } from '../src/game/story/pace';
import { SP, STORY_MISSIONS, STORY_WORDS } from '../src/game/story/missions';
import { UNCOVER } from '../src/render/outings/counter';
import { nameOf } from '../src/ui/story/words';
import { SCRIPT } from '../src/game/story/script';
import { LOOK, type Beat, type Line, type StoryState, type Text, type When } from '../src/game/story/types';
import ar from '../src/ui/lang/content/ar';
import hi from '../src/ui/lang/content/hi';
import { loadGraph } from './util';

const L = SCRIPT.beats, isAhead = (b: Beat) => b.t === 'drive' && !!b.ahead, langs: Lang[] = ['en', 'ar', 'hi'], START = 6000, at = (f: (b: Beat) => boolean) => L.findIndex(f), byId = (id: string) => at(b => b.id === id);
/** A part as each player meets it: one for every mix of answers that its lines and people ask for. */
const met = (b: Beat): Beat[] => { const W = [...('lines' in b && b.lines ? b.lines : []), ...('cast' in b ? b.cast : [])].flatMap(q => q.when ? [q.when, q.when.or, q.when.and].filter(w => !!w) : []), C = [...new Set(W.map(w => w.choice))]; let A: Record<string, string>[] = [{}]; for (const c of C) { const q = L.find(z => z.id === c)!; A = A.flatMap(a => q.t === 'choice' ? q.options.map(o => ({ ...a, [c]: o.id })) : [a]); } return A.map(a => tell(b, a)); };
/** Every answer a part asks for, over or and and. */
const asked = (b: Beat): When[] => { const o: When[] = [], go = (w?: When) => { if (w) { o.push(w); go(w.or); go(w.and); } }; go(b.when); for (const q of [...('lines' in b && b.lines ? b.lines : []), ...('cast' in b ? b.cast : [])]) go(q.when); return o; };
const all = [...STORY_MISSIONS, ...MISSIONS()], mission = (id: string) => all.find(m => m.id === id);
/** Every text of a beat, with a name for the error message. */
const texts = (b: Beat): [string, Text][] => [['title', b.title], ['goal', b.goal], ...(b.t === 'card' ? [['text', b.text]] : []) as [string, Text][], ...('lines' in b && b.lines ? b.lines.map((l, i) => [`line ${i}`, l.text]) : []) as [string, Text][],
  ...(b.t === 'choice' ? [['ask', b.ask], ...b.options.flatMap(o => [[o.id, o.text], ...(o.note ? [[`${o.id} note`, o.note]] : []), ...(o.reply ?? []).map((l, i) => [`${o.id} reply ${i}`, l.text])])] : []) as [string, Text][], ...(b.t === 'task' ? b.steps.flatMap((q, i) => [[`step ${i}`, q.text], ...(q.say ? [[`step ${i} say`, q.say.text]] : []), ...(q.after ? [[`step ${i} after`, q.after.text]] : []), ...(q.parts ?? []).map(z => [`step ${i} part ${z.id}`, z.text])]) : []) as [string, Text][], ...(b.t === 'drive' && b.retry ? [['retry', b.retry]] : []) as [string, Text][], ...(b.t === 'drive' && b.stop ? [['stop hint', b.stop.hint], ['stop done', b.stop.done]] : []) as [string, Text][]];
const every = [...SCRIPT.chapters.flatMap(c => [[`chapter ${c.id}`, c.title], [`chapter ${c.id} place`, c.place]] as [string, Text][]), ...[...L, SCRIPT.late!.beat].flatMap(b => texts(b).map(([n, t]) => [`${b.id} ${n}`, t] as [string, Text]))];
const missionLines = STORY_MISSIONS.flatMap(m => [m.title, m.brief, ...m.objectives, ...m.hazards]);
/** Words the style rules keep out of the English text. */
const BANNED = /\b(can|may|just|that|very|really|actually|certainly|probably|basically|could|maybe|imagine|unlock|discover|embark)\b/i;

describe('structure', () => {
  test('ids are unique and each chapter exists, in order', () => {
    expect(new Set(L.map(b => b.id)).size).toBe(L.length); expect(L.length).toBeGreaterThan(44); expect(L.length).toBeLessThanOrEqual(90); /* it was 60: the suitcase, its twelve pictures and the van came in, two and a half hours in place of one and a half */ const C = SCRIPT.chapters.map(c => c.id); expect(C.length).toBe(8);
    const seen = L.map(b => C.indexOf(b.chapter)); expect(seen).not.toContain(-1); expect([...seen].sort((a, b) => a - b)).toEqual(seen); expect(new Set(seen).size).toBe(8);
  });
  test('days never go back, and the look ahead lies behind the licence and the car', () => { const D = L.filter(b => !isAhead(b)); expect(D[0].day).toBe(1); for (let i = 1; i < D.length; i++) expect(D[i].day, D[i].id).toBeGreaterThanOrEqual(D[i - 1].day); for (const b of L.filter(isAhead)) for (const k of ['licence', 'car']) expect(b.day).toBeGreaterThan(L.find(q => q.gives === k)!.day); });
  test('every kind of beat is in use', () => expect([...new Set(L.map(b => b.t))].sort()).toEqual(['call', 'card', 'chat', 'choice', 'drive', 'ride', 'scene', 'task', 'theory', 'yard']));
  test('talks have a fair length and everybody who speaks in a scene stands in it', () => {
    for (const raw of L) for (const b of met(raw)) {
      // The faster script: a talk has at most four lines (it was 3 to 12), a drive or a ride two to four (it was 2 to 6).
      if (b.t === 'scene' || b.t === 'call' || b.t === 'chat') { expect(b.lines.length, b.id).toBeGreaterThanOrEqual(1); expect(b.lines.length, b.id).toBeLessThanOrEqual(4); }
      if (b.t === 'ride' || b.t === 'drive') { const n = b.lines?.length ?? 0; expect(n, b.id).toBeGreaterThanOrEqual(2); expect(n, b.id).toBeLessThanOrEqual(4); }
      if (b.t === 'choice') for (const o of b.options) expect(o.reply?.length ?? 0, `${b.id} ${o.id}`).toBeLessThanOrEqual(1);
      if (b.t === 'yard') expect(b.lines?.length ?? 0, b.id).toBeLessThanOrEqual(3);
      if (b.t === 'scene') for (const l of b.lines) expect(b.cast.some(c => c.who === l.who), `${b.id}: ${l.who}`).toBe(true);
      if (b.t === 'task') { expect(b.steps.length, b.id).toBeGreaterThanOrEqual(1); /* medical test, X-ray and fingerprints are one step each, tests/pace.test.ts */ expect(b.steps.length, b.id).toBeLessThanOrEqual(6); expect(b.room ?? b.live, b.id).toBeTruthy(); for (const q of b.steps) { if (q.do === 'hold') expect(q.sec, `${b.id} ${q.id}`).toBeGreaterThan(0); for (const l of [q.say, q.after].filter((l): l is Line => !!l)) expect(b.cast.some(c => c.who === l.who), `${b.id}: ${l.who}`).toBe(true); } }
      for (const w of asked(b)) { const c = L.find(q => q.id === w.choice); expect(L.indexOf(c!), b.id).toBeGreaterThanOrEqual(0); expect(L.indexOf(c!), b.id).toBeLessThan(L.indexOf(raw)); for (const o of w.is) expect(c?.t === 'choice' && c.options.some(q => q.id === o), `${b.id} ${o}`).toBe(true); }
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

describe('the suitcase', () => {
  const text = (id: string) => texts(L[byId(id)]).map(([, t]) => t.en).join(' '), solution = byId('who-is-r');
  test('every clue comes before the player names the owner', () => {
    for (const [id, clue] of [['taxi-ride', /I had a case like this once/], ['case-open', /an R\./], ['case-open', /count to three when you pour/i], ['first-pour', /Count to three/], ['first-pour', /bad luck with suitcases/], ['darkroom', /blue van/], ['then-clock', /Three Seconds/], ['then-wind', /A little girl/], ['free-ride', /No money today/], ['shift-garage', /keeps it for somebody/], ['then-fort', /Pickle toast/], ['pickle', /orange scarf/], ['lesson-night', /taxi by the beach/], ['key-fits', /who brings the key/], ['then-tower', /drove other people home/], ['first-evening', /driver says he drinks none/], ['then-mosque', /comes by taxi/], ['then-beach', /Not for thirty years/], ['then-satwa', /lost it at the airport/], ['the-gift', /IQ & DAUGHTER/]] as const) { expect(text(id), id).toMatch(clue); expect(byId(id), id).toBeLessThan(solution); }
    expect(nameOf('driver', 'en')).toBe('Taxi driver'); /* the card beside his first line says no more */
    expect(L.slice(0, solution).filter(b => /Rafiq/.test(texts(b).map(([, t]) => t.en).join(' '))).map(b => b.id)).toEqual([]); // nobody says his name aloud before; it only stands beside his face
  });
  test('twelve pictures, each in a part of its own, in the three languages, with a page and a fact', () => { expect(PICTURES.map(p => p.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]); for (const p of PICTURES) { const b = L[byId(p.beat)]; expect(b?.t === 'task' && b.live === 'then' && b.steps.some(q => q.do === 'line' && q.pic === p.n), p.beat).toBe(true); for (const t of [p.title, p.note, p.now]) for (const l of langs) { expect(t[l], `${p.n} ${l}`).toBeTruthy(); expect(t[l].length, `${p.n} ${l}`).toBeLessThanOrEqual(l === 'en' ? 95 : 120); expect(t[l]).not.toMatch(/[\u2013\u2014]/); } } });
  test('every van under a cloth has a step that pulls it off', () => { const hidden = L.filter(b => 'set' in b && b.set?.cover); expect(hidden.length).toBeGreaterThan(0); for (const b of hidden) expect(b.t === 'task' && b.steps.some(q => UNCOVER.has(q.id)), b.id).toBe(true); });
  test('at least five choices come back later, and there are two ends: he comes, or she takes him the cup', () => {
    const back = new Set(L.flatMap(b => [...asked(b).map(w => w.choice), ...('set' in b && b.set?.sign ? [b.set.sign] : [])])); expect(back.size).toBeGreaterThanOrEqual(5); for (const k of back) expect(L[byId(k)].t, k).toBe('choice');
    for (const w of ['carried', 'case']) for (const f of ['truth', 'joke']) { const c = { 'the-words': w, 'free-ride': f }, ends = L.filter(b => ['he-comes', 'he-waits'].includes(b.id) && meets(b.when, c)).map(b => b.id), comes = w === 'carried' || f === 'truth'; expect(ends).toEqual([comes ? 'he-comes' : 'he-waits']); const t = tell(L[byId('thirteen')], c); expect(t.t === 'task' && t.cast.some(m => m.who === 'driver')).toBe(comes); }
  });
  test('the opening and the end speak of the same chair', () => { expect(text('one-year')).toMatch(/One chair is empty/); expect(text('one-year-on')).toMatch(/One chair is empty/); expect(L[byId('one-year')].day).toBe(L[byId('one-year-on')].day); });
  test('the part of the driving school is a third of the story at most', () => { const mins = (b: Beat) => b.t === 'drive' ? 4 : b.t === 'yard' ? b.tasks.length * 1.2 + .5 : b.t === 'theory' ? 2.5 : (lasts(met(b)[0]) + LOAD) / 60, sum = (l: Beat[]) => l.reduce((a, b) => a + mins(b), 0), school = L.filter(b => b.t === 'theory' || b.t === 'yard' && !b.job || b.t === 'drive' && !b.ahead && L.indexOf(b) < at(q => q.gives === 'licence') || ['file-open', 'eye-test', 'lectures', 'examiner', 'result', 'licence'].includes(b.id)); expect(sum(school) / sum(L.filter(b => !b.when)), `${sum(school).toFixed(0)} of ${sum(L).toFixed(0)} minutes`).toBeLessThanOrEqual(1 / 3); });
});

describe('money and papers', () => {
  /** Plays every mix of answers with the real rules of src/game/life.ts and no reward from any drive. */
  const paths = () => {
    // Two runs with the same money at every part so far, the same home and the same answers that still matter for a later part are one run: with more choices the list would grow into the thousands.
    const matter = new Set(L.flatMap(b => 'money' in b && b.money || b.month || b.t === 'choice' && b.options.some(o => o.money || o.home) ? asked(b).map(w => w.choice) : [])), same = (r: Run) => r.key ??= JSON.stringify([r.p.money, r.p.life, r.at, Object.entries(r.p.story!.choices).filter(([k]) => matter.has(k))]);
    type Run = { p: Profile; name: string; at: Record<string, number>; key?: string; /** mixes of answers that led here */ n: number }; let runs: Run[] = [{ p: { ...newProfile('A'), money: START, properties: [], home: null, cars: [], life: newLife(-1), story: newStory(SCRIPT, LOOK) }, name: '', at: {}, n: 1 }];
    const pay = (p: Profile, n: number, id: string): Profile => { expect(p.money + n, id).toBeGreaterThanOrEqual(0); return { ...p, money: p.money + n }; };
    for (const b of L) runs = runs.flatMap(r => {
      if (!meets(b.when, r.p.story!.choices)) return [r]; const s = r.p.story!, base: Profile = { ...r.p, story: { ...s, done: { ...s.done, [b.id]: 'x' } }, cars: b.gives === 'car' ? [{ spec: 'x', colour: '', odometer: 0, damage: 0 }] : r.p.cars };
      const end = (p: Profile, name: string): Run => { let q = pay(p, b.money ?? 0, `${name} ${b.id}`); if (b.month) { q = payMonth(q, b.month === true ? b.id : b.month); expect(q.life!.late, `${name} ${b.id}`).toBe(0); } return { p: q, name, at: { ...r.at, [b.id]: q.money }, n: r.n }; };
      return b.t !== 'choice' ? [end(base, r.name)] : b.options.map(o => { const name = `${r.name} ${o.id}`; let p = pay({ ...base, story: { ...base.story!, choices: { ...s.choices, [b.id]: o.id } } }, o.money ?? 0, `${name} ${b.id}`); if (o.home) p = housed(p, o.home); return end(p, name); });
    }).filter((r, i, all) => { const k = same(r), first = all.findIndex(q => same(q) === k); if (first !== i) all[first].n += r.n; return first === i; });
    return runs;
  };
  test('nobody runs out of money, whatever they choose and without any mission reward', () => { const all = paths(); /* equal runs are one run now (see same): 3 homes, 3 prices of the school, 2 ways to the club, 2 studios */ expect(all.length).toBe(36); expect(all.reduce((a, r) => a + r.n, 0)).toBeGreaterThan(5000); const low = Math.min(...all.flatMap(r => Object.values(r.at))), end = all.map(r => r.p.money); expect(low).toBeGreaterThan(500); expect(Math.min(...end)).toBeGreaterThan(5000); for (const r of all) expect(homeOf(r.p.life!.home)!.step, r.name).toBe(2); });
  test('the amounts in the texts fit the account', () => { for (const r of paths()) for (const k of ['visa', 'half-way']) { const m = r.p.life!.months[k]; expect(m, `${r.name} ${k}`).toBeGreaterThan(5000); expect(m).toBeLessThan(6000); } expect(texts(L[byId('raise')]).some(([, t]) => /10,000/.test(t.en) && /3,000/.test(t.en))).toBe(true); });
  test('the first home is a partition, and the way out of it is a studio', () => { const o = (k: string) => { const b = L[byId(k)]; return b.t === 'choice' ? b.options.map(q => homeOf(q.home!)!.step) : []; }; expect(o('first-home')).toEqual([1, 1, 1]); expect(o('first-studio')).toEqual([2, 2]); const notice = at(b => b.t === 'drive' && !!b.lines?.some(l => l.who === 'flatmate' && /no permit/.test(l.text.en))); expect(notice).toBeGreaterThan(at(b => b.gives === 'car')); expect(byId('first-studio')).toBeGreaterThan(notice); /* Joel tells it on the phone now, it was the scene flat-check */ });
  test('before the club the zero rule stands with its fine, and no text sells alcohol', () => { const i = byId('club-way'); expect(i).toBeGreaterThan(-1); expect(i).toBeLessThan(byId('club-drive')); expect(i).toBeLessThan(byId('club-night')); const t = texts(L[i]).map(q => q[1].en).join(' '); /* the rule stands in the question itself now, it was the chat club-plan */ expect(t).toMatch(/limit is zero/); expect(t).toMatch(/20,000 to 100,000/); for (const [n, q] of every) expect(q.en, n).not.toMatch(/\b(beer|wine|vodka|whisky|cocktail|drunk)\b/i); });
  test('papers come once and in order', () => expect(L.flatMap(b => b.gives ? [b.gives] : [])).toEqual(['contract', 'visa', 'eid', 'learner', 'licence', 'car']));
  test('the steps to the licence hold their order', () => {
    const one = (k: string) => { const l = L.filter(b => b.id.startsWith(k)); expect(l.length, k).toBe(1); return L.indexOf(l[0]); }, gives = (k: string) => at(b => b.gives === k);
    // The new order: the first lesson on the road follows the permit at once. Eye test, lectures and theory lie between the lessons, and the theory test is passed before the yard test.
    const road = at(b => b.t === 'drive' && !b.ahead), steps = [gives('contract'), /* the blood sample is a line in the X-ray room */ byId('medical-xray'), byId('biometrics'), at(b => b.t === 'choice' && b.options.some(o => !!o.home)), gives('visa'), gives('eid'), one('file'), gives('learner'), road, one('eye'), one('lecture'), /* the practice paper before the test left the story: ten questions, then the same kind of ten questions again */ at(b => b.t === 'theory' && b.kind === 'test'), byId('yard-training'), at(b => b.t === 'yard' && b.test), /* the internal assessment left the story: a second test in front of the test */ byId('lesson-highway'), at(b => b.t === 'drive' && b.exam === 'road'), gives('licence'), byId('burj-drive'), gives('car'), byId('club-night'), byId('studio-keys'), byId('safari-camp')];
    expect(steps).not.toContain(-1); expect([...steps].sort((a, b) => a - b)).toEqual(steps); for (const f of [(b: Beat) => b.t === 'theory' && b.kind === 'test', (b: Beat) => b.t === 'yard' && b.test, (b: Beat) => b.t === 'drive' && b.exam === 'road']) expect(L.filter(f).length).toBe(1);
  });
  test('before the licence every drive has an instructor or examiner on board', () => { const n = at(b => b.gives === 'licence'); for (const b of L.slice(0, n)) if (b.t === 'drive' && !b.ahead) expect(b.lines!.some(l => l.who === 'instructor' || l.who === 'examiner'), b.id).toBe(true); });
  test('the road test asks for 75 points, and the yard test for all five tasks. Each task comes up once before the test: three in a paid shift, two in the training', () => { const before = L.slice(0, at(b => b.t === 'yard' && b.test)).flatMap(b => b.t === 'yard' ? b.tasks : []); expect([...new Set(before)].sort()).toEqual(['angle', 'brake', 'garage', 'hill', 'parallel']); const r = L.find(b => b.t === 'drive' && b.exam === 'road')!, y = L.find(b => b.t === 'yard' && b.test)!; expect(r.t === 'drive' && r.pass).toBe(75); expect(y.t === 'yard' && [...y.tasks].sort()).toEqual(['angle', 'brake', 'garage', 'hill', 'parallel']); });
});

/** How long a part lasts for a player who reads at a normal pace: one second for a line and one more for every 15 English letters. LOAD = seconds until a part with 3D stands. */
const read = (t: Text) => 1 + t.en.length / 15, said = (l: Line[]) => l.reduce((a, q) => a + read(q.text), 0), LOAD = 6, HANDS = { press: 1.5, fingers: 4, look: 2.5, sign: 2.5, ...TOYS };
const wheel = (b: Beat) => b.t === 'drive' || b.t === 'yard', in3d = (b: Beat) => ['scene', 'task', 'drive', 'ride', 'yard'].includes(b.t);
/** Seconds of a part without the wheel. A drive, a yard run and a theory test last as long as the player takes. */
const lasts = (b: Beat): number => b.t === 'card' ? read(b.text) : b.t === 'scene' || b.t === 'chat' ? said(b.lines) : b.t === 'call' ? 2 + said(b.lines) : b.t === 'ride' ? rideTime(b.lines)
  : b.t === 'choice' ? read(b.ask) + 6 + Math.max(...b.options.map(o => said(o.reply ?? []))) : b.t === 'task' ? b.steps.reduce((a, q) => a + (q.do === 'hold' ? q.sec! + 1 : HANDS[q.do]) + (q.say ? read(q.say.text) : 0) + (q.after ? read(q.after.text) : 0), 0) : 0;
const spoken = (b: Beat): Line[] => [...('lines' in b && b.lines ? b.lines : []), ...(b.t === 'choice' ? b.options.flatMap(o => o.reply ?? []) : []), ...(b.t === 'task' ? b.steps.flatMap(q => [q.say, q.after].filter((l): l is Line => !!l)) : [])];

describe('pace', () => {
  const first = at(b => b.t === 'drive' && !b.ahead), main = L.filter(b => !b.when);
  test('the wheel comes first: the story opens with a drive in the own car, and no talk stands in front of it', () => {
    const b = L[0]; expect(b.t === 'drive' && b.ahead).toBe(true); expect(b.t === 'drive' && b.pass).toBe(0); const m = mission((b as Extract<Beat, { t: 'drive' }>).mission)!; expect(m.reward).toBe(0); expect(m.to.name).toBe('Burj Khalifa'); expect(m.time).toBeGreaterThan(17.5); expect(m.time).toBeLessThan(18.7);
    expect(LOAD).toBeLessThan(60); /* it was 75 to 100: the brief of the new story wants the suitcase within three minutes */ expect(AHEAD).toBeGreaterThanOrEqual(45); expect(AHEAD).toBeLessThanOrEqual(75); const n = spoken(b); expect(n.length).toBeGreaterThanOrEqual(2); expect(n.length).toBeLessThanOrEqual(3); expect(n.some(l => l.who === 'friend')).toBe(true);
    expect(L[1].t).toBe('card'); expect(L[1].t === 'card' && L[1].text.en).toMatch(/^One year earlier/); expect(L[1].day).toBe(1);
  });
  test('the wheel is back within four minutes after the look ahead, and the first lesson starts within twelve minutes of play', () => {
    /* the paid shifts before the permit came with the new script and are play, not waiting */ let t = LOAD + AHEAD, back = -1; for (const b of L.slice(1, first).filter(q => !(q.t === 'yard' && q.job && back >= 0))) { if (in3d(b)) t += LOAD; if (wheel(b)) { if (back < 0) back = t - LOAD - AHEAD; t += 45; } else t += lasts(b); }
    expect(back).toBeGreaterThan(0); expect(back).toBeLessThan(240); /* it was 480: the suitcase, the first pour and two pictures stand before it now, and all of them are play */ expect(t + LOAD).toBeLessThan(720); expect(L.slice(0, first).filter(b => !(b.t === 'yard' && b.job) && !(b.t === 'task' && plays(b)) && !b.when).length).toBeLessThanOrEqual(14); /* toys are play and count like the yard */ expect(spoken(L[first]).some(l => l.who === 'instructor')).toBe(true);
  });
  test('the first wheel before the permit is a closed yard with the brake of the instructor, and it says so', () => {
    const y = L.find(b => b.t === 'yard')!; expect(L.indexOf(y)).toBeLessThan(at(b => b.gives === 'learner')); expect(y.t === 'yard' && y.tasks).toEqual(['brake']); expect(y.t === 'yard' && y.test).toBe(false); const t = spoken(y).map(l => l.text.en).join(' '); expect(t).toMatch(/Closed yard/); expect(t).toMatch(/my own brake/); expect(t).toMatch(/road needs a permit/);
  });
  test('no part without the wheel is longer than 40 seconds, and the hand tasks are short', () => { for (const b of L) if (!wheel(b) && b.t !== 'theory') for (const q of met(b)) expect(lasts(q), b.id).toBeLessThanOrEqual(b.t === 'task' && plays(b) ? 60 : 40); /* a toy is play: up to a minute */ for (const b of L) if (b.t === 'task' && !plays(b)) expect(lasts(b), b.id).toBeLessThanOrEqual(45); });
  test('after the first lesson the wheel or a toy is never more than two parts away, on every way through the story', () => {
    for (const go of ['drive', 'taxi']) for (const sand of ['drive', 'ride']) for (const w of ['carried', 'case']) for (const f of ['truth', 'joke']) { /* the real answers: with two ends the old switch counted both of them on one way */ const c = { 'club-way': go, 'safari-way': sand, 'the-words': w, 'free-ride': f }; let n = 0; for (const b of L.slice(first)) { if (!meets(b.when, c)) continue; n = plays(b) ? 0 : n + 1; /* it was the wheel alone; the pour, the darkroom and the pictures are play too */ expect(n, `${b.id}${Object.values(c)}`).toBeLessThanOrEqual(2); } }
  });
  test('a ride lasts 25 seconds at most, and there is one', () => { const r = L.filter(b => b.t === 'ride'); expect(r.length).toBe(1); for (const b of r) if (b.t === 'ride') { expect(rideTime(b.lines)).toBeLessThanOrEqual(RIDE); expect(b.lines.reduce((a, l) => a + 3.6 + Math.max(...Object.values(l.text).map(t => t.length)) * .055, 1.6)).toBeLessThanOrEqual(RIDE + 8); } });
  test('the whole script has 290 lines at most, 90 parts at most, and a chat has four messages at most', () => {
    const n = L.reduce((a, b) => a + spoken(b).length + (b.t === 'card' || b.t === 'choice' ? 1 : 0), 0); expect(n).toBeLessThanOrEqual(290); /* it was 220 for 60 parts, 3.7 a part; now it is 3.2 a part, and a talk still has four lines at most */ expect(n).toBeGreaterThan(120); for (const b of L) if (b.t === 'chat') expect(b.lines.length, b.id).toBeLessThanOrEqual(4); expect(main.length).toBeLessThanOrEqual(90);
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
    const late = SCRIPT.late!.beat.id, on = (q: ReturnType<typeof run>) => { expect(q.s().beat).toBe(late); void q.y.play(); q.y.skipTalk(); return q; }; // the suitcase, once, then the place of the save
    const a = run('coffee', ['dubai', 'landed', 'taxi-ride', 'contract', 'medical', 'medical-blood', 'medical-xray', 'result-medical', 'biometrics']); on(a); expect(a.s().beat).toBe('first-home'); expect(a.s().licence).toBe('none');
    const b = run('permit', ['contract', 'visa', 'emirates-id', 'money-home', 'the-plan', 'file-open', 'hours']); on(b); expect(b.s().beat).toBe('lesson-start'); expect(b.s().licence).toBe('learner'); b.y.result({ completed: true, score: 90, critical: false, km: 2, min: 5 }); expect(b.s().beat).toBe('eye-test');
    // Theory was passed before the first lesson in the old order: it does not come twice, and neither does the call that was paid.
    const c = run('training-car', ['contract', 'visa', 'emirates-id', 'money-home', 'file-open', 'hours', 'permit', 'eye-test', 'lectures', 'theory-practice', 'theory-test'], 'learner'); on(c); expect(c.s().beat).toBe('lesson-start'); c.y.result({ completed: true, score: 90, critical: false, km: 2, min: 5 }); /* the lane lesson left the script, the next open part is the wind towers */ expect(c.s().beat).toBe('then-wind'); void c.y.play(); c.y.skipTalk(); expect(c.s().beat).toBe('free-ride'); void c.y.play(); c.y.choose('truth'); c.y.next(); /* the signals lesson left too, the fort took its place */ expect(c.s().beat).toBe('then-fort');
    const d = run('keys-call', ['licence'], 'full'); on(d); expect(d.s().beat).toBe('burj-drive'); expect(d.s().licence).toBe('full'); const e = run('dubai', []); expect(e.s().beat).toBe('one-year');
  });
});
