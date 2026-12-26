import { h } from 'preact';
import { describe, expect, test, vi } from 'vitest';
import { Store } from '../src/core/store';
import type { Lang, Profile } from '../src/game/api';
import { PROPERTIES } from '../src/game/content';
import { homes, lifeOf, missionPay, moveCost, moveTo, newLife } from '../src/game/life';
import { SCRIPT } from '../src/game/story/script';
import { LOOK, type Beat, type Step } from '../src/game/story/types';
import { sampleStory, SAMPLE, stateAt } from '../src/ui/dev/storyMock';
import { formatter } from '../src/ui/format';
import { Homes, MonthNote, Out } from '../src/ui/life';
import { lifeWords, lw } from '../src/ui/life/words';
import { Phone, TaskScene } from '../src/ui/story';
import { papers, threads } from '../src/ui/story/logic';
import { btn, El, extra, has, put, settle, show } from './miniDom';

const LANGS: Lang[] = ['en', 'ar', 'hi'], T = (s: string) => ({ en: s, ar: s, hi: s });
test('words: three languages, the same blanks, plain style', () => {
  const holes = (s: string) => [...s.matchAll(/\{\w+\}/g)].map(m => m[0]).sort().join();
  for (const [k, x] of Object.entries(lifeWords)) { for (const l of LANGS) { expect(x[l]?.trim(), `${k} ${l}`).toBeTruthy(); expect(holes(x[l]), `${k} ${l}`).toBe(holes(x.en)); expect(x[l], k).not.toMatch(/[—–]/); } expect(x.ar, k).toMatch(/[\u0600-\u06ff]/); expect(x.hi, k).toMatch(/[\u0900-\u097f]/); expect(x.en, k).not.toMatch(/\b(can|may|just|that|very|really|actually|certainly|probably|basically|could|maybe|imagine|unlock|discover|embark|journey)\b/i); }
});

describe('paper trail', () => {
  const at = (b: string) => papers(SAMPLE, stateAt(b)).map(x => x.status[0]).join('');
  test('contract, medical, result, fingerprints, visa and card light up one after the other', () => {
    expect(at('land-scene')).toBe('llllll'); expect(at('call-flat')).toBe('dnllll'); expect(at('sms-eid')).toBe('dddddn'); expect(at('file-open')).toBe('dddddd');
  });
  test('the script of the game has every paper, in this order. The test result has no part of its own and no stop', () => {
    const order = ['contract', 'medical', 'prints', 'visa', 'eid'], last = SCRIPT.beats.at(-1)!.id, way = papers(SCRIPT, stateAt(last, LOOK, SCRIPT)); expect(way.map(x => x.id)).toEqual(order);
    if (SCRIPT.beats.some(b => b.t === 'task')) { expect(way.every(x => x.status === 'done')).toBe(true); expect([...way].sort((a, b) => a.day! - b.day!).map(x => x.id)).toEqual(order); }
  });
});

const task = (...steps: Step[]) => ({ id: 'medical', t: 'task', room: 'xray-room', chapter: 'home', day: 9, title: T('Test'), goal: T('Do the test.'), at: { name: 'Centre', x: 0, y: 0, kind: 'landmark' }, hour: 9, cast: [], steps }) as unknown as Beat;
/** One step on the screen. The view follows next() as in the engine. */
const step = async (s: Step, lang: Lang = 'en') => { const act = vi.fn(), next = vi.fn(), view = { ...sampleStory().view.value, beat: task(s), line: 0, acted: false }, r = await show(h(TaskScene, { view, name: 'Meera', onAct: act, onNext: next, onSkipScene() {} }), lang); return { act, next, r }; };
const ring = (r: El) => r.all(e => has(e, 'st-ring'))[0], fire = (e: El, k: string, o: object = {}) => e.on[k].call(e, { type: k, target: e, currentTarget: e, button: 0, pointerId: 1, clientX: 0, clientY: 0, detail: 1, preventDefault() {}, stopPropagation() {}, ...o });
describe('task steps', () => {
  test('press: one tap, then the answer, then Next', async () => {
    const { act, next, r } = await step({ id: 'ticket', do: 'press', text: T('Take a ticket'), after: { who: 'clerk', text: T('Room three.') } }); btn(r, 'Take a ticket').click(); await settle(); expect(act).toHaveBeenCalledExactlyOnceWith('ticket'); expect(next).not.toHaveBeenCalled(); expect(r.text).toContain('Room three.'); btn(r, 'Next').click(); expect(next).toHaveBeenCalledOnce(); expect(act).toHaveBeenCalledOnce();
  });
  test('without an answer the next step comes at once', async () => { const { next, r } = await step({ id: 'a', do: 'press', text: T('Go') }); btn(r, 'Go').click(); expect(next).toHaveBeenCalledOnce(); });
  test('hold: the ring fills while the finger stays, a pause keeps it', async () => {
    const { act, next, r } = await step({ id: 'xray', do: 'hold', sec: 3, text: T('Hold your breath') }); fire(ring(r), 'pointerdown'); await vi.advanceTimersByTimeAsync(2000); fire(ring(r), 'pointerup'); await vi.advanceTimersByTimeAsync(60000); expect(next).not.toHaveBeenCalled(); expect(r.text).toContain('Press again'); fire(ring(r), 'pointerdown'); await vi.advanceTimersByTimeAsync(1300); expect(next).toHaveBeenCalledOnce(); expect(act).toHaveBeenCalledOnce();
  });
  test('hold: a short tap or a screen reader fills the ring by itself', async () => {
    const a = await step({ id: 'xray', do: 'hold', sec: 2, text: T('Hold') }); fire(ring(a.r), 'pointerdown'); await vi.advanceTimersByTimeAsync(100); fire(ring(a.r), 'pointerup'); await vi.advanceTimersByTimeAsync(2300); expect(a.next).toHaveBeenCalledOnce();
    const b = await step({ id: 'xray', do: 'hold', sec: 2, text: T('Hold') }); fire(ring(b.r), 'click', { detail: 0 }); await vi.advanceTimersByTimeAsync(2300); expect(b.next).toHaveBeenCalledOnce();
  });
  test('fingers: four, then the thumb, with one button', async () => {
    const { act, next, r } = await step({ id: 'fingers', do: 'fingers', text: T('Four fingers') }); btn(r, 'Four fingers').click(); await vi.advanceTimersByTimeAsync(700); expect(next).not.toHaveBeenCalled(); btn(r, 'Put the thumb down').click(); await vi.advanceTimersByTimeAsync(700); expect(next).toHaveBeenCalledOnce(); expect(act).toHaveBeenCalledOnce();
  });
  test('fingers: each touch on the glass counts once', async () => {
    const { next, r } = await step({ id: 'fingers', do: 'fingers', text: T('Four fingers') }), glass = r.all(e => has(e, 'st-glass'))[0]; glass.getBoundingClientRect = () => ({ left: 0, top: 0, right: 320, bottom: 170, width: 320, height: 170 });
    for (const x of [58, 124, 192]) { fire(glass, 'pointerdown', { clientX: x, clientY: 70 }); await settle(); } expect(r.text).toContain('3 of 4'); fire(glass, 'pointerdown', { clientX: 258, clientY: 88 }); await vi.advanceTimersByTimeAsync(700); fire(glass, 'pointerdown', { clientX: 160, clientY: 88 }); await vi.advanceTimersByTimeAsync(700); expect(next).toHaveBeenCalledOnce();
  });
  test('photo and signature work with one tap', async () => {
    const a = await step({ id: 'photo', do: 'look', text: T('Take the photo') }); btn(a.r, 'Take the photo').click(); await vi.advanceTimersByTimeAsync(2600); expect(a.next).toHaveBeenCalledOnce();
    const b = await step({ id: 'sign', do: 'sign', text: T('Sign') }); b.r.all(e => has(e, 'btn-go'))[0].click(); await vi.advanceTimersByTimeAsync(900); expect(b.next).toHaveBeenCalledOnce();
  });
  test('the end of a whole task in the engine', async () => { const s = sampleStory('medical'); await s.play(); s.act('ticket'); s.next(); s.next(); expect(s.view.value.beat!.id).toBe('result-medical'); });
  test('every step draws in three languages', async () => { for (const l of LANGS) for (const b of SAMPLE.beats) if (b.t === 'task') for (const s of b.steps) { const { r } = await step(s, l); expect(r.text, `${s.id} ${l}`).toContain(s.text[l]); } });
});

describe('an evening out in the phone', () => {
  const ask = { id: 'club-way', t: 'choice', from: 'friend', chapter: '', day: 1, title: T('Club'), goal: T('Answer.'), ask: T('Drive or taxi?'), options: [{ id: 'drive', text: T('I drive'), reply: [{ who: 'friend', text: T('Juice it is.') }] }, { id: 'taxi', text: T('Taxi') }] } as unknown as Beat, note = { ...SAMPLE.beats.find(b => b.id === 'sms-eid')!, id: 'end', gives: undefined } as Beat;
  test('a choice runs without a story, and its reply shows the answer', async () => {
    const s = sampleStory(); s.skip(); s.visit('club', [ask, note], () => {}); await s.play(); expect(s.view.value.state).toBeNull(); expect(threads(SAMPLE, s.view.value)[0].who).toBe('friend');
    const draw = (root?: El) => put(h(Phone, { view: s.view.value, script: SAMPLE, name: 'Meera', onPlay() {}, onNext() {}, onChoose: (o: string) => s.choose(o), onRead() {}, onClose() {}, onAnswer() {}, onHangUp() {} }), 'en', true, root), r = draw(); await settle(); expect(r.text).toContain('Drive or taxi?');
    btn(r, 'I drive').click(); draw(r); await settle(); await vi.advanceTimersByTimeAsync(3000); expect(r.text).toContain('Juice it is.');
  });
});

/** Everything the life screens read from the game, with the real rules. */
const life = (o: Partial<Profile> = {}) => {
  const p = { name: 'Meera', money: 14200, level: 3, properties: [], home: null, cars: [], story: null, life: { ...newLife(), home: 'part-karama', deposit: 960 }, ...o } as unknown as Profile, profile = new Store(p), state = new Store(lifeOf(p)), go = vi.fn(), setHome = vi.fn(); profile.subscribe(q => state.set(lifeOf(q)));
  const api = { profile, properties: PROPERTIES, sights: { list: new Store([]) }, room() {}, orbit() {}, setHome, licensed: () => !p.story || p.story.licence === 'full', life: { state, go, move: (id: string) => { const n = moveTo(profile.value, id); if (n) profile.set(n); return !!n; }, closeNote() {} } }; extra.api = api; return { ...api, go, p };
};
const aed = formatter('en').money;
describe('homes', () => {
  test('opens at the next step and shows the bill', async () => { const { p } = life(), r = await show(h(Homes, {})), c = moveCost(p, 'deira'); expect(r.text).toContain('You live here'); for (const n of [c.first, c.deposit, c.keep]) expect(r.text).toContain(aed(n)); });
  test('moving in takes the money and the home', async () => { const { profile } = life({ money: 30000 }), r = await show(h(Homes, {})); btn(r, 'Move in').click(); expect(lifeOf(profile.value).home).toBe('deira'); expect(profile.value.money).toBe(30000 - 3300 - 1980 + 960); });
  test('missing money is told in missions, and nothing moves', async () => {
    const { p, profile } = life({ money: 3000 }), r = await show(h(Homes, {})), c = moveCost(p, 'deira'), pay = missionPay(p); expect(r.text).toContain(`You need ${aed(c.short)} more.`); expect(r.text).toContain(lw(Math.ceil(c.short / pay) === 1 ? 'mission1' : 'missions', 'en', { n: Math.ceil(c.short / pay), m: aed(pay) })); expect(() => btn(r, 'Move in')).toThrow(); expect(profile.value.money).toBe(3000);
  });
  test('the first weeks of the story keep the partition', async () => { life({ money: 90000, story: stateAt('sms-eid') as never }); const r = await show(h(Homes, {})); expect(r.text).toContain('Later in your story'); });
  test('an old home with the name of a rented one stays apart from it', async () => { const { setHome } = life({ properties: ['deira'] }), r = await show(h(Homes, {})); expect(r.all(e => e.attrs.role === 'radio').filter(e => e.text.includes('owned') || e.text.includes('Owned'))).toHaveLength(0); btn(r, 'A home you own').click(); await settle(); const old = r.all(e => e.attrs.role === 'radio' && !/^(Room|Map)$/.test(e.text)).at(-1)!; old.click(); await settle(); btn(r, 'Move in').click(); expect(setHome).toHaveBeenCalledWith('deira'); });
  test('every home appears on its step', async () => { life(); const r = await show(h(Homes, {})); for (const [n, title] of ([[1, 'Partition'], [3, 'One bedroom'], [4, 'Two bedrooms'], [5, 'A home you own']] as const)) { r.all(e => has(e, 'lf-head')).find(e => e.text.includes(title))!.click(); await settle(); expect(r.all(e => e.attrs.role === 'radio' && !e.text.match(/^(Room|Map)$/))).toHaveLength(homes().filter(q => q.step === n).length); } });
});
describe('going out', () => {
  test('club: taxi or juice, the zero rule in sight, the button names the whole price', async () => {
    const { go } = life(), r = await show(h(Out, {})); expect(r.text).toContain('Zero alcohol at the wheel'); const taxi = r.all(e => has(e, 'btn-go'))[0].text; btn(r, 'drink juice').click(); await settle(); const b = r.all(e => has(e, 'btn-go'))[0]; expect(b.text).toBe(`Go for ${aed(250)}`); expect(taxi).not.toBe(b.text); b.click(); expect(go).toHaveBeenCalledExactlyOnceWith('club', 'drive');
  });
  test('without a licence the car stays closed', async () => { life({ story: stateAt('sms-eid') as never }); const r = await show(h(Out, {})); expect(r.all(e => has(e, 'btn-go'))).toHaveLength(0); expect(r.text).toContain('Driving licence'); });
  test('no money, no evening', async () => { life({ money: 10 }); const r = await show(h(Out, {})); expect(r.all(e => has(e, 'btn-go'))).toHaveLength(0); expect(r.text).toContain('more.'); });
});
test('month note: every amount, a kind word when it was short, one button', async () => {
  const close = vi.fn(), note = { n: 2, wage: 8500, rent: 4500, food: 2600, rest: 1400, balance: 9000 }; for (const l of LANGS) { const r = await show(h(MonthNote, { note, onClose: close }), l), f = formatter(l); for (const n of [8500, 4500, 2600, 1400, 9000]) expect(r.text).toContain(f.money(n)); }
  const r = await show(h(MonthNote, { note: { ...note, rest: -900, balance: 0, late: true, movedTo: T('Studio') }, onClose: close })); expect(r.text).toContain('Arjun carried the boxes'); btn(r, 'Continue').click(); expect(close).toHaveBeenCalledOnce();
});
