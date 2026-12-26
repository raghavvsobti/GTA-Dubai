import { describe, expect, test } from 'vitest';
import { AGAIN, near, tried } from '../src/game/story/still';

describe('a part of the story on a bad connection', () => {
  test('a room that fails is tried again twice, with a short wait before each', async () => {
    const waits: number[] = []; let calls = 0; const sleep = async (ms: number) => { waits.push(ms); };
    expect(await tried(async () => { if (++calls < 3) throw new Error('no file'); return 'room'; }, () => true, sleep)).toBe('room'); expect(calls).toBe(3); expect(waits).toEqual(AGAIN.wait); expect(AGAIN.times).toBe(2);
    for (const w of AGAIN.wait) { expect(w).toBeGreaterThanOrEqual(500); expect(w).toBeLessThanOrEqual(2000); }
  });
  test('after the second retry the error goes on, so the still picture takes over', async () => {
    let calls = 0; await expect(tried(async () => { calls++; throw new Error('no file ' + calls); }, () => true, async () => {})).rejects.toThrow('no file 3'); expect(calls).toBe(3);
  });
  test('a room that opens at once is not asked again', async () => { let calls = 0; expect(await tried(async n => { calls++; return n; }, () => true, async () => { throw new Error('no wait'); })).toBe(0); expect(calls).toBe(1); });
  test('no retry for a part the player has left', async () => {
    let calls = 0, live = true; await expect(tried(async () => { calls++; live = false; throw new Error('gone'); }, () => live, async () => {})).rejects.toThrow('gone'); expect(calls).toBe(1);
    calls = 0; live = true; await expect(tried(async () => { calls++; throw new Error('left in the wait'); }, () => live, async () => { live = false; })).rejects.toThrow('left'); expect(calls).toBe(1);
  });
  test('the picture is the one of the nearest well known place, none when all are far', () => {
    const list = [{ n: 4, x: 0, y: 0, r: 100 }, { n: 9, x: 3000, y: 0, r: 200 }]; expect(near(list, { x: 900, y: 0 })).toBe(4); expect(near(list, { x: 2200, y: 0 })).toBe(9); expect(near(list, { x: 9000, y: 0 })).toBe(0); expect(near([], { x: 0, y: 0 })).toBe(0);
  });
});
