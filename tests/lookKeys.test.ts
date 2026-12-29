import { h } from 'preact';
import { describe, expect, test, vi } from 'vitest';
import { lookOf, readLook, sameLook } from '../src/game/look';
import { KEYS, newProfile, readProfile } from '../src/game/save';
import { newStory } from '../src/game/story/engine';
import { SCRIPT } from '../src/game/story/script';
import { LOOK, type Look } from '../src/game/story/types';
import { assign, capsOf, KEY_GROUPS, sameKeys } from '../src/ui/keys';
import { CreateHero, mixed } from '../src/ui/story/Hero';
import { before, step } from '../src/ui/trail';
import type { Screen } from '../src/game/api';
import { mergeProfiles } from '../server/merge';
import { btn, settle, show } from './miniDom';

const HER: Look = { body: 'b', skin: 4, hair: 3, hairColour: 1, beard: 0, outfit: 1, colour: 3, glasses: true }, again = (p: object) => readProfile(JSON.stringify(p))!;

describe('the look belongs to the player, not to the story', () => {
  test('without a choice it is the standard look, and a choice stays in the save without a story', () => { const p = newProfile('A'); expect(lookOf(p)).toEqual(LOOK); expect(lookOf(again(p))).toEqual(LOOK); expect(lookOf(again({ ...p, look: HER, story: null }))).toEqual(HER); });
  test('an older save keeps the look of its story, also after the story is left', () => { const p = again({ ...newProfile('A'), story: newStory(SCRIPT, HER) }); expect(p.look).toEqual(HER); expect(lookOf({ ...p, story: null })).toEqual(HER); });
  test('a broken look is no look', () => { for (const bad of [null, 'x', {}, { ...HER, skin: 9 }, { ...HER, skin: 1.5 }, { ...HER, body: 'c' }, { ...HER, glasses: 1 }]) expect(readLook(bad)).toBeUndefined(); expect(readLook({ ...HER, hair: 6, outfit: 6 })).toEqual({ ...HER, hair: 1, outfit: 4 }); });
  test('two devices: the newer choice wins, and one that knows no look takes nothing away', () => { const a = { ...newProfile('A'), updated: '2026-01-02T00:00:00Z', look: HER }, b = { ...a, updated: '2026-01-03T00:00:00Z', look: LOOK }; expect(mergeProfiles(null, a, b).look).toEqual(LOOK); const { look: _, ...bare } = b; expect(mergeProfiles(null, a, bare as typeof a).look).toEqual(HER); });
  test('a mixed look can always be worn', () => { for (let i = 0; i < 200; i++) { const l = mixed(); expect(readLook(l)).toEqual(l); } });
});
describe('the screen of the figure', () => {
  test('back to the standard look, and closed while it is worn', async () => {
    const change = vi.fn(), r = await show(h(CreateHero, { look: HER, name: 'Meera', onChange: change, onDone() {} })); btn(r, 'Standard look').click(); expect(change).toHaveBeenLastCalledWith(LOOK); expect(r.all(e => e.attrs['data-back'] !== undefined)).toHaveLength(0);
    btn(r, 'Hair').click(); await settle(); expect(r.text).not.toContain('Beard'); const back = vi.fn(), q = await show(h(CreateHero, { look: LOOK, name: '', onChange() {}, onDone() {}, onBack: back }), 'ar'); btn(q, 'رجوع').click(); expect(back).toHaveBeenCalled(); expect(q.text).toContain('الوجه'); expect(sameLook(LOOK, { ...LOOK })).toBe(true);
  });
  test('the way back jumps over the wait', () => { const t: Screen[] = []; for (const s of ['menu', 'settings', 'loading', 'create'] as Screen[]) step(t, s); expect(before(t)).toBe('settings'); const d: Screen[] = []; for (const s of ['menu', 'loading', 'driving', 'loading', 'create'] as Screen[]) step(d, s); expect(before(d)).toBe('driving'); expect(before([])).toBeUndefined(); });
});
describe('keys', () => {
  test('every action stands in one group, once', () => { const all = Object.values(KEY_GROUPS).flat(); expect(new Set(all).size).toBe(all.length); expect([...all].sort()).toEqual(Object.keys(KEYS).sort()); });
  test('a key leaves the action that had it, and an action can end without a key', () => { const r = assign(KEYS, 'wipers', 'KeyE'); expect(r.from).toBe('horn'); expect(r.keys.wipers).toEqual(['KeyE']); expect(r.keys.horn).toEqual([]); expect(KEYS.horn).toEqual(['KeyE']); expect(sameKeys(r.keys, KEYS)).toBe(false); expect(sameKeys(structuredClone(KEYS), KEYS)).toBe(true); });
  test('its own key again changes nothing for others', () => { const r = assign(KEYS, 'left', 'ArrowLeft'); expect(r.from).toBeNull(); expect(r.keys.left).toEqual(['ArrowLeft']); });
  test('caps say what is printed on the key', () => { expect(capsOf(KEYS.throttle)).toEqual(['W', '↑']); expect(capsOf(KEYS.run)).toEqual(['Shift']); expect(capsOf(KEYS.pause)).toEqual(['Esc']); expect(capsOf(KEYS.gearP)).toEqual(['1']); });
});
