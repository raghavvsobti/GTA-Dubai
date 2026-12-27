import { writeFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { SHIFTS } from '../src/game/content';
import { careful } from './careful';

describe('short shifts', () => {
  const short = SHIFTS.filter(m => m.rates), table: string[] = [];
  for (const m of short) test(`${m.id}: a careful drive takes 150 to 210 seconds and earns the full pay`, async () => {
    for (const seed of [3]) { const r = await careful(m, seed); table.push(`${m.id} seed ${seed}: ${r.metres} m, ${r.time} s, AED ${r.pay} ${r.found.join(', ')}`); writeFileSync('test-results/short-shifts.txt', table.join('\n') + '\n');
      expect(r.arrived, `${m.id} ${seed} arrives`).toBe(true); expect(r.time, `${m.id} ${seed} seconds`).toBeGreaterThanOrEqual(150); expect(r.time, `${m.id} ${seed} seconds`).toBeLessThanOrEqual(210); expect(r.pay, r.found.join(', ')).toBe(m.reward); }
  }, 240000);
});
