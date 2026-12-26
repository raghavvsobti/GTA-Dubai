import { describe, expect, test } from 'vitest';
import { Bests, cleanRun, fit, makeGhost, MAX_ALL, MAX_ITEMS, MAX_ONE, pack, readGhosts, Recorder, Rival, thin, unpack, VERSION, type Ghost, type Moment } from '../src/game/play/best';
import { dailyId } from '../src/game/play/daily';

/** A drive with bends, n quarter seconds long. */
const drive = (n: number, v = 14, wild = 1): Moment[] => { const l: Moment[] = []; let x = 0, y = 0, h = 0; for (let i = 0; i < n; i++) { h += Math.sin(i / 23) * .05 * wild; x += Math.cos(h) * v / 4; y += Math.sin(h) * v / 4; l.push({ t: i / 4, x, y, z: 3 + Math.sin(i / 90), h, score: 100 - Math.floor(i / 120) * 2, s: i * v / 4 }); } return l; };
class Box { m = new Map<string, string>(); room = Infinity; getItem(k: string) { return this.m.get(k) ?? null; } removeItem(k: string) { this.m.delete(k); } setItem(k: string, v: string) { if (v.length > this.room) throw new Error('full'); this.m.set(k, v); } }
const ghost = (id: string, score = 90, at = '2026-12-25T10:00:00.000Z', l = drive(200)): Ghost => makeGhost(id, 'sunny', '#fff', score, l, at)!;

describe('the recording', () => {
  test('comes back the same to a few centimetres', () => { const l = drive(400), b = unpack(pack(l)); expect(b.length).toBe(l.length); l.forEach((m, i) => { expect(Math.hypot(m.x - b[i].x, m.y - b[i].y)).toBeLessThan(.1); expect(Math.abs(m.h - b[i].h)).toBeLessThan(.006); expect(b[i].score).toBe(m.score); }); });
  test('a thinner line stays near the real one', () => { const l = drive(2000), q = thin(l, .25); expect(q.length).toBeLessThan(l.length * .7); const r = new Rival({ ...ghost('a'), data: pack(q) }); for (let i = 40; i < 1900; i += 97) { const s = r.step(.25, l[i].x, l[i].y, 14, l[i].score); expect(r.on).toBe(true); expect(Math.abs(s.diff!)).toBeLessThanOrEqual(3); } });
  test('an hour of driving fits the limit for one drive', () => { const g = ghost('long', 90, undefined, drive(4 * 3600, 20)); expect(g.data.length).toBeLessThanOrEqual(MAX_ONE); expect(unpack(g.data).length).toBeGreaterThan(50); });
  test('cut or foreign data gives an empty line, not an error', () => { const d = pack(drive(100)); for (const x of [d.slice(0, 40), '***', '']) expect(unpack(x)).toEqual([]); expect(new Rival({ ...ghost('a'), data: '' }).ok).toBe(false); expect(new Rival({ ...ghost('a'), data: '' }).step(.1, 0, 0, 5, 90)).toEqual({ car: null, diff: null }); });
  test('a drive of a second leaves no recording', () => expect(makeGhost('a', 'sunny', '#fff', 90, drive(4))).toBeNull());
});
describe('the storage stays small', () => {
  test('never more than the limits, and old daily drives go first', () => {
    const today = dailyId(500), l = [...Array.from({ length: 20 }, (_, i) => ghost(`m${i}`, 80, new Date(1e12 + i).toISOString())), ...Array.from({ length: 20 }, (_, i) => ghost(dailyId(481 + i), 80, new Date(2e12 + i).toISOString()))], k = fit(l, today);
    expect(k.length).toBeLessThanOrEqual(MAX_ITEMS); expect(k.some(g => g.id === today)).toBe(true); expect(k.filter(g => g.id.startsWith('m')).length).toBe(20); const fat = Array.from({ length: 24 }, (_, i) => ({ ...ghost(`f${i}`), data: 'x'.repeat(MAX_ONE) })); expect(fit(fat, today).reduce((n, g) => n + g.data.length, 0)).toBeLessThanOrEqual(MAX_ALL);
  });
  test('only a better score replaces the recording', () => { const b = new Bests(new Box()); expect(b.put(ghost('a', 80), '')).toBe(true); expect(b.put(ghost('a', 80), '')).toBe(false); expect(b.put(ghost('a', 70), '')).toBe(false); expect(b.put(ghost('a', 91), '')).toBe(true); expect(b.all().length).toBe(1); expect(b.get('a')!.score).toBe(91); b.clear(); expect(b.all()).toEqual([]); });
  test('a full device keeps the newest recording and does not throw', () => { const s = new Box(), b = new Bests(s); for (let i = 0; i < 8; i++) b.put(ghost(`m${i}`, 80, new Date(1e12 + i).toISOString()), ''); s.room = s.getItem('dd.best')!.length; expect(b.put(ghost('new', 95, new Date(2e12).toISOString()), '')).toBe(true); expect(b.get('new')).not.toBeNull(); s.room = 10; expect(b.put(ghost('no', 95), '')).toBe(false); });
  test('without storage nothing breaks', () => { const b = new Bests(null); expect(b.put(ghost('a'), '')).toBe(false); expect(b.all()).toEqual([]); });
  test('a broken file, a later version and broken entries count as empty', () => { for (const raw of [null, '', 'x', '[]', '{"v":99,"items":[1]}', '{"v":1}']) expect(readGhosts(raw)).toEqual([]); const g = ghost('a'); expect(readGhosts(JSON.stringify({ v: VERSION, items: [g, { ...g, v: 2 }, { ...g, score: 'x' }, { ...g, data: 'x'.repeat(MAX_ONE + 1) }, null] }))).toEqual([g]); });
});
describe('the see-through car on a public road', () => {
  test('it goes with you: a faster drive gives no lead and no points', () => {
    const l = drive(1200), at = (v: number) => { const r = new Rival(ghost('a', 90, undefined, l)); let s = null; for (let i = 0; i < 900; i += v) s = r.step(.25, l[i].x, l[i].y, v * 14, l[i].score); return s!; }; expect(at(1).diff).toBe(at(2).diff);
    const r = new Rival(ghost('a', 90, undefined, l)); let far = 0; for (let i = 0; i < 600; i++) { const s = r.step(.25, l[200].x, l[200].y, 0, 90); far = Math.hypot(s.car!.x - l[200].x, s.car!.y - l[200].y); } expect(far).toBeLessThan(20);
  });
  test('the difference is about points at the same place', () => { const l = drive(1200), r = new Rival(ghost('a', 90, undefined, l)); expect(r.step(.25, l[660].x, l[660].y, 10, l[660].score - 7).diff).toBe(-7); });
  test('on another road it is away, and it comes back', () => { const l = drive(1200), r = new Rival(ghost('a', 90, undefined, l)); r.step(.25, l[300].x, l[300].y, 10, 90); expect(r.step(.25, 9e4, 9e4, 10, 90)).toEqual({ car: null, diff: null }); expect(r.step(.25, l[320].x, l[320].y, 10, 90).car).not.toBeNull(); });
  test('on the circuit it keeps its own time', () => { const l = drive(1200), r = new Rival(ghost('a', 90, undefined, l), true); let s = null; for (let i = 0; i < 100; i++) s = r.step(.25, 0, 0, 0, 0); expect(s!.car!.t).toBeCloseTo(25, 0); });
});
test('only a finished drive without a larger mistake counts', () => { const i = (severity: string) => ({ severity }) as never, ok = { completed: true, criticalFail: null, incidents: [] }; expect(cleanRun(ok)).toBe(true); expect(cleanRun({ ...ok, incidents: [i('minor')] })).toBe(true); expect(cleanRun({ ...ok, incidents: [i('major')] })).toBe(false); expect(cleanRun({ ...ok, completed: false })).toBe(false); expect(cleanRun({ ...ok, criticalFail: 'crash' })).toBe(false); });
test('the recorder keeps four moments a second and counts the time above the limit', () => { const r = new Recorder(); for (let i = 0; i < 600; i++) r.step(1 / 60, i / 60, { x: i, y: 0, z: 0, heading: i > 300 ? -3.1 : 3.1, vx: i < 300 ? 25 : 20 }, 80, i, () => 100); expect(r.list.length).toBeGreaterThan(36); expect(r.list.length).toBeLessThan(43); expect(r.overT).toBeCloseTo(5, 0); expect(Math.abs(r.list.at(-1)!.h - r.list[0].h)).toBeLessThan(.2); });
