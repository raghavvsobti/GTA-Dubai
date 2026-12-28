import { expect, test } from 'vitest';
import { Stops } from '../src/game/stops';

test('the list of stops names the parts of a long frame and keeps the last ten', () => {
  let t = 0; const s = new Stops(() => t); s.part('nothing'); s.frame(500, () => 'x'); expect(s.count).toBe(0); s.on = true; s.frame(16, () => 'x');
  t += 70; s.part('cars'); t += 5; s.part('draw'); t += 25; s.frame(100, () => 'high 1 driving'); expect(s.list).toHaveLength(1); expect(s.list[0].cause).toBe('cars 70, between frames 25'); expect(s.list[0].state).toBe('high 1 driving');
  t += 16; s.frame(16, () => 'x'); expect(s.count).toBe(1); t += 9000; s.frame(9000, () => 'x', true); expect(s.count).toBe(1);
  t += 200; s.script(t - 190, 185, [{ invoker: 'Worker.onmessage', sourceFunctionName: 'receive', sourceURL: 'http://a/b/main.js', sourceCharPosition: 7, duration: 180 }]); s.frame(200, () => 'x'); expect(s.list[1].cause).toContain('{Worker.onmessage receive main.js:7 180}');
  for (let i = 0; i < 20; i++) { t += 60; s.frame(60, () => 'x'); } expect(s.list).toHaveLength(10); expect(s.count).toBe(22); expect(s.text('GPU').split('\n')).toHaveLength(12);
});
