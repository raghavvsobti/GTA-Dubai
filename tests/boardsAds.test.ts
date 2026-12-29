import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
import sheet from '../data/boards_sheet.json';
import { adOf, adPosts, APPS, COLUMN, FACE, heightOf, lookedAt, OVER, PLACES, shown, STAY, tall, TURN, type AdPlace } from '../src/core/boardsAds';
import type { Gate } from '../src/core/salik';
import { SOLID_N } from '../src/core/solids';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { build, faces, FRONT, FULL, Steel } from '../src/render/boardsKit';
import { follow, hiddenSign, hidesTower, inHouse, paving, readable, toRail, trouble } from '../tools/boardRules';
import { cityAt, signsNear, type City } from './adCity';

const man = JSON.parse(readFileSync('public/world/manifest.json', 'utf8')) as { salik: Gate[] }, LINES = APPS.flatMap(a => a.lines), name = (p: AdPlace) => `${p.zone} ${p.k} ${p.l[0]} at ${p.x}, ${p.y}`;

describe('the campaigns', () => {
  test('eight apps, at most six words in a line, English and Arabic on each board, the card in three languages', () => {
    expect(APPS.map(a => a.name)).toEqual(['Tijori', 'Closeout', 'Betterish', 'VibeCheck', 'Reelbrain', 'SwipeWipe', 'LastSip', 'LastPuff']); expect(new Set(LINES.map(l => l.id)).size).toBe(LINES.length);
    for (const l of LINES) { for (const t of [l.en, l.ar]) expect(t.join(' ').split(/\s+/).length, l.id).toBeLessThanOrEqual(6); expect(l.ar.join('')).toMatch(/[\u0600-\u06ff]/); expect(l.en.join('')).not.toMatch(/[\u0600-\u06ff]/); }
    for (const a of APPS) { expect(a.about.en).toMatch(/\.$/); expect(a.about.ar).toMatch(/[\u0600-\u06ff]/); expect(a.about.hi).toMatch(/[\u0900-\u097f]/); }
  });
  test('no address, price, number of users or badge, and no long dash', () => { const all = JSON.stringify(APPS); expect(all).not.toMatch(/https?:|www\.|@|\.dev|\.com|[$€%]|AED|App Store|Google|download|\u2014|\u2013/i); expect(LINES.map(l => l.en.join(' ')).join(' ')).not.toMatch(/\d|\bbest\b/i); });
  test('every line has its two cells on the sheet of the low setting, and none lie on each other', () => {
    expect(Object.keys(sheet).sort()).toEqual(LINES.map(l => l.id).sort()); const l = Object.values(sheet).flat(); for (const [i, [x, y, w, h]] of l.entries()) { expect(Math.min(x, y)).toBeGreaterThanOrEqual(0); expect(Math.max(x + w, y + h)).toBeLessThanOrEqual(1); for (const [a, b, c, d] of l.slice(i + 1)) expect(x < a + c && a < x + w && y < b + d && b < y + h).toBe(false); }
  });
  const dir = 'public/assets/boards/'; test.skipIf(!existsSync(dir))('the pictures are there and stay under 2.5 MB', () => { const f = readdirSync(dir); for (const l of LINES) for (const k of ['', '-p']) expect(f).toContain(`${l.id}${k}.ktx2`); expect(f.reduce((n, q) => n + statSync(dir + q).size, 0)).toBeLessThan(2.5 * 1048576); });
});

describe('the places', () => {
  test('one board for each way before all ten toll gates, and more than thirty others', () => {
    for (const g of man.salik) { const l = PLACES.filter(p => p.zone === `salik ${g.name}`); expect(l.length, g.name).toBe(2); for (const q of g.gantries) expect(l.filter(p => Math.cos(p.h - q.h) > .6).length, g.name).toBe(1); for (const p of l) expect(adOf(p.l[0]).app.id).toBe('tijori'); } expect(PLACES.filter(p => !p.zone.startsWith('salik')).length).toBeGreaterThan(30);
    for (const k of ['pole', 'gantry', 'city', 'wall', 'screen'] as const) expect(PLACES.some(p => p.k === k), k).toBe(true); for (const z of ['szr', 'khail', 'downtown', 'marina', 'deira', 'karama', 'airport', 'mall']) expect(PLACES.some(p => p.zone === z), z).toBe(true);
  });
  test('no two alike in a row', () => { for (const [i, p] of PLACES.entries()) for (const q of PLACES.slice(i + 1)) /* on one road: beside each other means another road */ if (Math.cos(p.h - q.h) > .5 && Math.hypot(p.x - q.x, p.y - q.y) < 2600 && Math.abs((q.x - p.x) * Math.sin(p.h) - (q.y - p.y) * Math.cos(p.h)) < 400) expect(p.l[0], `${name(p)} and ${name(q)}`).not.toBe(q.l[0]); });
  test('the second half of a line stands after the first, 140 to 260 m on', () => { const pairs = [['tijori-where', 'tijori-texts'], ['swipewipe-forty', 'swipewipe-one'], ['lastpuff-breath', 'lastpuff-only']]; for (const [a, b] of pairs) expect(PLACES.some((p, i) => { const q = PLACES[i + 1]; if (p.l[0] !== a || q?.l[0] !== b) return false; const d = Math.hypot(q.x - p.x, q.y - p.y), ahead = (q.x - p.x) * Math.cos(p.h) + (q.y - p.y) * Math.sin(p.h); return d > 140 && d < 260 && ahead > 100; }), a).toBe(true); });
  test('large screens show several pictures', () => { for (const p of PLACES) { for (const l of p.l) expect(adOf(l), l).toBeTruthy(); expect(p.l.length).toBe(p.k === 'screen' ? 4 : p.k === 'city' ? 2 : 1); expect(new Set(p.l).size).toBe(p.l.length); } });
  const areas = new Map<string, AdPlace[]>(); for (const p of PLACES) { const k = `${Math.floor(p.x / 2000)}_${Math.floor(p.y / 2000)}`; (areas.get(k) ?? areas.set(k, []).get(k)!).push(p); }
  for (const [k, l] of areas) describe(`around ${k}`, () => {
    let c: City; const [i, j] = k.split('_').map(Number); beforeAll(async () => { c = await cityAt(i * 2000 + 1000, j * 2000 + 1000, 1450); }, 120000);
    for (const p of l) test(name(p), () => {
      const w = c.w; expect(trouble(w, c.rail, p)).toBeNull();
      // The same once more without the helper: corners and foot against roads, houses and tracks.
      const H = heightOf(p), X = Math.sin(p.h), Y = -Math.cos(p.h); for (let a = -.5; a <= .5; a += .125) { const x = p.x + X * a * p.w, y = p.y + Y * a * p.w; for (const e of w.edgesNear(x, y)) { const q = w.project(e, x, y); if (q.over < .5 && Math.abs(q.lat) < e.hw) { const z = w.centreZ(e, q.i, q.t); if (z < p.u + H) expect(p.u - .34 - z, 'height over the lanes').toBeGreaterThanOrEqual(OVER); } } if (p.k !== 'city') expect(inHouse(w, x, y, p.u)).toBe(false); expect(toRail(c.rail, x, y)).toBeGreaterThan(p.k === 'city' ? 1 : 6.9); }
      if (!p.legs && p.k !== 'wall') { expect([...paving(w, p.x, p.y, .3)].length, 'foot on a road').toBe(0); expect(Math.abs(w.terrain(p.x, p.y) - p.z)).toBeLessThan(.2); }
      if (p.k === 'wall') { expect(inHouse(w, p.x + Math.cos(p.h) * 1.2, p.y + Math.sin(p.h) * 1.2, p.u + H), 'a house behind it').toBe(true); return; }
      /* the largest road in reach is the one it is made for */ let road = null, d = 1e9; for (const o of [0, 8, 16, 24, 32, -10, -20]) for (const e of w.edgesNear(p.x - X * o, p.y - Y * o)) { const q = w.project(e, p.x, p.y); const far = q.d - e.hw + e.cls * 50; if (q.over < 1 && q.d - e.hw < 45 && far < d && Math.abs(Math.cos(q.h - p.h)) > .9) for (const D of [1, -1] as const) if (D * Math.cos(q.h - p.h) > 0 && (D === 1 ? e.lf : e.lb)) { d = far; road = { e, D, s: D === 1 ? q.s : e.len - q.s }; } } expect(road, 'a road beside it').toBeTruthy(); const way = follow(w, road!.e, road!.D, road!.s, 420, true); /* the view of the tower belongs to the road that runs towards it */ if (/^Sheikh Zayed/.test(c.g.names[road!.e.name]?.[0] ?? '')) expect(hidesTower(p, way), `hides the tower from road ${road!.e.id}, ${road!.e.cls}`).toBe(false); if (p.k !== 'gantry') expect(readable(w, p, way)).toBeGreaterThan(.5);
      if (p.k !== 'city') for (const s of signsNear(c, p.x, p.y, 400)) expect(hiddenSign(p, s, s.way()), `hides ${s.name} at ${s.x.toFixed(0)}, ${s.y.toFixed(0)}, ${s.z.toFixed(1)}`).toBe(false);
      const g = man.salik.find(q => `salik ${q.name}` === p.zone)?.gantries.find(q => Math.cos(q.h - p.h) > .6); if (g) { const on = Math.max(...g.edges.map(([id, dir, s]) => { let m = 0; for (const q of follow(w, w.edges.get(id)!, dir, s, 420, true, 5)) if (!m && Math.hypot(q.x - p.x, q.y - p.y) < 60 && Math.abs((q.x - p.x) * Math.cos(q.h) + (q.y - p.y) * Math.sin(q.h)) < 6) m = q.d; return m; })); expect(on, 'metres to the gate').toBeGreaterThanOrEqual(140); expect(on).toBeLessThanOrEqual(360); }
      w.standing.set('ads', adPosts([p])); const [f] = [...adPosts([p])], z = f[3] + 1.5; expect(w.solids.hit(f[0], f[1], z, 0), 'solid').toBe(true); expect(w.solids.near(f[0], f[1]).d.length % SOLID_N).toBe(0); w.standing.set('ads', []);
    });
  });
});

test('a screen shows each picture for eight seconds and changes softly, or at once for people who want no movement', () => {
  expect(shown(4, 1)).toEqual({ a: 0, b: 1, mix: 0 }); expect(shown(4, STAY + .1).a).toBe(1); expect(shown(4, STAY * 4 - .01)).toMatchObject({ a: 3, b: 0 }); let last = -1; for (let i = 0; i < 12; i++) { const m = shown(4, STAY - TURN + i * TURN / 12).mix; expect(m).toBeGreaterThanOrEqual(last); last = m; } expect(last).toBeGreaterThan(.9); expect(shown(4, STAY - .1, true).mix).toBe(0); expect(shown(1, 100)).toEqual({ a: 0, b: 0, mix: 0 });
});
test('somebody on foot reads a panel in front of the eyes, not one behind the back', () => {
  const p = PLACES.find(q => q.k === 'city')!, x = p.x - Math.cos(p.h) * 3, y = p.y - Math.sin(p.h) * 3; expect(lookedAt(PLACES, x, y, p.h)).toBe(p); expect(lookedAt([p], x, y, p.h + Math.PI)).toBeNull(); expect(lookedAt([p], p.x - 40, p.y, 0)).toBeNull(); const q = PLACES.find(a => a.k === 'pole')!; expect(lookedAt([q], q.x - Math.cos(q.h) * 30, q.y - Math.sin(q.h) * 30, q.h)).toBe(q); expect(lookedAt([q], q.x + Math.cos(q.h) * 30, q.y + Math.sin(q.h) * 30, q.h + Math.PI)).toBeNull();
});
test('the steel is closed and light on corners, the face looks at the reader, and nothing hangs lower than the catwalk', () => {
  for (const p of PLACES) for (const fine of [true, false]) {
    const s = new Steel(p.x, p.y); build(s, p, fine); const g = s.geometry(), a = g.attributes.position.array; expect(a.length / 9, name(p)).toBeLessThan(fine ? 5200 : 700); for (const v of a) if (!Number.isFinite(v)) throw new Error(name(p));
    if (p.k !== 'city' && !p.legs) for (let i = 0; i < a.length; i += 3) if (Math.hypot(a[i], a[i + 2]) > COLUMN + 2.2) expect(a[i + 1]).toBeGreaterThan(p.u - .4);
    /* nothing of the box lies over the picture */ const R = new Raycaster(new Vector3(...s.map([-20, p.u + heightOf(p) * .6, p.w * .1])), new Vector3(Math.cos(p.h), 0, -Math.sin(p.h))).intersectObject(new Mesh(g, new MeshBasicMaterial({ side: DoubleSide })))[0]; expect(R.distance, `${name(p)} covered`).toBeGreaterThan(20 + FRONT[p.k]);
    const f = faces(s, [{ q: p, cell: FULL }]), n = f.attributes.normal; expect(n.getX(0) * Math.cos(p.h) - n.getZ(0) * Math.sin(p.h)).toBeCloseTo(-1, 5); const P = f.attributes.position, u = [0, 1, 2].map(i => [P.getX(i), P.getY(i), P.getZ(i)]), e1 = u[1].map((v, i) => v - u[0][i]), e2 = u[2].map((v, i) => v - u[0][i]); expect((e1[1] * e2[2] - e1[2] * e2[1]) * n.getX(0) + (e1[0] * e2[1] - e1[1] * e2[0]) * n.getZ(0), 'front side').toBeGreaterThan(0);
  } expect(tall('city')).toBe(true); expect(FACE.pole[0] / FACE.pole[1]).toBeCloseTo(2.8);
});
