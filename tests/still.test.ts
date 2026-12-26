import { afterEach, describe, expect, test, vi } from 'vitest';
import { AGAIN, alive, near, QUIET, tried } from '../src/game/story/still';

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

describe('a file that hangs', () => {
  afterEach(() => { vi.useRealTimers(); });
  test('12 s without a byte end the wait, like a file that failed', async () => {
    vi.useFakeTimers(); expect(QUIET).toBe(12000); let out = ''; const p = alive(() => new Promise<string>(() => {})).then(v => { out = v; }, e => { out = 'failed: ' + (e as Error).message; });
    await vi.advanceTimersByTimeAsync(11000); expect(out).toBe(''); await vi.advanceTimersByTimeAsync(1600); await p; expect(out).toBe('failed: nothing arrived for 12 s'); expect(vi.getTimerCount()).toBe(0);
  });
  test('a slow file that keeps coming has all the time it needs', async () => {
    vi.useFakeTimers(); let out = ''; const p = alive<string>(sign => new Promise(ok => { let n = 0; const id = setInterval(() => { sign(); if (++n === 6) { clearInterval(id); ok('room'); } }, 10000); })).then(v => { out = v; }, e => { out = 'failed: ' + (e as Error).message; });
    await vi.advanceTimersByTimeAsync(61000); await p; expect(out).toBe('room'); expect(vi.getTimerCount()).toBe(0);
  });
  test('the silence counts from the last byte, not from the start', async () => {
    vi.useFakeTimers(); let out = ''; const p = alive<string>(sign => new Promise(() => { setTimeout(sign, 9000); })).then(v => { out = v; }, e => { out = 'failed'; void e; });
    await vi.advanceTimersByTimeAsync(20000); expect(out).toBe(''); await vi.advanceTimersByTimeAsync(1600); await p; expect(out).toBe('failed');
  });
  test('an error of the file itself comes through at once, and a result after the end is dropped', async () => {
    vi.useFakeTimers(); await expect(alive(async () => { throw new Error('404'); })).rejects.toThrow('404'); expect(vi.getTimerCount()).toBe(0);
    let late: (v: string) => void = () => {}, out = ''; const p = alive<string>(() => new Promise(ok => { late = ok; })).then(v => { out = v; }, () => { out = 'failed'; }); await vi.advanceTimersByTimeAsync(13000); await p; late('room'); await vi.advanceTimersByTimeAsync(100); expect(out).toBe('failed');
  });
  test('a room that hangs three times ends in the still picture after two more tries', async () => {
    vi.useFakeTimers(); let calls = 0, out = ''; const p = tried(() => alive(() => { calls++; return new Promise<string>(() => {}); })).then(v => { out = v; }, () => { out = 'still picture'; });
    await vi.advanceTimersByTimeAsync(3 * 12500 + 700 + 1500 + 500); await p; expect(calls).toBe(3); expect(out).toBe('still picture');
  });
});
