import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/core/models';
import { blockLayout } from '../src/game/police/layout';
import { loud, pitch } from '../src/game/police/sound';
import { emptyPolice, GAP_W, type PoliceView, type RoadBlock } from '../src/game/police/types';
import { ALL, LINES, officerLine, pol, whyText } from '../src/game/police/words';
import { LampField, MOST, type Beacon } from '../src/render/lamps';
import { flash } from '../src/render/police/flash';
import { readPolice, RUN_ROWS } from '../src/render/models/gaits';
import { drawPolice } from '../src/ui/map/police';
import walkers from '../src/render/walkers.json';

/** How often a light gets bright in a second: from under a third to over two thirds of its range. */
const flashes = (f: (t: number) => number, secs = 60) => { let on = false, n = 0; for (let t = 0; t < secs; t += 1 / 240) { const v = f(t); if (!on && v > .66) { on = true; n++; } else if (on && v < .33) on = false; } return n / secs; };

describe('lights', () => {
  it('flash less than three times a second, red and blue together', () => {
    const o = { x: 0, y: 0 }, both = flashes(t => { flash(t, false, o); return o.x; }) + flashes(t => { flash(t, false, o); return o.y; }); expect(both).toBeGreaterThan(1); expect(both).toBeLessThan(3);
  });
  it('with reduced motion change softly, below once a second, and never go fully dark or bright', () => {
    const o = { x: 0, y: 0 }; let step = 0, was = -1, least = 1, most = 0; for (let t = 0; t < 30; t += 1 / 60) { flash(t, true, o); if (was >= 0) step = Math.max(step, Math.abs(o.x - was)); was = o.x; least = Math.min(least, o.x); most = Math.max(most, o.x); }
    expect(step).toBeLessThan(.05); expect(least).toBeGreaterThan(.1); expect(most).toBeLessThan(.8); expect(flashes(t => { flash(t, true, o); return (o.x - least) / (most - least); })).toBeLessThan(1);
  });
  it('travel in the picture of the street lamps: nearest first, at most eight, none by day', () => {
    const f = new LampField(), b = (x: number): Beacon => ({ x, y: 1.7, z: 0, r: 5, g: 0, b: 0, range: 22, size: 2, cone: -1, dx: 0, dy: 0, dz: 0 }); f.update(0, 0, [], 0, 0, 1, 1); const dark = f.light.shadow.radius; void dark;
    f.beacons.length = 0; f.move(); const base = f.light.decay; for (let i = 0; i < 12; i++) f.beacons.push(b(i)); f.move(); expect(Math.floor(f.light.decay / 4)).toBe(MOST); expect(f.light.decay % 4).toBe(base % 4);
    const t = f.light.map as THREE.DataTexture; expect(THREE.DataUtils.fromHalfFloat((t.image.data as Uint16Array)[3])).toBeCloseTo(22, 0);
    f.update(0, 0, [], 0, 0, 0, 1); f.move(); expect(f.light.intensity).toBe(0); f.dispose();
  });
});

describe('a road block', () => {
  const b: RoadBlock = { x: 100, y: 50, h: .7, w: 16, gap: 2.5 }, side = (p: { x: number; y: number }) => -(p.x - b.x) * Math.sin(b.h) + (p.y - b.y) * Math.cos(b.h);
  it('has barriers and cones on both sides and leaves the gap free', () => {
    const l = blockLayout(b), n = (k: string) => l.filter(p => p.kind === k).length; expect(n('barrier')).toBeGreaterThan(1); expect(n('cone')).toBe(6); expect(l.some(p => p.kind === 'barrier' && side(p) > b.gap)).toBe(true); expect(l.some(p => p.kind === 'barrier' && side(p) < b.gap)).toBe(true);
    for (const p of l) expect(Math.abs(side(p) - b.gap) - (p.kind === 'cone' ? .2 : 1), p.kind).toBeGreaterThan(GAP_W / 2 - .35);
  });
  it('keeps its things in front of the line where the brain parks the cars, inside the closed width', () => { for (const p of blockLayout(b)) { expect((p.x - b.x) * Math.cos(b.h) + (p.y - b.y) * Math.sin(b.h)).toBeLessThan(-4); expect(Math.abs(side(p))).toBeLessThan(b.w / 2 + .3); } });
});

describe('models', () => {
  it('has one fast patrol car at the end of the list, so no other number moves', () => { const m = MODELS.at(-1)!; expect(m.id).toBe('police_fast'); expect(m.kind).toBe('police'); expect(m.share).toBe(0); expect(MODELS.filter(q => q.id === 'police_fast')).toHaveLength(1); });
  it('stays small: under 1.5 MB for all of it', () => { const kb = ['police', 'police_close', 'police_kit'].map(n => readFileSync(`public/assets/models/${n}.glb`).length).reduce((a, q) => a + q, 0) / 1024; expect(kb).toBeLessThan(1536); });
  it('reads the run and the hand on the roof from the clips of the player', () => {
    const f = readFileSync('public/assets/models/foot_clips.bin'), r = readPolice(f.buffer.slice(f.byteOffset, f.byteOffset + f.length) as ArrayBuffer, 700, walkers.bones); expect(r.rows.length).toBe(RUN_ROWS * walkers.bones.length * 12); expect(r.clips.run_a[2]).toBeGreaterThan(3); expect(r.clips.roof_a[0]).toBe(700 + RUN_ROWS / 2);
    // every row holds turns, not stretched bones; feet of the run stay above the ground
    const g = THREE.DataUtils.fromHalfFloat; for (let i = 0; i < r.rows.length; i += 12) for (const k of [0, 4, 8]) expect(Math.hypot(g(r.rows[i + k]), g(r.rows[i + k + 1]), g(r.rows[i + k + 2]))).toBeCloseTo(1, 1);
  });
});

describe('words', () => {
  it('stand in three languages, without long dashes and without a lesson', () => { for (const row of ALL) { expect(row).toHaveLength(3); for (const t of row) { expect(t.length).toBeGreaterThan(1); expect(t).not.toMatch(/[\u2013\u2014]/); } expect(row[1]).toMatch(/[\u0600-\u06ff]/); if (row[2] !== 'AED {n}') expect(row[2]).toMatch(/[\u0900-\u097f]/); expect(row[0].toLowerCase()).not.toMatch(/should|must|dangerous|never/); } });
  it('has enough lines that the same one does not come each time', () => { expect(LINES.length).toBeGreaterThanOrEqual(8); const v = { level: 2 as const }, seen = new Set(Array.from({ length: 200 }, (_, i) => officerLine(v, 'en', i * 13))); expect(seen.size).toBe(LINES.length); for (let i = 0; i < 300; i++) for (const level of [1, 5] as const) expect(officerLine({ level }, 'ar', i, i % 2 > 0)).toMatch(/[\u0600-\u06ff]/); expect(whyText('red', 'hi')).toBe('लाल बत्ती'); expect(whyText('', 'en')).toBe(''); expect(pol('level', 'en', { n: 3 })).toContain('3'); });
});

describe('sound', () => {
  it('has sirens in the range of the ear and quieter with distance', () => { for (const k of [0, 1, 2]) for (let t = 0; t < 10; t += .01) { const f = pitch(k, t); expect(f).toBeGreaterThan(500); expect(f).toBeLessThan(1400); } expect(loud(10, 42)).toBeGreaterThan(loud(100, 42) * 4); });
});

describe('the map', () => {
  const v: PoliceView = { ...emptyPolice(), state: 'search', zone: { x: 0, y: 0, r: 200 }, units: [{ id: 1, kind: 'saloon', x: 500, y: 0, z: 0, h: 0, v: 0, steer: 0, sees: false, siren: true, damage: 0 }] };
  const calls = (view: PoliceView, near: boolean) => { const l: [string, number[]][] = [], ctx = new Proxy({}, { get: (_, k) => k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : (...a: number[]) => { l.push([String(k), a]); }, set: () => true }) as CanvasRenderingContext2D; drawPolice(ctx, view, x => x, y => -y, 1, 1, near ? { x: 0, y: 0, edge: 60 } : undefined); return l; };
  it('keeps a unit that is far away at the edge of the small map, and at its place on the large one', () => { const dot = (n: boolean) => calls(v, n).filter(c => c[0] === 'arc').at(-1)![1]; expect(dot(true)[0]).toBeCloseTo(60); expect(dot(false)[0]).toBe(500); });
  it('shows view cones only while they search', () => { const n = (s: PoliceView['state']) => calls({ ...v, state: s }, true).filter(c => c[0] === 'moveTo').length; expect(n('search')).toBe(1); expect(n('chase')).toBe(0); });
});
