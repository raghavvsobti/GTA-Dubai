import { expect, test } from 'vitest';
import { CardTurn, InFlight } from '../src/render/cardTurn';

/** A card that draws one picture after the other and needs `cost` ms for each. */
function run(cost: number, more: boolean, ms: number) {
  let t = 0, end = 0, sent = 0, queue = 0; const gl = { SYNC_GPU_COMMANDS_COMPLETE: 1, SYNC_STATUS: 2, UNSIGNALED: 3, fenceSync: () => ({ end }), getSyncParameter: (s: { end: number }) => t < s.end ? 3 : 4, deleteSync() {}, flush() {} };
  const c = new CardTurn(gl as never, () => t); for (; t < ms; t += 16) if (c.free()) { end = Math.max(end, t) + cost; sent++; c.sent(t, more); queue = Math.max(queue, end - t); } return { sent, queue };
}
test('a slow card never gets a second hidden picture while it draws the first', () => { for (const more of [true, false]) { const r = run(8000, more, 120000); expect(r.queue).toBeLessThanOrEqual(8000); expect(r.sent).toBeGreaterThan(more ? 6 : 2); } });
test('a fast card warms up four pictures a second, and one a second when all is warm', () => { expect(run(10, true, 10000).sent).toBeGreaterThan(30); expect(run(10, false, 10000).sent).toBeLessThan(12); });
test('a lost card does not stop the page', () => { let t = 0; const c = new CardTurn({ fenceSync: () => null, getSyncParameter: () => null, deleteSync() {}, flush() {} } as never, () => t); c.sent(0, true); expect(c.free()).toBe(false); t = 1001; expect(c.free()).toBe(true); });

/** Pictures sent while you drive, one a screen refresh. */
function drive(cost: number, ms: number) {
  let t = 0, end = 0, sent = 0, queue = 0, late = 0; const gl = { SYNC_GPU_COMMANDS_COMPLETE: 1, SYNC_STATUS: 2, UNSIGNALED: 3, fenceSync: () => ({ end }), getSyncParameter: (s: { end: number }) => t < s.end ? 3 : 4, deleteSync() {}, flush() {} };
  const f = new InFlight(gl as never, () => t); for (; t < ms; t += 16) if (!f.behind()) { end = Math.max(end, t) + cost; sent++; f.sent(t); queue = Math.max(queue, end - t); if (t > cost * 5) late = Math.max(late, end - t); } return { sent, queue, late };
}
test('while you drive a normal card gets every picture', () => { for (const cost of [4, 12, 16]) expect(drive(cost, 4000).sent).toBe(250); });
test('while you drive a slow card never holds more than four pictures, and after the first one only one', () => {
  for (const cost of [400, 5000, 20000]) { const r = drive(cost, cost * 60); expect(r.queue).toBeLessThanOrEqual(cost * 4); expect(r.late).toBeLessThanOrEqual(cost); expect(r.sent).toBeGreaterThan(50); }
});
test('a lost card does not stop the drive', () => { const f = new InFlight({ fenceSync: () => null, getSyncParameter: () => null, deleteSync() {}, flush() {} } as never, () => 0); for (let i = 0; i < 9; i++) { expect(f.behind()).toBe(false); f.sent(0); } });
