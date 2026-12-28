import { expect, test } from 'vitest';
import { firstTier, fromMemo, Governor, type Gfx } from '../src/game/governor';
import { drawSize, SCALES } from '../src/render/resolution';

const px = (d: { w: number; h: number }) => `${d.w}x${d.h}`;

test('the picture has the pixels of the screen', () => {
  // A 4K monitor at 200 %, 150 % and 100 % scaling of the system.
  for (const [w, h, dpr] of [[1920, 1080, 2], [2560, 1440, 1.5], [3840, 2160, 1]] as const) for (const tier of ['medium', 'high', 'ultra'] as const) {
    const d = drawSize({ w, h }, dpr, 'auto', tier); expect(px(d), `${tier} at ${dpr}`).toBe('3840x2160'); expect([d.cw, d.ch]).toEqual([3840, 2160]);
  }
  expect(px(drawSize({ w: 1920, h: 1080 }, 2, 2160, 'low'))).toBe('3840x2160'); expect(px(drawSize({ w: 1920, h: 1080 }, 2, 1440, 'high'))).toBe('2560x1440'); expect(px(drawSize({ w: 1920, h: 1080 }, 2, 1080, 'high'))).toBe('1920x1080');
  // A fixed choice keeps the canvas at the pixels of the screen: the last pass stretches the picture, not the browser.
  expect(drawSize({ w: 1920, h: 1080 }, 2, 1080, 'high').cw).toBe(3840);
  // No screen gets more pixels than it has.
  expect(px(drawSize({ w: 1920, h: 1080 }, 1, 2160, 'ultra'))).toBe('1920x1080'); expect(px(drawSize({ w: 1366, h: 768 }, 1, 'native', 'low'))).toBe('1366x768');
  // A 5K screen: every pixel on ultra and on "native", 2160 lines otherwise.
  expect(px(drawSize({ w: 2560, h: 1440 }, 2, 'auto', 'ultra'))).toBe('5120x2880'); expect(px(drawSize({ w: 2560, h: 1440 }, 2, 'native', 'medium'))).toBe('5120x2880'); expect(px(drawSize({ w: 2560, h: 1440 }, 2, 'auto', 'high'))).toBe('3840x2160'); expect(drawSize({ w: 2560, h: 1440 }, 2, 'auto', 'high').cw).toBe(3840);
  // A phone with three pixels for each CSS pixel, both ways up. Before this it drew 852 x 393.
  expect(px(drawSize({ w: 852, h: 393 }, 3, 'auto', 'medium'))).toBe('2556x1179'); expect(px(drawSize({ w: 393, h: 852 }, 3, 'auto', 'medium'))).toBe('1179x2556'); expect(px(drawSize({ w: 852, h: 393 }, 3, 'auto', 'low'))).toBe('2556x1179');
  // The moving resolution: the scene shrinks, the canvas keeps its pixels. The lowest step on a phone is still 1.5 times the old picture in each direction.
  const d = drawSize({ w: 852, h: 393 }, 3, 'auto', 'medium', .66); expect(d.cw).toBe(2556); expect(d.w / 2556).toBeCloseTo(.66, 2); expect(d.w % 2 + d.h % 2).toBe(0); expect(drawSize({ w: 852, h: 393 }, 3, 'auto', 'low', .5).w).toBeGreaterThanOrEqual(1278);
  // A fixed choice is drawn exactly, whatever the frame rate says.
  expect(px(drawSize({ w: 1920, h: 1080 }, 2, 2160, 'high', .5))).toBe('3840x2160');
  // Without a last pass of its own the canvas carries the drawn size and the browser stretches it.
  const low = drawSize({ w: 1920, h: 1080 }, 1, 'auto', 'low', .75, false); expect([low.cw, low.ch]).toEqual([low.w, low.h]); expect(low.w).toBe(1440);
  // Odd sizes and pixel ratios never give an empty or an oversized picture.
  for (const dpr of [.5, 1, 1.25, 1.5, 2.625, 3, 4]) for (const [w, h] of [[1, 1], [320, 200], [411, 914], [3440, 1440]]) for (const s of SCALES) { const q = drawSize({ w, h }, dpr, 'auto', 'medium', s); expect(q.w).toBeGreaterThan(0); expect(q.w).toBeLessThanOrEqual(q.cw); expect(q.h).toBeLessThanOrEqual(q.ch); expect(q.cw).toBeLessThanOrEqual(q.nw); expect(q.ratio).toBeGreaterThan(0); }
});

/** Runs the governor with a device whose frame rate depends on the state. Returns every state it went through. */
function play(g: Governor, fps: (s: Gfx) => number, seconds: number, target = 60) { const seen: Gfx[] = []; let t = 0; while (t < seconds) { const dt = 1 / Math.min(target, fps(g.state)); t += dt; const n = g.frame(dt, target); if (n) seen.push(n); } return seen; }
const cost = { low: 1, medium: 2, high: 4, ultra: 7 };

test('the frame rate moves resolution first, then the tier', () => {
  // A device that holds 60 on high at full size, and 40 on ultra: it tries ultra once, comes back and stays.
  let g = new Governor({ tier: 'high', scale: 1, lean: false }, { phone: false, tiers: true, scales: true }), seen = play(g, s => 280 / cost[s.tier] / (s.scale * s.scale), 400);
  expect(seen.map(s => s.tier)).toEqual(['ultra', 'high']); expect(g.state).toEqual({ tier: 'high', scale: 1, lean: false }); expect(g.top).toBe('high'); expect(g.memo('x').top).toBe('high');
  // Too slow by a little: one small step of resolution, no content is taken away.
  g = new Governor({ tier: 'high', scale: 1, lean: false }, { phone: false, tiers: true, scales: true }); seen = play(g, s => 46 / (s.scale * s.scale), 60);
  expect(g.state.tier).toBe('high'); expect(g.state.scale).toBe(.85); expect(seen.length).toBe(1);
  // Far too slow: large steps, down to two thirds, and only then a tier.
  g = new Governor({ tier: 'high', scale: 1, lean: false }, { phone: false, tiers: true, scales: true }); seen = play(g, s => 70 / cost[s.tier] / (s.scale * s.scale), 120);
  const first = seen.findIndex(s => s.tier !== 'high'); expect(first).toBeGreaterThan(0); expect(seen.slice(0, first).every(s => s.scale >= .66)).toBe(true); expect(seen[first - 1].scale).toBe(.66); expect(g.state.tier).toBe('medium'); expect(seen.length).toBeLessThan(8);
  // A phone gives up far objects before it goes below three quarters, and never below two thirds on a tier above the lowest.
  g = new Governor({ tier: 'medium', scale: 1, lean: false }, { phone: true, tiers: true, scales: true }); seen = play(g, s => 26 / (s.scale * s.scale) * (s.lean ? 1.15 : 1) * (s.tier === 'low' ? 2 : 1), 200);
  expect(seen.some(s => s.lean)).toBe(true); expect(seen.filter(s => s.tier === 'medium').every(s => s.scale >= .66)).toBe(true); const lean = seen.findIndex(s => s.lean); expect(seen.slice(0, lean).every(s => s.scale >= .75)).toBe(true);
  // The lowest tier may go down to half.
  g = new Governor({ tier: 'low', scale: 1, lean: false }, { phone: false, tiers: true, scales: true }); play(g, s => 12 / (s.scale * s.scale), 120); expect(g.state).toEqual({ tier: 'low', scale: .5, lean: false });
  // Steady frames give the pixels back.
  g = new Governor({ tier: 'medium', scale: .66, lean: true }, { phone: true, tiers: false, scales: true }); play(g, () => 60, 120); expect(g.state).toEqual({ tier: 'medium', scale: 1, lean: false });
  // A fixed tier and a fixed resolution: nothing moves.
  g = new Governor({ tier: 'ultra', scale: 1, lean: false }, { phone: false, tiers: false, scales: false }); expect(play(g, () => 12, 60)).toEqual([]);
  // A cap of 30 is a target of 30: a device at 30 is fine, one at 22 loses pixels.
  g = new Governor({ tier: 'high', scale: 1, lean: false }, { phone: false, tiers: true, scales: true }); expect(play(g, () => 30, 60, 30).filter(s => s.scale < 1 || s.tier === 'medium')).toEqual([]);
  g = new Governor({ tier: 'high', scale: 1, lean: false }, { phone: false, tiers: false, scales: true }); play(g, s => 22 / (s.scale * s.scale), 60, 30); expect(g.state.scale).toBeLessThan(1);
  // One long frame when a street arrives changes nothing.
  g = new Governor({ tier: 'high', scale: 1, lean: false }, { phone: false, tiers: false, scales: true }); let n = 0; for (let i = 0; i < 1800; i++) if (g.frame(i % 40 ? 1 / 60 : .09)) n++; expect(n).toBe(0);
  // A screen or a power saving mode that shows 30 frames: fewer pixels and a lower tier bring nothing, so both come back and the picture stays as it was.
  g = new Governor({ tier: 'high', scale: 1, lean: false }, { phone: true, tiers: true, scales: true }); seen = play(g, () => 30, 300); expect(g.state).toEqual({ tier: 'high', scale: 1, lean: false }); expect(seen.length).toBeLessThanOrEqual(6); expect(seen.every(s => s.tier !== 'low')).toBe(true);
  // The processor sets the pace: pixels do not help, a lower tier does. The picture keeps its sharpness.
  g = new Governor({ tier: 'high', scale: 1, lean: false }, { phone: false, tiers: true, scales: true }); play(g, s => ({ low: 60, medium: 56, high: 40, ultra: 30 })[s.tier], 200); expect(g.state).toEqual({ tier: 'medium', scale: 1, lean: false });
  // It never swings: a step up that failed is not tried again for a minute, then two, then four.
  g = new Governor({ tier: 'medium', scale: .85, lean: false }, { phone: false, tiers: false, scales: true }); seen = play(g, s => s.scale === 1 ? 45 : 60, 600); expect(seen.filter(s => s.scale === 1).length).toBeLessThanOrEqual(4); expect(g.state.scale).toBe(.85);
});

test('where a device starts', () => {
  expect(firstTier('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)', false)).toBe('low'); expect(firstTier('', false)).toBe('high'); expect(firstTier('ANGLE (NVIDIA, NVIDIA GeForce GTX 1060 6GB Direct3D11)', false)).toBe('high'); expect(firstTier('ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)', false)).toBe('medium');
  expect(firstTier('', true)).toBe('medium'); expect(firstTier('Adreno (TM) 740', true)).toBe('medium'); expect(firstTier('Adreno (TM) 506', true)).toBe('low'); expect(firstTier('Mali-G52', true)).toBe('low'); expect(firstTier('Apple GPU', true)).toBe('medium');
  const m = new Governor({ tier: 'high', scale: .85, lean: false }, { phone: false, tiers: true, scales: true }).memo('chip'); expect(fromMemo(JSON.parse(JSON.stringify(m)), 'chip')).toEqual(m); expect(fromMemo(m, 'other')).toBeNull(); expect(fromMemo({ ...m, scale: .9 }, 'chip')).toBeNull(); expect(fromMemo(null, 'chip')).toBeNull(); expect(fromMemo({ ...m, tier: 'best' }, 'chip')).toBeNull();
});

/** A drive in minutes, then a look at the map. steps: what moved while the street was seen, rests: what moved behind the map. */
function trip(g: Governor, fps: (s: Gfx) => number, legs: number[], stop?: (t: number, s: Gfx) => number) {
  const steps: Gfx[] = [], rests: Gfx[] = []; let t = 0, was = { ...g.state }; const big = (n: Gfx) => n.tier !== was.tier || n.lean !== was.lean;
  for (const leg of legs) { const end = t + leg; while (t < end) { const dt = stop?.(t, g.state) || 1 / Math.min(60, fps(g.state)); t += dt; const n = g.frame(dt, 60, true); if (n) { expect(big(n), 'no tier step while somebody looks').toBe(false); steps.push(n); was = n; } } const n = g.rest(); if (n) { rests.push(n); was = n; } }
  return { steps, rests };
}
test('while somebody drives only the resolution moves, the tier steps behind a screen', () => {
  const at = (tier: Gfx['tier'], phone = false) => new Governor({ tier, scale: 1, lean: false }, { phone, tiers: true, scales: true }), load = (k: number) => (s: Gfx) => k / cost[s.tier] / (s.scale * s.scale);
  // Holds high, not ultra: one trial behind the map. It fails in the drive, goes back behind the next screen and is never tried again.
  let g = at('high'), q = trip(g, load(280), [60, 40, 60, 60, 300, 60, 60]); expect(q.rests.map(s => s.tier)).toEqual(['ultra', 'high']); expect(g.state).toEqual({ tier: 'high', scale: 1, lean: false }); expect(g.memo('x').top).toBe('high');
  // A strong machine still ends at the best picture.
  g = at('high'); q = trip(g, () => 200, [60, 60, 60]); expect(q.rests.map(s => s.tier)).toEqual(['ultra']); expect(q.steps).toEqual([]); expect(g.state.tier).toBe('ultra');
  // A weak one gives up pixels on the road, and the tier when it can. The next start knows it even if the player never opens a screen.
  g = at('high'); q = trip(g, load(40), [60]); expect(q.steps.length).toBeGreaterThan(0); expect(q.steps.at(-1)!.scale).toBe(.5); expect(q.rests.map(s => s.tier)).toEqual(['medium']);
  g = at('high'); for (let i = 0; i < 1200; i++) g.frame(1 / 20, 60, true); expect(g.wish).toBe('down'); expect(g.memo('x').tier).toBe('medium');
  // Stops of a third of a second hide in the median. They end a trial, and many of them ask for a lower tier.
  const hitch = (every: number, on: Gfx['tier']) => { let last = 0; return (t: number, s: Gfx) => s.tier === on && t - last > every ? (last = t, .33) : 0; };
  g = at('high'); q = trip(g, () => 200, [60, 60, 200, 200], hitch(4, 'ultra')); expect(q.rests.map(s => s.tier)).toEqual(['ultra', 'high']); expect(g.top).toBe('high');
  g = at('high'); q = trip(g, () => 200, [60, 60], hitch(2, 'high')); expect(q.rests[0].tier).toBe('medium');
  // A stop now and then is no reason to give up anything, and a break of the tab is no stop.
  g = at('high'); q = trip(g, () => 58, [120], hitch(15, 'high')); expect(q.steps).toEqual([]); expect(g.wish).not.toBe('down');
  g.set({ tiers: false }); expect(g.rest()).toBeNull();
  // Far too slow with nothing left to give up: after ten seconds of it the player is told once that a pause helps. After the pause it is quiet again.
  g = at('high'); let told = 0; for (let i = 0, t = 0; t < 90; i++) { const dt = 1 / (12 / (g.state.scale + .5)); t += dt; g.frame(dt, 60, true); if (g.slow && !told) told = t; } expect(told).toBeGreaterThan(12); expect(told).toBeLessThan(60); expect(g.rest()!.tier).toBe('medium'); expect(g.slow).toBe(false);
  // The programs of the new tier were not ready when the player drove on: the step waits for the next pause.
  g = at('high'); for (let i = 0; i < 60 * 30 && g.wish !== 'down'; i++) g.frame(1 / 14, 60, true); expect(g.rest()!.tier).toBe('medium'); expect(g.undo().tier).toBe('high'); expect(g.wish).toBe('down'); expect(g.rest()!.tier).toBe('medium');
  // Sharper pictures that did not hold are tried twice, not all day.
  g = at('high'); q = trip(g, load(190), [1800]); expect(q.steps.filter(s => s.scale === 1)).toHaveLength(2); expect(g.state.scale).toBe(.85);
});
