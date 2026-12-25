import { h, render, type ComponentChildren } from 'preact';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Store } from '../src/core/store';
import type { Lang } from '../src/game/api';
import { LOOK, type StoryView } from '../src/game/story/types';
import { SAMPLE, sampleStory, stateAt } from '../src/ui/dev/storyMock';
import { Ctx, makeText, type UiCtx } from '../src/ui/ctx';
import { CallBar, CallScreen, CreateHero, Face, LicenceMoment, Phone, RideBar, StoryCard, StoryPlate, StoryScene, YardPanel } from '../src/ui/story';
import { calls, chapters, live, pause, pieces, steps, threads, verb, wallet } from '../src/ui/story/logic';
import { nameOf, people, say, w, words } from '../src/ui/story/words';

const LANGS: Lang[] = ['en', 'ar', 'hi'];

describe('words', () => {
  const all = [...Object.entries(words), ...Object.entries(people).flatMap(([k, p]) => [[`${k} name`, p.name], [`${k} role`, p.role]] as const)];
  const holes = (s: string) => [...s.matchAll(/\{\w+\}/g)].map(m => m[0]).sort().join();
  test('every string exists in three languages with the same blanks', () => { for (const [k, x] of all) for (const l of LANGS) { expect(x[l]?.trim(), `${k} ${l}`).toBeTruthy(); expect(holes(x[l]), `${k} ${l}`).toBe(holes(x.en)); } });
  test('Arabic is in Arabic, Hindi is in Hindi', () => { for (const [k, x] of all) { expect(x.ar, k).toMatch(/[\u0600-\u06ff]/); expect(x.hi, k).toMatch(/[\u0900-\u097f]/); } });
  test('plain style: no dash tricks and no filler words', () => { for (const [k, x] of all) { for (const l of LANGS) expect(x[l], `${k} ${l}`).not.toMatch(/[—–]/); expect(x.en, k).not.toMatch(/\b(can|may|just|that|very|really|actually|certainly|probably|basically|could|maybe|imagine|unlock|discover|embark|journey)\b/i); } });
  test('blanks and names', () => { expect(w('day', 'en', { n: 32 })).toBe('Day 32'); expect(say({ en: '{name}, hi {name}', ar: '', hi: '' }, 'en', 'Meera')).toBe('Meera, hi Meera'); expect(nameOf('hero', 'en', 'Meera')).toBe('Meera'); expect(nameOf('friend', 'ar')).toBe('أرجون'); });
});

const view = (at: string, o: Partial<StoryView> = {}): StoryView => ({ ...sampleStory(at).view.value, ...o });
describe('logic', () => {
  test('a waiting chat is unread and keeps its text back', () => { const [t] = threads(SAMPLE, view('chat-visa')); expect(t.who).toBe('hr'); expect(t.unread).toBe(true); expect(t.parts.map(p => p.beat.id)).toEqual(['chat-contract']); });
  test('a running chat shows its lines up to the current one', () => { const s = stateAt('chat-visa'); s.unread = []; const v = view('chat-visa', { state: s, line: 1 }); expect(live(v)).toMatchObject({ asks: false, over: false }); expect(live(v)!.shown).toHaveLength(2); expect(live(v)!.next!.who).toBe('hero'); expect(threads(SAMPLE, v)[0].parts.at(-1)!.lines).toHaveLength(2); });
  test('a done choice reads as question, answer and reply', () => { const t = threads(SAMPLE, view('chat-visa')).find(x => x.who === 'friend')!; expect(t.parts[0].lines.map(l => l.who)).toEqual(['friend', 'hero', 'friend']); });
  test('a choice asks until the player picks, then the reply runs', async () => {
    const s = sampleStory('choose-home'); await s.play(); expect(live(s.view.value)).toMatchObject({ asks: true, over: false }); s.choose('karama'); const l = live(s.view.value)!; expect(l.asks).toBe(false); expect(l.shown.map(x => x.who)).toEqual(['friend', 'hero', 'friend']); expect(l.over).toBe(true); s.next(); expect(s.view.value.beat!.id).toBe('card-month');
  });
  test('a picked option without a running reply is open again, as after a reload', () => { const s = stateAt('choose-home'); s.choices['choose-home'] = 'karama'; expect(live(view('choose-home', { state: s, line: -1 }))!.asks).toBe(true); });
  test('calls: the waiting one first, later ones stay secret', () => { expect(calls(SAMPLE, view('call-flat')).map(c => c.waiting)).toEqual([true]); expect(calls(SAMPLE, view('land-scene'))).toEqual([]); });
  test('the wallet fills with the story', () => { const have = (b: string) => wallet(SAMPLE, stateAt(b)).filter(d => d.day !== null).map(d => d.id); expect(have('land-scene')).toEqual([]); expect(have('file-open')).toEqual(['contract', 'visa', 'eid']); expect(have('chat-car')).toEqual(['contract', 'visa', 'eid', 'learner', 'licence']); });
  test('the way to the licence', () => {
    const at = (b: string) => steps(SAMPLE, stateAt(b)).map(s => s.status[0]).join(''); expect(at('call-flat')).toBe('lllllll'); expect(at('file-open')).toBe('nllllll'); expect(at('theory-test')).toBe('dddnlll'); expect(at('lesson-1')).toBe('ddddnll'); expect(at('road-test')).toBe('dddddnl'); expect(at('chat-car')).toBe('ddddddd'); expect(at('')).toBe('ddddddd');
    const theory = steps(SAMPLE, stateAt('road-test'))[3]; expect(theory.day).toBe(41); expect(theory.test).toMatchObject({ tries: 2, best: 89 });
  });
  test('a script without the first steps still counts right', () => { const cut = { ...SAMPLE, beats: SAMPLE.beats.filter(b => !/^(file|eye|lecture)/.test(b.id)) }; expect(steps(cut, stateAt('sms-eid')).every(s => s.status === 'later')).toBe(true); expect(steps(cut, stateAt('lesson-1')).map(s => s.status[0]).join('')).toBe('ddddnll'); });
  test('chapters', () => { expect(chapters(SAMPLE, stateAt('theory-test')).map(c => c.status)).toEqual(['done', 'done', 'now', 'later']); expect(chapters(SAMPLE, stateAt('')).every(c => c.status === 'done')).toBe(true); });
  test('one verb for each kind of beat', () => { for (const b of SAMPLE.beats) for (const l of LANGS) expect(w(verb(b), l), b.id).toBeTruthy(); expect(verb(SAMPLE.beats[0], true)).toBe('again'); });
  test('pauses stay short, words stay whole', () => { expect(pause('', 'a')).toBe(1100); expect(pause('x'.repeat(999), 'x'.repeat(999))).toBe(5400); for (const b of SAMPLE.beats) for (const l of LANGS) expect(pieces(b.goal[l]).join('')).toBe(b.goal[l]); });
});

/** The few parts of a page that Preact touches, so the components run without a browser. */
class El {
  childNodes: El[] = []; parentNode: El | null = null; attrs: Record<string, string> = {}; style: Record<string, unknown> & { setProperty(k: string, v: string): void } = { setProperty(k, v) { this[k] = v; } }; l?: Record<string, unknown>; data = ''; scrollHeight = 0; clientHeight = 0; scrollTop = 0; dataset = {};
  constructor(readonly localName: string, readonly nodeType = 1, readonly namespaceURI = 'http://www.w3.org/1999/xhtml') {}
  get nodeName() { return this.localName; } get ownerDocument() { return doc; } get firstChild() { return this.childNodes[0] ?? null; } get nextSibling(): El | null { const s = this.parentNode?.childNodes ?? []; return s[s.indexOf(this) + 1] ?? null; }
  insertBefore(c: El, ref: El | null) { c.remove(); const i = ref ? this.childNodes.indexOf(ref) : -1; this.childNodes.splice(i < 0 ? this.childNodes.length : i, 0, c); c.parentNode = this; return c; }
  appendChild(c: El) { return this.insertBefore(c, null); } removeChild(c: El) { c.remove(); return c; } remove() { const p = this.parentNode; if (p) { p.childNodes.splice(p.childNodes.indexOf(this), 1); this.parentNode = null; } }
  setAttribute(k: string, v: string) { this.attrs[k] = String(v); } setAttributeNS(_: string, k: string, v: string) { this.attrs[k] = String(v); } removeAttribute(k: string) { delete this.attrs[k]; } contains() { return false; }
  on: Record<string, (e: unknown) => void> = {}; addEventListener(k: string, f: (e: unknown) => void) { this.on[k.toLowerCase()] = f; } removeEventListener(k: string) { delete this.on[k.toLowerCase()]; }
  focus() { doc.activeElement = this; } getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
  get text(): string { return this.nodeType === 3 ? this.data : this.childNodes.map(c => c.text).join(''); }
  all(f: (e: El) => boolean): El[] { return this.childNodes.flatMap(c => c.nodeType === 1 ? [...f(c) ? [c] : [], ...c.all(f)] : []); }
  cls() { return ` ${this.attrs.class ?? (this as unknown as { className?: string }).className ?? ''} `; }
  click() { let stop = false, at: El | null = this; const e = { type: 'click', target: this, stopPropagation() { stop = true; }, preventDefault() {} }; while (at && !stop) { at.on.click?.call(at, e); at = at.parentNode; } }
}
const doc = { activeElement: null as El | null, body: null as unknown as El, createElement: (n: string) => new El(n), createElementNS: (ns: string, n: string) => new El(n, 1, ns), createTextNode: (s: string) => { const e = new El('#text', 3); e.data = String(s); return e; }, addEventListener() {}, removeEventListener() {} };

const ctx = (lang: Lang, still = true): UiCtx => {
  const settings = { lang, reduceMotion: still, touchSwap: false } as UiCtx['settings'], api = { profile: new Store({ name: 'Meera', story: null }), districtName: (s: string) => s } as unknown as UiCtx['api'];
  return { api, settings, input: 'touch', tab: '', ...makeText(lang, api), toast() {}, watch() {}, open() {}, back() {} };
};
const settle = async () => { for (let i = 0; i < 4; i++) await vi.advanceTimersByTimeAsync(20); };
let keys: ((e: unknown) => void)[] = [];
const roots = new Set<El>();
const put = (node: ComponentChildren, lang: Lang = 'en', still = true, root = new El('div')) => { roots.add(root); render(h(Ctx.Provider, { value: ctx(lang, still) }, node), root as unknown as HTMLElement); return root; };
const show = async (...a: Parameters<typeof put>) => { const root = put(...a); await settle(); return root; };
const has = (e: El, c: string) => e.cls().includes(` ${c} `), btn = (r: El, text: string) => { const b = r.all(e => e.localName === 'button' && (e.text.includes(text) || (e.attrs['aria-label'] ?? '').includes(text)))[0]; if (!b) throw new Error(`no button "${text}" in: ${r.text}`); return b; };
beforeEach(() => { vi.useFakeTimers(); keys = []; vi.stubGlobal('document', doc); doc.body = new El('body'); doc.activeElement = null; vi.stubGlobal('requestAnimationFrame', (f: (n: number) => void) => setTimeout(() => f(0), 16)); vi.stubGlobal('cancelAnimationFrame', clearTimeout); vi.stubGlobal('addEventListener', (k: string, f: (e: unknown) => void) => { if (k === 'keydown') keys.push(f); }); vi.stubGlobal('removeEventListener', (_: string, f: (e: unknown) => void) => { keys = keys.filter(x => x !== f); }); });
// Preact plans its effects once per round, so every page closes before the clock goes back.
afterEach(async () => { for (const r of roots) render(null, r as unknown as HTMLElement); roots.clear(); await settle(); vi.useRealTimers(); vi.unstubAllGlobals(); });
const press = (key: string, repeat = false) => { for (const f of [...keys]) f({ key, repeat, preventDefault() {} }); };

describe('components', () => {
  test('a scene goes on with a tap, the button and Space, and shows its log', async () => {
    const s = sampleStory(); await s.play(); const next = vi.fn(), skip = vi.fn(), r = await show(h(StoryScene, { view: s.view.value, name: 'Meera', onNext: next, onSkipScene: skip }));
    expect(r.text).toContain('Meera! Welcome to Dubai.'); expect(r.text).toContain('Arjun'); btn(r, 'Next').click(); expect(next).toHaveBeenCalledTimes(1); r.childNodes[0].click(); expect(next).toHaveBeenCalledTimes(2); doc.activeElement = null; press(' '); press('Enter'); press('Enter', true); expect(next).toHaveBeenCalledTimes(4);
    btn(r, 'Skip').click(); expect(skip).not.toHaveBeenCalled(); await settle(); btn(r, 'Skip').click(); expect(skip).toHaveBeenCalledTimes(1);
    btn(r, 'Past lines').click(); await settle(); expect(r.all(e => e.attrs.role === 'dialog')).toHaveLength(1); r.childNodes[0].click(); expect(next).toHaveBeenCalledTimes(4);
  });
  test('the first press shows the whole line, the second goes on', async () => { const s = sampleStory(); await s.play(); const next = vi.fn(), r = await show(h(StoryScene, { view: s.view.value, name: 'Meera', onNext: next, onSkipScene() {} }), 'en', false); btn(r, 'Next').click(); expect(next).not.toHaveBeenCalled(); await settle(); expect(r.all(e => has(e, 'st-rest'))[0].text).toBe(''); btn(r, 'Next').click(); expect(next).toHaveBeenCalledTimes(1); });
  test('the card names the day', async () => { const next = vi.fn(), b = SAMPLE.beats.find(x => x.t === 'card')!, r = await show(h(StoryCard, { beat: b as never, onNext: next }), 'hi'); expect(r.text).toContain('एक महीने बाद'); expect(r.text).toContain('दिन 32'); btn(r, 'जारी').click(); expect(next).toHaveBeenCalledTimes(1); });

  const phone = async (at: string, o: { play?: boolean; lang?: Lang } = {}) => {
    const s = sampleStory(at), on = { onPlay: vi.fn(() => void s.play()), onNext: vi.fn(() => s.next()), onChoose: vi.fn((x: string) => s.choose(x)), onRead: vi.fn((x: string) => s.read(x)), onClose: vi.fn(), onAnswer: vi.fn(() => s.answer()), onHangUp: vi.fn(() => s.hangUp()) }, r = new El('div'); if (o.play) await s.play();
    const draw = () => put(h(Phone, { view: s.view.value, script: SAMPLE, name: 'Meera', ...on }), o.lang, true, r); s.view.subscribe(draw); draw(); await settle(); return { s, on, r };
  };
  test('home shows the goal, one amber button and four apps', async () => { const { r, on } = await phone('road-test'); expect(r.text).toContain('Pass the road test'); expect(r.all(e => has(e, 'btn-go'))).toHaveLength(1); for (const a of ['Messages', 'Calls', 'Documents', 'To do']) btn(r, a); btn(r, 'Start road test').click(); expect(on.onPlay).toHaveBeenCalledTimes(1); btn(r, 'Close phone').click(); expect(on.onClose).toHaveBeenCalledTimes(1); });
  test('a chat plays by itself to the last message and then waits for Continue', async () => {
    const { s, on, r } = await phone('chat-visa', { play: true }); expect(r.text).toContain('Your residence visa is ready'); expect(r.text).not.toContain('Your salary'); expect(r.text).toContain('Game item, not a real document');
    await vi.advanceTimersByTimeAsync(3000); await settle(); expect(r.text).toContain('Your salary'); btn(r, 'Send').click(); await settle(); expect(s.view.value.line).toBe(2); await vi.advanceTimersByTimeAsync(60000); await settle(); expect(s.view.value.line).toBe(3); const n = on.onNext.mock.calls.length; await vi.advanceTimersByTimeAsync(60000); expect(on.onNext).toHaveBeenCalledTimes(n);
    btn(r, 'Continue').click(); await settle(); expect(s.view.value.beat!.id).toBe('sms-eid');
  });
  test('an unread chat opens from the list', async () => { const { on, r } = await phone('chat-visa'); btn(r, 'Messages').click(); await settle(); expect(r.text).toContain('New message'); expect(r.text).not.toContain('residence visa'); btn(r, 'Leena').click(); await settle(); expect(on.onRead).toHaveBeenCalledWith('chat-visa'); expect(on.onPlay).toHaveBeenCalledTimes(1); expect(r.text).toContain('Your residence visa is ready'); });
  test('a choice shows notes and prices, and its reply', async () => { const { on, r } = await phone('choose-home', { play: true }); expect(r.text).toContain('Close to Arjun and the metro.'); expect(r.text).toMatch(/You pay AED 9,000/); btn(r, 'Karama studio').click(); await settle(); expect(on.onChoose).toHaveBeenCalledWith('karama'); expect(r.text).toContain('Now we are neighbours'); btn(r, 'Continue'); });
  test('a call rings, is answered and runs line by line', async () => { const { on, r, s } = await phone('call-flat', { play: true }); expect(r.text).toContain('Incoming call'); btn(r, 'Answer').click(); await settle(); expect(on.onAnswer).toHaveBeenCalled(); expect(r.text).toContain('I found two flats'); btn(r, 'Next').click(); await settle(); expect(r.text).toContain('And the other one?'); btn(r, 'Hang up').click(); await settle(); expect(s.view.value.beat!.id).toBe('call-flat'); btn(r, 'Call back'); });
  test('past calls, documents and the way to the licence', async () => {
    const { r } = await phone('road-test'); btn(r, 'Calls').click(); await settle(); btn(r, 'Arjun').click(); await settle(); expect(r.text).toContain('I found two flats'); btn(r, 'Back').click(); await settle(); btn(r, 'Back').click(); await settle();
    btn(r, 'Documents').click(); await settle(); expect(r.text).toContain('4 of 5'); expect(r.text.match(/Game item, not a real document/g)).toHaveLength(4); expect(r.text).toContain('Not in your wallet yet'); btn(r, 'Back').click(); await settle();
    btn(r, 'To do').click(); await settle(); expect(r.text).toContain('no official RTA product'); expect(r.text).toContain('Tries: 2. Best: 89%'); expect(r.all(e => e.attrs['aria-current'] === 'step')).toHaveLength(2);
  });
  test('the menu plate: goal, unread count, a kind word after a failed try, nothing without a story', async () => {
    const play = vi.fn(), open = vi.fn(), at = (v: StoryView, l?: Lang) => show(h(StoryPlate, { view: v, onPlay: play, onPhone: open }), l); let r = await at(view('chat-visa')); expect(r.text).toContain('Read the news about your visa.'); btn(r, 'Unread messages: 1').click(); expect(open).toHaveBeenCalled(); btn(r, 'Read message').click(); expect(play).toHaveBeenCalled();
    r = await at(view('road-test', { failed: true })); expect(r.text).toContain('You changed lanes without a signal.'); btn(r, 'Try again'); r = await at(view('yard-test', { failed: true })); expect(r.text).toContain(w('failed', 'en')); r = await at({ ...view('road-test'), state: null, beat: null }); expect(r.text).toBe(''); r = await at({ ...view('road-test'), beat: null, chapter: null }); expect(r.text).toContain('The story is complete');
  });
  test('voices during a drive have no Next button', async () => { const line = SAMPLE.beats.find(b => b.id === 'lesson-1')! as unknown as { lines: never[] }, no = () => {}, r = await show(h(CallBar, { who: 'instructor', ringing: false, line: line.lines[0], name: '', onAnswer: no, onHangUp: no })); expect(r.text).toContain('Slow down before the crossing'); expect(r.all(e => e.localName === 'button')).toHaveLength(0); const a = vi.fn(), q = await show(h(CallBar, { who: 'friend', ringing: true, line: null, name: '', onAnswer: a, onHangUp: no })); btn(q, 'Answer').click(); expect(a).toHaveBeenCalled(); });
  test('the character creator changes one thing at a time', async () => { const change = vi.fn(), done = vi.fn(), r = await show(h(CreateHero, { look: LOOK, name: 'Meera', onChange: change, onDone: done })); btn(r, 'Skin tone 1').click(); expect(change).toHaveBeenLastCalledWith({ ...LOOK, skin: 0 }); btn(r, 'Hair').click(); await settle(); btn(r, 'Bun').click(); expect(change).toHaveBeenLastCalledWith({ ...LOOK, hair: 4 }); btn(r, 'Turban'); btn(r, 'Clothes').click(); await settle(); btn(r, 'Kurta').click(); expect(change).toHaveBeenLastCalledWith({ ...LOOK, outfit: 3 }); btn(r, 'This is me').click(); expect(done).toHaveBeenCalled(); });
  test('licence, yard panel, ride bar, call screen and all portraits draw in three languages', async () => {
    const no = () => {}; for (const l of LANGS) {
      expect((await show(h(LicenceMoment, { name: 'Meera', onDone: no }), l)).text).toContain(w('game_item', l)); expect((await show(h(YardPanel, { yard: { task: 'hill', title: 'T', text: 'X', tries: 1, score: 88.4, test: false } }), l)).text).toContain('88'); expect((await show(h(YardPanel, { yard: null }), l)).text).toBe('');
      const skip = vi.fn(); btn(await show(h(RideBar, { onSkip: skip }), l), w('ride_skip', l)).click(); expect(skip).toHaveBeenCalled(); expect((await show(h(CallScreen, { who: 'hr', ringing: true, line: null, name: '', onAnswer: no, onHangUp: no, onNext: no }), l)).text).toContain(nameOf('hr', l));
      for (const who of ['hero', 'system', ...Object.keys(people)] as const) expect((await show(h(Face, { who: who as 'hr', alone: true, name: 'Meera' }), l)).all(e => e.attrs.role === 'img')[0].attrs['aria-label']).toBe(nameOf(who as 'hr', l, 'Meera'));
    }
  });
});
