import { describe, expect, it } from 'vitest';
import { areaOf, type Area } from '../src/core/areas';
import { toLocal } from '../src/core/geo';
import { choose, CLIPS, MORE_FIRST, PEOPLE, sortOf } from '../src/render/models/peds';
import { clipOf } from '../src/render/models/pedsFine';

/** Who stands on a street of an area: shares by sort of clothes. */
function street(area: Area, fine: boolean) { let k = 0; const n: Record<string, number> = {}; for (let g = 0; g < 300; g++) { const list = Array.from({ length: 4 }, (_, i) => ({ x: i * 2, y: 0, id: i })), has = new Map<unknown, number>(); for (const p of list) { const v = choose(p as never, list as never, q => has.get(q), false, () => ++k, fine, area)[1], s = sortOf(PEOPLE[v][1]); has.set(p, v); n[s] = (n[s] ?? 0) + 1 / 1200; } } return n; }
describe('clothes by area', () => {
  it('knows Downtown, the Marina and Karama', () => { const at = (a: number, b: number) => areaOf(...toLocal(a, b)); expect(at(55.2744, 25.1972)).toBe('smart'); expect(at(55.139, 25.08)).toBe('smart'); expect(at(55.3035, 25.2455)).toBe('old'); expect(at(55.06, 24.99)).toBe(''); });
  it('suits, dresses and gowns Downtown, helmets only at building sites', () => { for (const fine of [true, false]) { const d = street('smart', fine), k = street('old', fine), w = street('works', fine); expect((d.suit ?? 0) + (d.gown ?? 0)).toBeGreaterThan(.55); expect(d.work ?? 0).toBeLessThan(.01); expect(k.suit ?? 0).toBeLessThan((d.suit ?? 0) * .5); expect(w.work, 'two sorts of working clothes, and no twins').toBeGreaterThan(.15); expect(k.work ?? 0).toBeLessThan(.08); } });
  it('a woman in an abaya or a man with a bag never folds the arms, the others do', () => { const of = (b: string, robe: boolean) => new Set(Array.from({ length: 40 }, (_, i) => clipOf('listen', b, i / 40, CLIPS, MORE_FIRST, robe)[0])), fold = (b: string) => clipOf('folded', b, 0, CLIPS, MORE_FIRST)[0]; for (const b of ['a', 'b']) { expect(of(b, false).has(fold(b))).toBe(true); expect(of(b, true).has(fold(b))).toBe(false); expect(of(b, false).size).toBeGreaterThan(3); } });
});
