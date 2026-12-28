import { afterAll, describe, expect, test, vi } from 'vitest';
import { newProfile, save } from '../src/game/save';
import { CAUGHT_S, COOL, FINE, fineOf, FREE_S, Heat, LOST_AFTER, type HeatEvent, type Level } from '../src/game/police/heat';

const DT = 1 / 30;
function heat() { const log: string[] = [], h = new Heat((e: HeatEvent, l) => log.push(e + l)); return { h, log }; }
/** seconds until something is true */
const until = (h: Heat, ok: () => boolean, seen = false, inside = true, v = 0, most = 400) => { let t = 0; while (!ok() && t < most) { h.step(DT, seen, inside, v); t += DT; } return t; };

describe('the heat', () => {
  test('nothing happens at heat 0', () => { const { h, log } = heat(); for (let i = 0; i < 900; i++) h.step(DT, true, true, 40); expect(h.state).toBe('none'); expect(log).toEqual([]); });
  test('out of sight for 3 seconds: the search begins, and it cools down in 15, 25, 40, 60 and 90 seconds', () => {
    expect(COOL.slice(1)).toEqual([15, 25, 40, 60, 90]);
    for (const l of [1, 2, 3, 4, 5] as Level[]) { const { h, log } = heat(); h.seenDoing('red'); h.level = l; expect(until(h, () => h.state === 'search')).toBeCloseTo(LOST_AFTER, 0); const t = until(h, () => h.state === 'lost'); expect(t, `level ${l}`).toBeGreaterThan(COOL[l] - .2); expect(t).toBeLessThan(COOL[l] + .2); expect(log.at(-1)).toBe('lost' + l); expect(until(h, () => h.state === 'none')).toBeLessThanOrEqual(FREE_S + .1); expect(h.level).toBe(0); }
  });
  test('seen again: the chase goes on and the ring starts over', () => { const { h, log } = heat(); h.seenDoing('red'); until(h, () => h.state === 'search'); for (let i = 0; i < 300; i++) h.step(DT, false, true, 0); expect(h.cool).toBeGreaterThan(.6); h.step(DT, true, true, 0); expect(h.state).toBe('chase'); expect(h.cool).toBe(0); expect(log).toContain('seen1'); until(h, () => h.state === 'search'); expect(until(h, () => h.state === 'lost')).toBeGreaterThan(14.8); });
  test('out of the zone the rest is halved, once. Another car nobody saw: a third', () => {
    const a = heat().h; a.seenDoing('red'); a.level = 3; until(a, () => a.state === 'search'); expect(until(a, () => a.state === 'lost', false, false)).toBeCloseTo(20, 0);
    const b = heat().h; b.seenDoing('red'); b.level = 3; until(b, () => b.state === 'search'); b.otherCar(); expect(until(b, () => b.state === 'lost')).toBeCloseTo(40 / 3, 0);
  });
  test('somebody calls: level 1 comes 6 to 10 seconds later', () => { for (const r of [0, .5, .999]) { const { h } = heat(); h.call('person', r); expect(h.level).toBe(0); const t = until(h, () => h.level === 1); expect(t).toBeGreaterThan(5.9); expect(t).toBeLessThan(10.1); } });
  test('a long fast chase raises it to 3, never higher. 4 and 5 need police cars or road blocks', () => {
    const { h } = heat(); h.seenDoing('red'); for (let i = 0; i < 30 * 900; i++) h.step(DT, true, true, 30); expect(h.level).toBe(3); h.rammed(); expect(h.level).toBe(4); h.rammed(); expect(h.level, 'one row of touches counts once').toBe(4); h.broke(); expect(h.level).toBe(5);
    const p = heat().h; p.seenDoing('person'); for (let i = 0; i < 9; i++) p.raise('person', 3); expect(p.level).toBe(3);
  });
  test('calm: never above level 2', () => { const { h } = heat(); h.max = 2; h.seenDoing('red'); for (let i = 0; i < 30 * 400; i++) { h.step(DT, true, true, 30); if (i % 300 === 0) h.rammed(); } h.broke(); expect(h.level).toBe(2); });
  test('caught: free again in less than 6 seconds. The fine follows the level and never leaves less than 0', () => {
    const { h } = heat(); h.seenDoing('red'); h.catch(); expect(h.state).toBe('caught'); expect(until(h, () => h.state === 'none')).toBeLessThan(6); expect(CAUGHT_S).toBeLessThan(6); expect(FINE.slice(1)).toEqual([200, 500, 1000, 2000, 4000]);
    expect(fineOf(5, 1500)).toBe(1500); expect(fineOf(1, 0)).toBe(0); expect(fineOf(3, 9000)).toBe(1000); expect(fineOf(2, -50)).toBe(0);
  });
});
describe('settings and the best chase in the saved game', () => {
  const mem = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); }, removeItem: (k: string) => { mem.delete(k); } }); afterAll(() => { vi.unstubAllGlobals(); });
  test('police is on, calm and off are kept, anything else is on', () => { expect(save.settings().police).toBe('on'); for (const [v, want] of [[undefined, 'on'], ['calm', 'calm'], ['off', 'off'], ['loud', 'on'], [7, 'on']] as const) { save.setSettings({ ...save.settings(), police: v as never }); expect(save.settings().police).toBe(want); } });
  test('the best chase is read back, a broken one is not', () => { const p = newProfile('A'); expect(save.read(JSON.stringify(p))!.police).toBeUndefined(); expect(save.read(JSON.stringify({ ...p, police: { best: 93, m: 1800 } }))!.police).toEqual({ best: 93, m: 1800 }); expect(save.read(JSON.stringify({ ...p, police: { best: 'x', m: 3 } }))!.police).toBeUndefined(); });
});
