import { expect, test } from 'vitest';
import { cardFile, cardText, fitLine, isDark } from '../src/ui/play/share';

const words = { app: 'Drive Dubai', score: 'Score', credit: '© OpenStreetMap contributors', title: 'Deira to Marina', car: 'Nissan Sunny', dist: '8.2 km', date: '25 Dec 2026', score_n: '91' };
test('the card has no name and no address unless the player types a name', () => {
  const plain = cardText(words, ''); expect(plain.name).toBe(''); expect(JSON.stringify(plain)).not.toContain('@'); expect(cardText(words, '  Asha  ').name).toBe('Asha'); expect(cardText(words, 'x'.repeat(80)).name.length).toBe(24); expect(cardFile({ date: '2026-12-25T10:00:00Z' })).toBe('drive-dubai-2026-12-25.jpg');
});
test('the line of the drive fits the box, keeps its shape and has north up', () => {
  const l = fitLine([0, 0, 1000, 0, 1000, 500], 10, 20, 300, 300); expect(l.slice(0, 2)).toEqual([10, 245]); expect(l.slice(-2)).toEqual([310, 95]); for (let i = 0; i < l.length; i += 2) { expect(l[i]).toBeGreaterThanOrEqual(10); expect(l[i]).toBeLessThanOrEqual(310); expect(l[i + 1]).toBeGreaterThanOrEqual(20); expect(l[i + 1]).toBeLessThanOrEqual(320); }
  expect(fitLine([1, 2], 0, 0, 9, 9)).toEqual([]); expect(fitLine(Array.from({ length: 9000 }, (_, i) => i % 50), 0, 0, 10, 10).length).toBeLessThan(810); for (const v of fitLine([5, 5, 5, 5], 0, 0, 10, 10)) expect(Number.isFinite(v)).toBe(true);
});
test('a black photo is found, a night street is not taken for one', () => {
  const px = (n: number, lit: number, v: number) => Array.from({ length: n * 4 }, (_, i) => i % 4 === 3 ? 255 : (i >> 2) < lit ? v : 2); expect(isDark(px(576, 0, 0))).toBe(true); expect(isDark(px(576, 10, 200))).toBe(true); expect(isDark(px(576, 90, 60))).toBe(false); expect(isDark(px(576, 576, 180))).toBe(false); expect(isDark(new Uint8ClampedArray(576 * 4))).toBe(true);
});
