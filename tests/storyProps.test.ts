import { describe, expect, test, vi } from 'vitest';
import { SCRIPT } from '../src/game/story/script';
import { findSpot } from '../src/game/story/director';
import { newStory } from '../src/game/story/engine';
import { LOOK, type Stand } from '../src/game/story/types';
import { VAN_PLACES, vanLevel, vanName } from '../src/render/storyProps';
import { Tiles } from './util';

vi.mock('../src/render/models/load', () => ({ loadModelFile: vi.fn(), libraryGeometry: vi.fn() }));
const T = new Tiles(null), around = (x: number, y: number, r = 300) => { const k = new Set<string>(); for (const dx of [-r, 0, r]) for (const dy of [-r, 0, r]) { const q = `${Math.floor((x + dx) / 1000)}_${Math.floor((y + dy) / 1000)}`; if (T.have.has(q)) k.add(q); } return T.world([...k]); };
/** Metres between the box of a parked car (5 by 2) and the nearest edge of a road, negative = on the road. */
const off = (w: ReturnType<typeof around>, q: { x: number; y: number; h: number }) => { let b = 1e9; for (const e of w.edges.values()) { if (e.cls > 8) continue; for (const [u, v] of [[-2.5, -1], [-2.5, 1], [0, -1], [0, 1], [2.5, -1], [2.5, 1]]) { const x = q.x + Math.cos(q.h) * u - Math.sin(q.h) * v, y = q.y + Math.sin(q.h) * u + Math.cos(q.h) * v; for (let i = 1; i < e.x.length; i++) { const dx = e.x[i] - e.x[i - 1], dy = e.y[i] - e.y[i - 1], t = Math.max(0, Math.min(1, ((x - e.x[i - 1]) * dx + (y - e.y[i - 1]) * dy) / (dx * dx + dy * dy || 1))); b = Math.min(b, Math.hypot(x - e.x[i - 1] - dx * t, y - e.y[i - 1] - dy * t) - e.hw); } } } return b; };

describe('things beside the road in the story', () => {
  const stands = SCRIPT.beats.flatMap(b => b.t === 'drive' && b.stand ? [[b.id, b.stand] as [string, Stand]] : []);
  test('the ice cream truck and the dark taxi are there, off every lane, and near enough to be seen', () => { expect(stands.map(s => s[1].kind)).toEqual(['icecream', 'taxi']); for (const [id, s] of stands) { const d = off(around(s.x, s.y), s); expect(d, id).toBeGreaterThan(.2); expect(d, id).toBeLessThan(25); } });
  test('the van finds a place at the kerb at each of its stops, and says something in three languages', () => { for (const p of VAN_PLACES) { const w = around(p.at.x, p.at.y), q = findSpot(w, p.at.x, p.at.y, 1.6); expect(q, p.line.en).toBeTruthy(); expect(off(w, q!), p.line.en).toBeGreaterThan(.2); for (const l of ['en', 'ar', 'hi'] as const) expect(p.line[l].length).toBeGreaterThan(10); expect(p.line.en.length).toBeLessThanOrEqual(90); } }, 60000);
  test('the van stands in Explore as far as the story built it', () => { const s = newStory(SCRIPT, LOOK), at = (...done: string[]) => vanLevel({ ...s, done: Object.fromEntries(done.map(d => [d, 'x'])) }); expect(vanLevel(null)).toBeNull(); expect(at('key-fits')).toBeNull(); expect(at('first-evening')).toBe(3); expect(at('first-evening', 'the-gift')).toBe(4); expect(at('first-evening', 'the-gift', 'one-year-on')).toBe(5); expect(vanName({ ...s, choices: { 'van-name': 'ma' } })).toBe("MA'S KARAK"); expect(vanName(s)).toBe('THREE SECONDS KARAK'); });
});
