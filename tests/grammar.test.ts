import { expect, test } from 'vitest';
import { FACADE_LIB } from '../src/render/facade';
import { coat, COATS, Dresser, hasBalcony, jutBays, look, MAT, opening, roofHut, shopUnits, stepped, storeys, trimmed, wallsOf } from '../src/render/grammar';
import { baseOf, buildTile } from '../src/render/mesh';
import { opened } from '../src/core/passages';
import { loadTile } from './util';

const inside = (r: ArrayLike<number>, x: number, y: number) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };

/** Distance to the outline. */
const edge = (r: ArrayLike<number>, x: number, y: number) => { let d = 1e9; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const bx = r[i] - r[j], by = r[i + 1] - r[j + 1], k = Math.max(0, Math.min(1, ((x - r[j]) * bx + (y - r[j + 1]) * by) / (bx * bx + by * by || 1))); d = Math.min(d, Math.hypot(r[j] + bx * k - x, r[j + 1] + by * k - y)); } return d; };

test('whole storeys fill the height of a house and none is lower or higher than people build', () => {
  for (const k of [0, 1, 2, 4, 6, 7]) for (let H = 6.1; H < 200; H += .7) { const s = storeys(k, H), top = s.base + (s.n - 1) * s.fh; expect(top).toBeCloseTo(H, 5); expect(s.fh).toBeGreaterThan(k === 4 ? 3.5 : 2.5); expect(s.fh).toBeLessThan(k === 4 ? 7.3 : 5.2); }
  expect(storeys(0, 20).base).toBe(4.2); expect(storeys(0, 20, false).base).not.toBe(4.2); expect(storeys(1, 9).base).toBeCloseTo(storeys(1, 9).fh, 6);
});
test('no window is cut by the end of a wall, by its neighbour, by the floor or by the roof', () => {
  let n = 0; for (const k of [0, 1, 6, 7]) for (let a = 0; a < 90; a++) { const H = 6.5 + a * .63, l = look(k, a / 90 + .003, H); for (const L of [3, 5.5, 9, 14.2, 31]) { const cnt = Math.max(1, Math.floor(L / l.bay + .3)), w = L / cnt; for (let i = 0; i < cnt; i++) for (let f = 0; f < l.st.n; f++) { const o = opening(l, i, f, w, L, cnt); if (!o) continue; n++; expect(o.hw * 2).toBeLessThan(w); expect(o.y).toBeGreaterThan(.2); expect(o.y + o.h).toBeLessThan(H - .2); if (l.shops && f === 1) expect(o.y).toBeGreaterThan(4.3); } } }
  expect(n).toBeGreaterThan(3000);
});
test('the shader paints with the same coats', () => { let last = 0; for (const c of COATS) { expect(c[0]).toBeGreaterThan(last); last = c[0]; expect(FACADE_LIB).toContain(`vec3(${c.slice(1).map(v => v.toFixed(4)).join(',')})`); } expect(last).toBe(1); expect(coat(.99, .5)[0]).toBeCloseTo(COATS[COATS.length - 1][1] * .98, 5); });
test('pieces that stand forward leave the corners alone and do not touch each other', () => { let n = 0; for (let s = .004; s < 1; s += .01) for (const L of [16, 24, 40, 77]) { const l = look(0, s, 18), q = jutBays(l, L), cnt = Math.floor(L / l.bay + .3); let at = 0; for (const [a, b] of q) { n++; expect(a).toBeGreaterThan(at); expect(b).toBeLessThan(cnt); at = b; } } expect(n).toBeGreaterThan(100); expect(jutBays(look(1, .5, 9), 40)).toEqual([]); });
test('parts stay out of the houses beside them and within reach of their cell', async () => {
  const t = await loadTile('0_0'), m = buildTile(t, 1); let n = 0, bad = 0;
  for (const c of m.parts) { expect(c.tone.length).toBe(c.size.length); for (let i = 0; i < c.pos.length / 3; i++) { const [l, h, d, a] = c.size.subarray(i * 4, i * 4 + 4), g = a / 65536 * 2 * Math.PI, x = c.pos[i * 3] + Math.sin(g) * d / 100, y = -c.pos[i * 3 + 2] - Math.cos(g) * d / 100, z = c.pos[i * 3 + 1]; n++; void l;
    expect(Math.hypot(x - c.x, -y - c.z, z - c.y)).toBeLessThan(c.r + .1); if (d > 130) continue; for (const b of t.buildings) if (b.kind !== 9 && b.h + baseOf(b, t) - 1.5 > z + h / 100 && x > b.minx && x < b.maxx && y > b.miny && y < b.maxy && (stepped(b)?.filter(e => e.from + baseOf(b, t) < z && e.top + baseOf(b, t) > z + h / 100).map(e => e.ring) ?? [b.rings[0]]).some(r => inside(r, x, y)) && /* where a road runs, the house is open */ !opened(b, x + t.ox, y + t.oy)) { bad++; break; } } }
  expect(n).toBeGreaterThan(20000); expect(n).toBeLessThan(160001); expect(bad / n).toBeLessThan(.03);
}, 60000);
test('nothing but signs of shops and piers hangs lower than a car is high in front of a wall', async () => {
  const t = await loadTile('-1_0'), m = buildTile(t, 1); let low = 0; for (const c of m.parts) for (let i = 0; i < c.pos.length / 3; i++) { const a = c.size[i * 4 + 3] / 65536 * 2 * Math.PI, X = c.pos[i * 3] - Math.sin(a) * .4, Y = -c.pos[i * 3 + 2] + Math.cos(a) * .4, b = t.buildings.find(b => X > b.minx && X < b.maxx && Y > b.miny && Y < b.maxy && inside(b.rings[0], X, Y)); if (!b || b.kind === 1) continue; const z = c.pos[i * 3 + 1] - baseOf(b, t); if (z < 3 && z > -.5 && c.size[i * 4 + 2] > 115 && c.size[i * 4 + 1] > 15) low++; } expect(low).toBe(0);
}, 60000);
test('cut and round corners stay inside the outline of the map', () => {
  const r = Float32Array.of(0, 0, 40, 0, 40, 30, 0, 30), cut = trimmed(r, 3, 1)!, round = trimmed(r, 5, 4)!; expect(cut.length).toBe(16); expect(round.length).toBe(40); for (const q of [cut, round]) for (let i = 0; i < q.length; i += 2) { expect(q[i]).toBeGreaterThanOrEqual(0); expect(q[i]).toBeLessThanOrEqual(40); expect(q[i + 1]).toBeGreaterThanOrEqual(0); expect(q[i + 1]).toBeLessThanOrEqual(30); }
  expect(trimmed(Float32Array.of(0, 0, 4, 0, 4, 4, 0, 4), 3, 1)).toBeNull(); expect(trimmed(Float32Array.of(0, 30, 40, 30, 40, 0, 0, 0), 3, 1)!.length).toBe(16); const ell = trimmed(Float32Array.of(0, 0, 60, 0, 60, 30, 30, 30, 30, 60, 0, 60), 3, 1)!; expect([...ell].join()).toContain('30,30'); expect(ell.length).toBe(22);
});
test('a tower with steps keeps its outline on the ground and its height', async () => {
  let n = 0; for (const k of ['-3_-6', '-4_-6', '-17_-19']) { const t = await loadTile(k); for (const b of t.buildings) { const q = stepped(b); if (!q) continue; n++; expect(q[0].ring).toBe(b.rings[0]); expect(q[0].from).toBe(0); if (b.shape?.top) expect(q[q.length - 1].top).toBeLessThan(b.h - 5); else expect(q[q.length - 1].top).toBeCloseTo(b.h, 1); for (let i = 1; i < q.length; i++) { expect(q[i].from).toBeCloseTo(q[i - 1].top, 6); expect(q[i].top).toBeGreaterThan(q[i].from + 5); for (let j = 0; j < q[i].ring.length; j += 2) expect(inside(q[i - 1].ring, q[i].ring[j], q[i].ring[j + 1]) || edge(q[i - 1].ring, q[i].ring[j], q[i].ring[j + 1]) < .02).toBe(true); } } } expect(n).toBeGreaterThan(5);
}, 60000);
test('the room over the stairs stands on the roof', () => { const r = [0, 0, 30, 0, 30, 14, 0, 14], w = wallsOf(r, true); expect(w.map(q => q.L)).toEqual([30, 14, 30, 14]); expect(w.every(q => Math.abs(q.ta - 1) < 1e-9 && q.ca)).toBe(true); for (let s = .01; s < 1; s += .05) { const h = roofHut(look(0, s, 18), w, 420)!; expect(h).toBeTruthy(); const x = h.w.x0 + h.w.dx * h.u - h.w.dy * h.deep, y = h.w.y0 + h.w.dy * h.u + h.w.dx * h.deep; expect(inside(r, x, y)).toBe(true); } });
test('balconies start above the shops', () => { for (let s = 0; s < 1; s += .01) expect(hasBalcony(look(0, s, 20), 1, 1, 3.4)).toBe(false); expect(MAT.WALL).toBe(0); expect(new Dresser({ buildings: [] } as never).done()).toEqual([]); });
test('what each quality level draws around a street stays within its budget', async () => {
  const { TIERS } = await import('../src/render/scene'), t = await loadTile('0_0'), sets = [0, 1].map(d => buildTile(t, d).parts), out: Record<string, number[]> = {};
  for (const q of ['low', 'medium', 'high', 'ultra'] as const) { const r = TIERS[q].dress; let boxes = 0, calls = 0; for (const c of sets[TIERS[q].detail]) if (Math.hypot(c.x - 62, c.z + 84) < r[c.reach] + c.r) { boxes += c.pos.length / 3; calls++; } out[q] = [calls, boxes * 12]; }
  console.log(JSON.stringify(out)); expect(out.low).toEqual([0, 0]); expect(out.medium[0]).toBeLessThan(40); expect(out.medium[1]).toBeLessThan(330000); expect(out.high[0]).toBeLessThan(60); expect(out.high[1]).toBeLessThan(520000); expect(out.ultra[1]).toBeLessThan(765000);
}, 60000);
test('colour and material from the map win over the paint the game would pick', async () => {
  const rows = (await import('../data/building_looks.json')).default; const { applyLook } = await import('../src/core/looks'); let n = 0; for (const k of ['-2_-4', '-3_-6', '0_0', '-3_-2', '1_2', '-4_-6', '-17_-19', '2_1']) { const t = await loadTile(k); n += t.buildings.filter(b => b.paint !== undefined).length; } expect(rows.length).toBeGreaterThan(200); expect(n).toBeGreaterThan(0);
  const mk = (kind: number, h: number, seed: number) => ({ kind, h, seed, mh: 0, flags: 0, rings: [], minx: 0, maxx: 0, miny: 0, maxy: 0 }); for (let s = 0; s < 65536; s += 977) for (const h of [12, 40, 120]) { const g = mk(0, h, s), c = mk(2, h, s), w = mk(6, h, s); applyLook(g, 0xabc, 1); applyLook(c, -1, 2); applyLook(w, -1, 3); expect(look(g.kind, g.seed / 65536, h).curtain).toBe(true); expect(look(c.kind, c.seed / 65536, h).curtain).toBe(false); expect(look(w.kind, w.seed / 65536, h).curtain).toBe(false); expect(look(0, .3, 12, true, false, 0xf00).paint[0]).toBeCloseTo(.88, 5); }
});
test('the units of the shop fronts keep their number and width', () => { expect([7, 8, 14, 21.6, 40, 120].map(L => shopUnits(L).n)).toEqual([1, 1, 3, 4, 7, 22]); const u = shopUnits(40); expect(u.w * u.n).toBeCloseTo(40, 9); expect([u.from, u.to]).toEqual([3.12, 4.08]); });
