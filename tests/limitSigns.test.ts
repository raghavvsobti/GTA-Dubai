import { readFileSync } from 'node:fs';
import { beforeAll, expect, test } from 'vitest';
import { apart, APART, BESIDE, discSize, layoutLimits, LIMITS, limitSteps, MIN_SIZE, MINS, Mount, type LimitSign } from '../src/core/limitSigns';
import { CF, Cls, EF, type Dir, type Edge } from '../src/core/types';
import { inside } from '../src/core/vehicle';
import { angle, World } from '../src/core/world';
import { loadGraph, loadTile, loadWorld, square } from './util';

/** Karama, Sheikh Zayed Road at Al Quoz, villas beside Al Wasl Road, Downtown with its tunnels, Airport Road with underpasses, Deira. */
const KEYS = ['0_0', '-5_-7', '-7_-8', '-2_-2', '5_0', '3_2'];
const cache = new Map<string, Promise<{ w: World; signs: LimitSign[]; all: LimitSign[] }>>();
/** One tile with its neighbours, as the game sees it. */
const area = (k: string) => cache.get(k) ?? cache.set(k, (async () => { const [x, y] = k.split('_').map(Number), w = await loadWorld(square(x - 1, y - 1, x + 1, y + 1)), own = layoutLimits(w, w.tiles.get(k)!), rest = [...w.tiles.values()].filter(t => t.key !== k).map(t => layoutLimits(w, t)); return { w, signs: apart(own, rest.flat()), all: rest.flat() }; })()).get(k)!;
const edge = (w: World, b: LimitSign) => w.edges.get(b.edge)!, name = (b: LimitSign) => `${b.limit} at ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
/** The next road for a driver who goes straight on. */
const ahead = (w: World, e: Edge, dir: Dir) => w.next(e, dir).filter(q => q.edge !== e && Math.abs(q.turn) < .9 && q.edge.cls <= 4 && !(q.edge.flags & (EF.LINK | EF.ROUNDABOUT)) === !(e.flags & (EF.LINK | EF.ROUNDABOUT))).sort((a, b) => Math.abs(a.turn) + (a.edge.name === e.name ? 0 : .5) - Math.abs(b.turn) - (b.edge.name === e.name ? 0 : .5))[0];

// Six times nine tiles take a while to lay out.
beforeAll(async () => { for (const k of KEYS) await area(k); }, 240000);

test('the picture has a cell for every limit in the map', async () => { const g = await loadGraph(); expect([...new Set(g.speed)].filter(v => !LIMITS.includes(v))).toEqual([]); });

test('every board shows the limit of its road, faces its drivers and says when the limit is an estimate', async () => {
  for (const k of KEYS) {
    const { w, signs } = await area(k); expect(signs.length, k).toBeGreaterThan(20); expect(signs.some(b => b.estimated) && signs.some(b => !b.estimated), k).toBe(true);
    for (const b of signs) {
      const e = edge(w, b), p = w.at(e, b.dir, b.s, 0), q = w.project(e, b.x, b.y); expect(e.tile).toBe(k); expect(b.limit, name(b)).toBe(e.speed); expect(b.estimated, name(b)).toBe(!!(e.cf & CF.SPEED)); if (b.dir === -1) expect(e.flags & EF.ONEWAY, name(b)).toBe(0);
      expect(Math.abs(angle(b.heading - p.h)), name(b)).toBeLessThan(1e-6); expect(Math.sign(b.dir === 1 ? q.lat : -q.lat), `${name(b)} on the wrong side`).toBe(b.mount === Mount.CEILING ? Math.sign(b.dir === 1 ? q.lat : -q.lat) : b.side); expect(b.size).toBeLessThanOrEqual(discSize(e));
      if (b.side < 0) expect(e.flags & EF.ONEWAY && e.lf >= 3 && e.cls <= Cls.TERTIARY, name(b)).toBeTruthy();
      expect(b.s, name(b)).toBeGreaterThan(b.dir === 1 ? e.trimA : e.trimB); expect(e.len - b.s, name(b)).toBeGreaterThan(b.dir === 1 ? e.trimB : e.trimA); expect(e.cls, name(b)).toBeLessThan(Cls.TRACK); expect(e.flags & EF.ROUNDABOUT, name(b)).toBe(0);
    }
  }
});

test('posts and discs stay out of every carriageway, house, water and crossing', async () => {
  let roof = 0, bridge = 0; for (const k of KEYS) {
    const { w, signs } = await area(k); for (const b of signs) {
      const own = edge(w, b);
      if (b.mount === Mount.CEILING) { roof++; expect(own.flags & (EF.TUNNEL | EF.COVERED), name(b)).toBeTruthy(); const low = b.z + b.up - b.size * .85 - w.at(own, b.dir, b.s, 0).z; expect(low, `${name(b)} hangs too low`).toBeGreaterThan(4.4); expect(low).toBeLessThan(5.6); continue; }
      if (b.mount === Mount.PARAPET) { bridge++; expect(w.at(own, b.dir, b.s, 0).o, name(b)).toBeGreaterThan(.29); } else { expect(b.z, `${name(b)} floats`).toBeCloseTo(w.terrain(b.x, b.y), 5); expect(w.project(own, b.x, b.y).d - b.size / 2, `${name(b)} over the lane`).toBeGreaterThan(own.hw); }
      for (const e of w.edgesNear(b.x, b.y)) { const p = w.project(e, b.x, b.y), up = w.centreZ(e, p.i, p.t) - b.z; if (up < 5.5 && up > -3.5) expect(p.d, `${name(b)} on road ${e.id}`).toBeGreaterThan(e.hw); }
      for (const q of w.buildingsNear(b.x, b.y)) expect(inside(q.b.rings[0], b.x - q.t.ox, b.y - q.t.oy), `${name(b)} in a house`).toBe(false);
      for (const t of w.tiles.values()) { const x = b.x - t.ox, y = b.y - t.oy, on = (r: Float32Array[]) => inside(r[0], x, y) && !r.slice(1).some(h => inside(h, x, y)); if (x < -100 || y < -100 || x > 1100 || y > 1100) continue; expect(t.water.some(q => on(q.rings)), `${name(b)} in water`).toBe(false); expect(t.fillets.some(on), `${name(b)} on a junction corner`).toBe(false); }
    }
  } expect(roof).toBeGreaterThan(0); expect(bridge).toBeGreaterThan(0);
});

test('a board of a side street never looks as if it belonged to the bigger road beside it', async () => {
  for (const k of KEYS) { const { w, signs } = await area(k); for (const b of signs) { const own = edge(w, b); if (own.cls < 5 || b.mount === Mount.CEILING) continue; for (const e of w.edgesNear(b.x, b.y)) if (e.cls <= 4 && e.speed !== b.limit) { const p = w.project(e, b.x, b.y), c = Math.cos(b.heading - p.h); if (p.d < e.hw + BESIDE - 1) expect(e.flags & EF.ONEWAY ? c : Math.abs(c), `${name(b)} faces the drivers of road ${e.id}`).toBeLessThan(.63); } } }
});

test('boards keep their distance from each other, from signals and from crossings', async () => {
  for (const k of KEYS) {
    const { w, signs } = await area(k); for (let i = 0; i < signs.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(signs[i].x - signs[j].x, signs[i].y - signs[j].y), `${name(signs[i])} and ${name(signs[j])}`).toBeGreaterThanOrEqual(APART);
    for (const t of w.tiles.values()) { for (const c of t.signals) for (const a of c.ap) { const e = w.edges.get(a.edge); if (!e) continue; const p = w.at(e, a.dir, a.s, e.hw + .9); expect(signs.filter(b => b.mount !== Mount.CEILING && Math.hypot(b.x - p.x, b.y - p.y) < APART).map(name), 'at a signal').toEqual([]); }
      for (const c of t.crossings) { const e = w.edges.get(c.edge); if (!e) continue; for (const l of [-e.hw - 1, e.hw + 1]) { const p = w.at(e, 1, c.s, l); expect(signs.filter(b => b.mount !== Mount.CEILING && Math.hypot(b.x - p.x, b.y - p.y) < 2.5).map(name), 'at a crossing').toEqual([]); } } }
  }
});

test('a driver on a main road soon sees the limit after it changes, and again on long roads', async () => {
  let changes = 0, seen = 0, km = 0, late = 0;
  for (const k of KEYS) {
    const { w, signs, all } = await area(k), by = new Map<string, LimitSign[]>(); for (const b of [...signs, ...all]) if (b.side > 0) { const q = `${b.edge}_${b.dir}`; (by.get(q) ?? by.set(q, []).get(q)!).push(b); }
    for (const e0 of w.tiles.get(k)!.edges) if (e0.cls <= Cls.TERTIARY && !(e0.flags & (EF.LINK | EF.ROUNDABOUT | EF.CLOSED))) {
      // Follow the road until the first board. It must come before twice the repeat distance.
      let e = e0, dir: Dir = 1, l = 0, hit = false; const limit = [2000, 2000, 1200, 1200, 800][e0.cls]; for (let i = 0; i < 200 && l < limit; i++) { if (by.get(`${e.id}_${dir}`)?.length) { hit = true; break; } l += e.len; const q = ahead(w, e, dir); if (!q) { l = -1; break; } e = q.edge; dir = q.dir; } if (l >= 0) { km += e0.len; if (!hit) late += e0.len; }
      const p = ahead(w, e0, 1); if (!p || p.edge.speed === e0.speed || e0.len < 15) continue; let run = 0, q: { edge: Edge; dir: Dir } | undefined = p, ok = false; for (let i = 0; i < 12 && q && q.edge.speed === p.edge.speed && run < 260; i++) { ok ||= by.get(`${q.edge.id}_${q.dir}`)?.some(b => run + b.s < 260) ?? false; run += q.edge.len; q = ahead(w, q.edge, q.dir); } if (run < 120) continue; changes++; if (ok) seen++;
    }
  }
  expect(changes).toBeGreaterThan(20); expect(seen / changes).toBeGreaterThan(.85); expect(late / km).toBeLessThan(.08);
});

test('a street gets one board where it leaves a bigger road, small service lanes get none', async () => {
  let doors = 0, lit = 0; const missed: string[] = []; for (const k of KEYS) {
    const { w, signs } = await area(k), by = new Set(signs.map(b => `${b.edge}_${b.dir}`));
    for (const e of w.tiles.get(k)!.edges) for (const d of (e.flags & EF.ONEWAY ? [1] : [1, -1]) as Dir[]) {
      if (e.cls < 5 || e.cls > 7 || e.len < 45 || e.flags & (EF.ROUNDABOUT | EF.CLOSED | EF.UNPAVED)) continue; const from = d === 1 ? e.a : e.b; if (!(w.nodes.get(from) ?? []).some(q => q.cls <= 4 && (q.b === from || !(q.flags & EF.ONEWAY)))) continue; doors++; if (by.has(`${e.id}_${d}`)) lit++; else missed.push(`${k} ${e.id} ${d} ${e.len.toFixed(0)} ${e.trimA} ${e.trimB} ${e.x[0].toFixed(0)} ${e.y[0].toFixed(0)}`);
    }
  }
  expect(doors).toBeGreaterThan(15); expect(lit / doors, missed.join('\n')).toBeGreaterThan(.75);
});

test('the layout does not depend on the order in which tiles arrive, and neighbours do not double a board', async () => {
  const keys = square(-1, -1, 1, 1), text = (l: LimitSign[]) => l.map(b => `${b.edge} ${b.dir} ${b.side} ${b.s.toFixed(2)} ${b.x.toFixed(2)}`).sort().join('\n'), a = await area('0_0'), b = await loadWorld([...keys].reverse()); b.add(await loadTile('0_2')); expect(text(layoutLimits(b, b.tiles.get('0_0')!))).toBe(text(layoutLimits(a.w, a.w.tiles.get('0_0')!)));
  const raw = new Map([...a.w.tiles.values()].map(t => [t.key, layoutLimits(a.w, t)])), fin = [...raw].flatMap(([k, l]) => apart(l, [...raw].filter(q => q[0] !== k).flatMap(q => q[1]))); for (let i = 0; i < fin.length; i++) for (let j = 0; j < i; j++) if (Math.hypot(fin[i].x - fin[j].x, fin[i].y - fin[j].y) < APART) expect.fail(`${name(fin[i])} and ${name(fin[j])}`);
  let steps = 0; const g = limitSteps(a.w, a.w.tiles.get('0_0')!); while (!g.next().done) steps++; expect(steps).toBeGreaterThan(300);
});

test('the blue minimum speed board only stands where the map has the tag', async () => {
  const tags = JSON.parse(readFileSync('public/world/manifest.json', 'utf8')).min_speed as Record<string, number[]>, by = new Map(Object.entries(tags).flatMap(([v, l]) => l.map(e => [e, +v] as [number, number]))); expect(by.size).toBeGreaterThan(900); for (const v of new Set(by.values())) expect(MINS).toContain(v);
  let blue = 0; for (const [x, y] of [[-17, -20], [-5, -7]]) {
    const w = await loadWorld(square(x - 1, y - 1, x + 1, y + 1)), t = w.tiles.get(`${x}_${y}`)!, plain = layoutLimits(w, t); w.minSpeed = by; const signs = layoutLimits(w, t); expect(signs.length).toBe(plain.length);
    signs.forEach((b, i) => { expect(b.min).toBe(by.get(b.edge)); expect([b.x, b.y]).toEqual([plain[i].x, plain[i].y]); if (!b.min) { expect(b.up).toBe(plain[i].up); return; } blue++; if (b.mount !== Mount.CEILING) expect(b.up - b.size * (.53 + MIN_SIZE), 'free height below the blue disc').toBeGreaterThan(2.2); });
    if (x === -5) expect(signs.some(b => b.min && b.y > -7000)).toBe(false); // no tag near Business Bay
  }
  expect(blue).toBeGreaterThan(5);
});
