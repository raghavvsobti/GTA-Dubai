import { describe, expect, test, vi } from 'vitest';
import { AHEAD, GAP, heard, PAUSE, QUIET, RIDE, rideTime, Story, type Host } from '../src/game/story/engine';
import { LOOK, type Beat, type Script, type StoryState, type Text } from '../src/game/story/types';
import { mergeProfiles } from '../server/merge';
import { newProfile, readProfile } from '../src/game/save';

const T = (en: string): Text => ({ en, ar: en, hi: en }), L = (...en: string[]) => en.map(e => ({ who: 'friend' as const, text: T(e) }));
const base = (id: string, o: object = {}) => ({ id, chapter: 'c', day: 1, title: T(id), goal: T(id), ...o });
const beats = [
  base('land', { t: 'scene', at: { name: '', x: 0, y: 0, kind: 'point' }, hour: 18, cast: [], lines: L('a', 'b') }), base('ring', { t: 'call', from: 'friend', lines: L('c', 'd'), money: -100 }), base('taxi', { t: 'ride', mission: 's-taxi', lines: L('e') }),
  base('flat', { t: 'choice', from: 'friend', ask: T('?'), options: [{ id: 'x', text: T('x'), money: -500, home: 'deira', reply: L('ok', 'go') }, { id: 'y', text: T('y') }] }), base('file', { t: 'chat', from: 'friend', lines: L('f'), gives: 'learner' }),
  base('paper', { t: 'theory', kind: 'practice' }), base('exam', { t: 'theory', kind: 'test' }), base('cones', { t: 'yard', tasks: ['hill'], test: true }), base('road', { t: 'drive', mission: 's-road', pass: 80, exam: 'road', gives: 'licence', lines: L('left', 'right') }), base('end', { t: 'card', text: T('.') }),
] as Beat[];
const script: Script = { chapters: [{ id: 'c', title: T('c'), place: T('p') }], beats };
function setup() {
  let s: StoryState | null = null; const log: string[] = [], purse = { money: 6000, home: 'karama' };
  const host: Host = { load: () => s, save: (q, o = {}) => { s = q; purse.money += o.money ?? 0; purse.home = o.home ?? purse.home; }, show: (k, b) => { log.push(`${k}:${b?.id ?? ''}`); }, drive: async b => { log.push(`drive:${b.id}`); } };
  const y = new Story(script, host); y.begin(LOOK); return { y, log, purse, state: () => s! };
}
const DONE = { completed: true, score: 95, critical: false, km: 3, min: 8 };

describe('story', () => {
  test('from landing to the licence, step by step', async () => {
    const { y, log, purse, state } = setup(); expect(y.licence).toBe('none'); expect(y.view.value.beat!.id).toBe('land');
    await y.play(); expect(log.at(-1)).toBe('scene:land'); expect(y.view.value.line).toBe(0); y.next(); y.next();
    expect(log.at(-1)).toBe('phone:ring'); expect(y.view.value.call).toMatchObject({ ringing: true, line: null }); y.next(); expect(y.view.value.beat!.id).toBe('ring'); y.answer(); expect(y.view.value.call!.line!.text.en).toBe('c'); y.next(); y.next(); expect(purse.money).toBe(5900);
    expect(log.at(-1)).toBe('drive:taxi'); // a talk leads straight into the ride: no stop at the menu between two parts
    expect(y.result(DONE)).toBe(true); expect(y.flows).toBe(true); expect(state().unread).toEqual(['flat']);
    await y.play(); expect(state().unread).toEqual([]); y.next(); expect(y.view.value.beat!.id).toBe('flat'); y.choose('x'); y.choose('y'); expect(purse).toEqual({ money: 5400, home: 'deira' }); y.next(); expect(y.view.value.beat!.id).toBe('flat'); y.next();
    expect(log.at(-1)).toBe('phone:file'); y.next(); expect(y.licence).toBe('learner'); await y.play(); y.theory(40, false); await y.play(); y.theory(50, false); expect(y.view.value.beat!.id).toBe('exam'); expect(y.view.value.failed).toBe(true); await y.play(); expect(y.view.value.failed).toBe(false); y.theory(90, true);
    expect(state().tests.theory).toEqual({ tries: 2, best: 90, passed: true }); await y.play(); expect(y.result({ ...DONE, critical: true })).toBe(false); expect(y.result(DONE)).toBe(true);
    await y.play(); expect(y.result({ ...DONE, score: 70 })).toBe(false); expect(y.licence).toBe('learner'); expect(y.result(DONE)).toBe(true); expect(y.licence).toBe('full'); expect(state().tests.road).toEqual({ tries: 2, best: 95, passed: true });
    await y.play(); y.next(); expect(state().beat).toBe(''); expect(y.view.value.progress).toBe(1); expect(y.view.value.beat).toBeNull();
  });
  test('the person beside you talks along the way, one line at a time', async () => {
    const { y } = setup(); y.view.value.state!.beat = 'road'; await y.play(); y.rewind(); const seen: string[] = []; for (let i = 0; i <= 600; i++) { y.tick(.1, i / 600); const l = y.view.value.call?.line?.text.en; if (l && seen.at(-1) !== l) seen.push(l); } expect(seen).toEqual(['left', 'right']);
  });
  test('a task goes step by step, hands first, and a skip ends it', async () => {
    const step = (id: string, d: string) => ({ id, do: d, text: T(id), say: L('before')[0], after: L('after')[0] }), room = { t: 'task', at: { name: '', x: 0, y: 0, kind: 'point' }, room: 'blood-room', hour: 9, cast: [], steps: [step('arm', 'press'), step('press', 'hold')] };
    let s: StoryState | null = null; const log: string[] = [], y = new Story({ ...script, beats: [base('medical', room), base('again', room), base('end', { t: 'card', text: T('.') })] as Beat[] }, { load: () => s, save: q => { s = q; }, show: (k, b) => { log.push(`${k}:${b?.id}`); }, act: k => { log.push(`act:${k}`); }, drive: async () => {} });
    y.begin(LOOK); expect(y.step()).toBeNull(); y.next(); expect(y.view.value.beat!.id).toBe('medical'); await y.play(); expect(log.at(-1)).toBe('scene:medical'); expect([y.view.value.line, y.step()!.id, y.view.value.acted]).toEqual([0, 'arm', false]);
    y.act('press'); expect(y.view.value.acted).toBe(false); y.act('arm'); y.act('arm'); expect(log.filter(l => l === 'act:arm')).toHaveLength(1); expect(y.view.value.acted).toBe(true); y.next(); expect([y.view.value.line, y.step()!.id, y.view.value.acted]).toEqual([1, 'press', false]);
    y.next(); expect(y.view.value.beat!.id).toBe('again'); expect(y.flows).toBe(true); expect(y.view.value.line).toBe(0); y.skipScene(); expect(Object.keys(s!.done)).toEqual(['medical', 'again']); expect(y.view.value.beat!.id).toBe('end');
  });
  test('a beat with a condition plays only after its option', async () => {
    for (const [pick, want] of [['x', 'wet'], ['y', 'dry']]) { let s: StoryState | null = null; const y = new Story({ ...script, beats: [beats[3], base('wet', { t: 'card', text: T('.'), when: { choice: 'flat', is: ['x'] } }), base('dry', { t: 'card', text: T('.') })] as Beat[] }, { load: () => s, save: q => { s = q; }, show: () => {}, drive: async () => {} }); y.begin(LOOK); await y.play(); y.choose(pick); y.skipScene(); while (y.view.value.beat!.id === 'flat') y.next(); expect(y.view.value.beat!.id).toBe(want); }
  });
  test('a choice that was paid before a reload is not paid twice', async () => { const { y, purse, state } = setup(); state().beat = 'flat'; await y.play(); y.choose('x'); expect(purse.money).toBe(5500); await y.play(); y.choose('x'); expect(purse.money).toBe(5500); await y.play(); y.choose('y'); expect(purse.money).toBe(6000); });
  test('an outing plays beside the story and pays only at its end', async () => {
    const { y, log, state } = setup(), out = [base('go', { t: 'drive', mission: 's-club', pass: 0, lines: L('a'), when: { choice: 'way', is: ['drive'] } }), base('cab', { t: 'ride', mission: 's-club', lines: L('a'), when: { choice: 'way', is: ['taxi'] } }), base('floor', { t: 'scene', at: { name: '', x: 0, y: 0, kind: 'point' }, room: 'club', hour: 22, cast: [], lines: L('b') })] as Beat[], end = vi.fn(), before = JSON.stringify(state());
    await y.visit('club', out, end, { way: 'taxi' }); expect(log.at(-1)).toBe('drive:cab'); expect(y.view.value.visit).toBe('club'); expect(y.result(DONE)).toBe(true); expect(y.view.value.beat!.id).toBe('floor'); y.leaveVisit(); expect(end).not.toHaveBeenCalled(); expect(y.view.value.beat!.id).toBe('land');
    await y.visit('club', out, end, { way: 'drive' }); expect(y.result({ ...DONE, completed: false })).toBe(false); expect(y.view.value.failed).toBe(true); await y.play(); y.result(DONE); await y.play(); y.next(); expect(end).toHaveBeenCalledExactlyOnceWith({ choices: { way: 'drive' }, money: 0 }); expect(log.at(-1)).toBe('menu:'); expect(y.view.value.visit).toBe(''); expect(JSON.stringify(state())).toBe(before);
    const skipped = setup(); skipped.y.skip(); await skipped.y.visit('club', out, end, { way: 'taxi' }); skipped.y.result(DONE); await skipped.y.play(); skipped.y.next(); expect(end).toHaveBeenCalledTimes(2);
  });
  test('one press ends a scene, a call, a chat and a card, and a choice stays open', async () => {
    const { y, state } = setup(); await y.play(); y.skipTalk(); expect(y.view.value.beat!.id).toBe('ring'); y.skipTalk(); expect(y.view.value.beat!.id).toBe('taxi'); y.result({ ...DONE, completed: false }); await y.play(); expect(y.view.value.beat!.id).toBe('flat');
    y.skipTalk(); expect(y.view.value.beat!.id).toBe('flat'); y.choose('y'); expect(y.view.value.beat!.id).toBe('file'); y.skipTalk(); expect(y.licence).toBe('learner'); for (const k of ['paper', 'exam', 'cones', 'road']) state().done[k] = 'x'; state().beat = 'end'; await y.play(); y.skipTalk(); expect(state().beat).toBe('');
  });
  test('the end of a part says what it brought, and the next part is prepared while one plays', async () => {
    let s: StoryState | null = null; const ready: string[] = [], y = new Story({ ...script, beats: [beats[1], beats[3], base('file', { t: 'chat', from: 'friend', lines: L('f'), gives: 'learner', opens: T('Lessons on the road') }), beats[9]] as Beat[] }, { load: () => s, save: q => { s = q; }, show: () => {}, drive: async () => {}, prepare: b => { ready.push(b.id); } });
    y.begin(LOOK); expect(y.view.value.won).toBeNull(); await y.play(); expect(ready).toEqual(['flat']); y.skipTalk(); expect(y.view.value.won).toEqual({ beat: 'ring', money: -100, opens: null }); expect(ready).toEqual(['flat', 'file']);
    y.choose('x'); y.next(); y.next(); expect(y.view.value.won).toEqual({ beat: 'flat', money: -500, opens: null }); y.next(); expect(y.view.value.won).toEqual({ beat: 'file', money: 0, gives: 'learner', opens: T('Lessons on the road') }); expect(y.view.value.beat!.id).toBe('end'); expect(ready.at(-1)).toBe('end');
  });
  test('a line by the clock stays as long as its recorded voice, with a breath, and never over 9 seconds', async () => {
    const shown = async (clip?: number) => { let s: StoryState | null = null; const y = new Story(script, { load: () => s, save: q => { s = q; }, show: () => {}, drive: async () => {}, ...(clip === undefined ? {} : { spoken: () => clip }) }); y.begin(LOOK); s!.beat = 'taxi'; await y.play(); y.rewind(); let t = 0, from = -1; while (t < 40) { y.tick(.05, 0); t += .05; const on = !!y.view.value.call; if (on && from < 0) from = t; if (!on && from >= 0) return t - from; } return -1; };
    const rule = heard(L('e')[0]); expect(await shown()).toBeCloseTo(rule, 0); expect(await shown(0)).toBeCloseTo(rule, 0); expect(await shown(1)).toBeCloseTo(rule, 0);
    expect(await shown(6)).toBeCloseTo(6.4, 0); expect(await shown(6)).toBeGreaterThan(6); expect(await shown(20)).toBeCloseTo(9, 0);
  });
  test('a ride talks by the clock and ends by itself within 25 seconds, and a skipped ride counts', async () => {
    const { y, state } = setup(); state().beat = 'taxi'; await y.play(); y.rewind(); let t = 0, over = false; const seen: number[] = []; while (!over && t < 60) { over = y.tick(.05, 0); t += .05; if (y.view.value.call && !seen.length) seen.push(t); }
    expect(seen[0]).toBeCloseTo(GAP, 0); expect(t).toBeCloseTo(rideTime(L('e')), 0); expect(t).toBeLessThanOrEqual(RIDE); expect(heard(L('e')[0])).toBe(3); expect(rideTime(L(...Array(9).fill('x'.repeat(90))))).toBe(RIDE);
    expect(y.result({ ...DONE, completed: false })).toBe(true); expect(state().beat).toBe('flat'); y.rewind(); expect(y.tick(1, 0)).toBe(false);
    // Without a word the ride still ends, at the limit.
    let s: StoryState | null = null; const q = new Story({ ...script, beats: [base('quiet', { t: 'ride', mission: 's', lines: [] }), beats[9]] as Beat[] }, { load: () => s, save: v => { s = v; }, show: () => {}, drive: async () => {} }); q.begin(LOOK); await q.play(); q.rewind(); expect(q.tick(RIDE - 1, 0)).toBe(false); expect(q.tick(1.1, 0)).toBe(true);
  });
  test('a look ahead counts with every end and leaves no mark on the lessons or the tests', async () => {
    let s: StoryState | null = null; const log: string[] = [], y = new Story({ ...script, beats: [base('later', { t: 'drive', mission: 's-later', pass: 0, ahead: true, lines: L('one', 'two') }), beats[9]] as Beat[] }, { load: () => s, save: q => { s = q; }, show: k => { log.push(k); }, drive: async () => { log.push('drive'); } });
    y.begin(LOOK); await y.play(); expect(log).toEqual(['drive']); expect(y.licence).toBe('none'); expect(y.result({ completed: false, score: 0, critical: true, km: 1, min: 1 })).toBe(true); expect(s!.beat).toBe('end'); expect(s!.lessons).toEqual({ km: 0, min: 0 }); expect(s!.tests.road.tries).toBe(0); expect(y.view.value.failed).toBe(false); expect(s!.done).toEqual({}); // no mark: it is not the past
    // It talks by the clock after a quiet start, and the cut comes by itself.
    y.begin(LOOK); await y.play(); y.rewind(); const at: number[] = []; let t = 0, cut = false; while (!cut && t < 200) { cut = y.tick(.1, 0); t += .1; const l = y.view.value.call?.line?.text.en; if (l && at.length < (l === 'one' ? 1 : 2)) at.push(t); } expect(at[0]).toBeGreaterThan(QUIET); expect(at[1] - at[0]).toBeGreaterThan(PAUSE); expect(t).toBeCloseTo(AHEAD, 0); expect(s!.beat).toBe('later'); y.result({ ...DONE, completed: true }); expect(s!.beat).toBe('end'); y.skipTalk(); expect(s!.beat).toBe('');
  });
  test('the voice in the yard follows the clock', async () => {
    let s: StoryState | null = null; const y = new Story({ ...script, beats: [base('cones', { t: 'yard', tasks: ['brake'], test: false, lines: L('slow', 'now brake') }), beats[9]] as Beat[] }, { load: () => s, save: q => { s = q; }, show: () => {}, drive: async () => {} });
    y.begin(LOOK); await y.play(); y.rewind(); const seen: string[] = []; for (let i = 0; i < 300; i++) { expect(y.tick(.1, 0)).toBe(false); const l = y.view.value.call?.line?.text.en; if (l && seen.at(-1) !== l) seen.push(l); } expect(seen).toEqual(['slow', 'now brake']);
  });
  test('a save that waits at a part that left the script goes on at the part that took its place', () => {
    let s: StoryState | null = null; const moved = { old: 'gone', gone: 'cones', first: 'land', lost: 'nowhere' }, y = new Story({ ...script, moved }, { load: () => s, save: q => { s = q; }, show: () => {}, drive: async () => {} }); y.begin(LOOK);
    s = { ...s!, beat: 'old' }; expect(y.beat!.id).toBe('cones'); y.refresh(); expect(s!.beat).toBe('cones'); expect(s!.licence).toBe('learner'); // the permit lies behind this part
    s = { ...s!, beat: 'first', licence: 'none' }; y.refresh(); expect([s!.beat, s!.licence]).toEqual(['land', 'none']); s = { ...s!, beat: 'gone', licence: 'full' }; y.refresh(); expect([s!.beat, s!.licence]).toEqual(['cones', 'full']);
    s = { ...s!, beat: 'lost' }; y.refresh(); expect(y.beat).toBeNull(); expect(s!.beat).toBe('lost'); s = { ...s!, beat: '' }; y.refresh(); expect(s!.beat).toBe('');
  });
  test('a save from an older order plays the parts that moved in front of it and no part twice', async () => {
    // Older order: land, ring, file, taxi. The save waits at taxi and has file behind it, flat is new in front of it.
    const { y, state } = setup(); Object.assign(state(), { beat: 'taxi', licence: 'learner', done: { land: 'x', ring: 'x', file: 'x' } }); await y.play(); y.result(DONE); expect(state().beat).toBe('flat'); await y.play(); y.choose('y'); expect(state().beat).toBe('paper'); expect(Object.keys(state().done)).toEqual(['land', 'ring', 'file', 'taxi', 'flat']);
    // A save that waits at a part which moved back: the parts between come first, then the story goes on behind it.
    const z = setup(); Object.assign(z.state(), { beat: 'cones', done: { land: 'x', ring: 'x' } }); await z.y.play(); z.y.result(DONE); expect(z.state().beat).toBe('taxi'); z.y.result(DONE); await z.y.play(); z.y.choose('y'); z.y.skipTalk(); z.y.theory(0, false); z.y.theory(90, true); expect(z.state().beat).toBe('road');
  });
  test('hanging up keeps the call open', async () => { const { y, log } = setup(); await y.play(); y.next(); y.next(); y.hangUp(); expect(log.at(-1)).toBe('menu:null'.replace('null', '')); expect(y.view.value.beat!.id).toBe('ring'); expect(y.view.value.call).toBeNull(); });
  test('a player without a story has a licence', () => { const { y } = setup(); y.skip(); expect(y.licence).toBe('full'); expect(y.view.value.state).toBeNull(); });
  test('old saves keep their licence, and two devices keep the further story', () => {
    const p = newProfile('A'), { story: _s, ...old } = p; void _s; expect(readProfile(JSON.stringify(old))!.story ?? null).toBeNull(); const { y, state } = setup(); const a = { ...p, story: state() }; void y; const b = { ...p, story: { ...state(), beat: 'ring', done: { land: '2026-12-25' } } };
    expect(readProfile(JSON.stringify(b))!.story).toEqual(b.story); expect(mergeProfiles(a, a, b).story!.beat).toBe('ring'); expect(mergeProfiles(a, b, a).story!.beat).toBe('ring'); expect(mergeProfiles(p, p, b).story!.beat).toBe('ring'); expect(mergeProfiles(b, { ...p, updated: '2030-01-01T00:00:00Z' }, b).story).toBeNull();
  });
});
