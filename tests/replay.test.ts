import { describe, expect, test } from 'vitest';
import { FRAME } from '../src/game/drive';
import { LEAD, Tape } from '../src/game/replay';
import { groupMarks } from '../src/ui/screens/Replay';

/** A straight drive at 10 m/s, ten frames a second. */
const drive = (s: number) => Array.from({ length: s * 10 + 1 }, (_, i) => [i, 0, 0, 0, 0, 0, 0]).flat(), at = (t: number) => ({ t });
const tape = (s = 60, marks = [20, 50]) => { const t = new Tape(); t.load(drive(s), s, marks.map(at)); return t; };

describe('replay', () => {
  test('knows its length and marks', () => { const { clip } = tape(); expect(clip.len).toBeCloseTo(60); expect(clip.marks).toEqual([20, 50]); expect(drive(1).length % FRAME).toBe(0); });
  test('opens before a mistake, or at the start', () => { const t = tape(); expect(t.open(1)).toBe(true); expect(t.clip.at).toBe(50 - LEAD); expect(t.clip.playing).toBe(true); expect(t.open(-1)).toBe(true); expect(t.clip.at).toBe(0); expect(tape(60, [2]).open(0)).toBe(true); });
  test('a long drive that lost its start drops the marks in it', () => { const t = new Tape(); t.load(drive(60), 100, [at(10), at(70)]); expect(t.clip.marks[0]).toBe(-1); expect(t.clip.marks[1]).toBeCloseTo(30); expect(t.open(0)).toBe(false); });
  test('plays at each speed and stops at the end', () => { for (const speed of [1, 2, 4] as const) { const t = tape(); t.open(-1); t.set({ speed }); for (let i = 0; i < 20; i++) t.step(.1, () => true); expect(t.clip.at).toBeCloseTo(2 * speed); } const t = tape(); t.open(-1); t.set({ at: 59.9 }); for (let i = 0; i < 5; i++) t.step(.1, () => true); expect(t.clip.at).toBeCloseTo(60); expect(t.clip.playing).toBe(false); t.set({ playing: true }); expect(t.clip.at).toBe(0); });
  test('pause holds, seeking stays inside', () => { const t = tape(); t.open(-1); t.set({ playing: false }); t.step(.5, () => true); expect(t.clip.at).toBe(0); t.set({ at: 999 }); expect(t.clip.at).toBe(60); t.set({ at: -4 }); expect(t.clip.at).toBe(0); });
  test('waits for the street, but not for ever', () => { const t = tape(); t.open(-1); t.step(.1, () => false); expect(t.clip.at).toBe(0); expect(t.clip.loading).toBe(true); for (let i = 0; i < 150; i++) t.step(.1, () => false); expect(t.clip.at).toBeGreaterThan(0); });
  test('the car moves smoothly and does not glide over a reset', () => { const t = tape(); t.open(-1); t.set({ at: 3.05 }); expect(t.shot()!.x).toBeCloseTo(30.5); const f = drive(4); for (let i = 20 * FRAME; i < f.length; i += FRAME) f[i] += 500; const j = new Tape(); j.load(f, 4, []); j.open(-1); j.set({ at: 1.95 }); const x = j.shot()!.x; expect(x < 20 || x > 500).toBe(true); });
  test('nothing to play without a recording', () => { const t = new Tape(); t.load([], 0, [at(1)]); expect(t.open(-1)).toBe(false); expect(t.open(0)).toBe(false); });
  test('marks that would overlap share a button', () => { const g = groupMarks([10, 12, 300, -1, 600], 600, 600); expect(g.map(x => x.ids)).toEqual([[0, 1], [2], [4]]); expect(groupMarks([10, 12], 600, 60000)).toHaveLength(2); expect(groupMarks([], 0, 0)).toEqual([]); });
});
