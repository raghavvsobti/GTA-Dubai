import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { PLACE_AR } from '../src/core/guideNames';
import { APART, CLEAR, UNDER, branches, makeLine, panelSize, parseRef, planGuides, short, splitWay, spread, textWidth, thin, type Guide, type Names } from '../src/core/guideSigns';
import { EF, type Edge, type SignBoard } from '../src/core/types';
import { angle, type World } from '../src/core/world';
import { loadGraph, loadWorld, square } from './util';

let w: World, names: Names, all: Guide[]; const at = (g: Guide, lat: number) => ({ x: g.x + Math.sin(g.h) * lat, y: g.y - Math.cos(g.h) * lat });
// Sheikh Zayed Road from Trade Centre to exit 47, Al Karama and Downtown.
beforeAll(async () => { names = (await loadGraph()).names; w = await loadWorld(square(-6, -8, 1, 1)); all = planGuides(w, names); }, 120000);

describe('direction boards', () => {
  it('stands over most mapped signs of the big roads', () => {
    const nodes = new Set<number>(); for (const t of w.tiles.values()) for (const s of t.signs) if ((w.edges.get(s.from)?.cls ?? 9) < 2 && w.edges.has(s.to)) nodes.add(s.node); const have = new Set(all.map(g => g.node));
    expect(nodes.size).toBeGreaterThan(60); expect([...nodes].filter(n => have.has(n)).length / nodes.size).toBeGreaterThan(.85); expect(new Set(all.map(g => g.key)).size).toBe(all.length);
  });

  it('puts the panels in the order of the lanes, left to right, without overlap', () => {
    for (const g of all) if (g.kind !== 'post') {
      for (let i = 1; i < g.panels.length; i++) { const a = g.panels[i - 1], b = g.panels[i]; expect(a.turn, g.key).toBeGreaterThanOrEqual(b.turn); expect(a.lat + a.w / 2, g.key).toBeLessThanOrEqual(b.lat - b.w / 2 + .01); if (a.lanes && b.lanes) expect(a.lanes[0], g.key).toBeLessThanOrEqual(b.lanes[0]); }
      const e = w.edges.get(g.edge)!; for (const p of g.panels) { expect(Math.abs(p.lat) + p.w / 2, g.key).toBeLessThan(Math.max(...g.posts.map(q => Math.abs(q.lat)), e.hw + 12)); for (const l of p.down) expect(Math.abs(l - p.lat), g.key).toBeLessThan(p.w / 2); }
    }
  });

  it('points the arrow where the road goes', () => {
    let turns = 0; for (const g of all) {
      const through = g.panels.filter(p => p.through); expect(through.length, g.key).toBeLessThanOrEqual(1); const base = g.ahead; if (through[0]) expect(through[0].turn).toBe(base);
      for (const p of g.panels) { if (p.through) { expect(p.arrow).toBe('up'); expect(Math.abs(p.turn)).toBeLessThan(.88); continue; } turns++; if (p.arrow.includes('right')) expect(p.turn, g.key).toBeLessThanOrEqual(base); else expect(p.turn, g.key).toBeGreaterThanOrEqual(base); if (p.arrow === 'left' || p.arrow === 'right') expect(Math.abs(p.turn), g.key).toBeGreaterThan(.8); if (p.arrow === 'uturn') expect(p.turn, g.key).toBeGreaterThan(2.6); }
    } expect(turns).toBeGreaterThan(150);
  });

  it('writes only what the map says', () => {
    const labels = new Set<string>(); for (const t of w.tiles.values()) for (const s of t.signs) for (const l of s.labels) for (const q of l.split('|')) labels.add(q.trim()); const roads = new Set(names.flatMap(n => [n[0], n[1]])), refs = new Set([...names.map(n => (n[2] || '').split(';')[0].trim()), ...[...labels].map(l => splitWay(l)[0])].map(s => s.replace(/[\s-]/g, ''))), arab = new Set([...names.map(n => n[1]), ...Object.values(PLACE_AR)]), bare = (s: string) => s.replace(/ \d[\d، -]*$/, '');
    for (const g of all) for (const p of g.panels) {
      expect(p.lines.length + p.refs.length, g.key).toBeGreaterThan(0);
      for (const l of p.lines) { expect(labels.has(l.src) || roads.has(l.src), l.src).toBe(true); if (l.en) expect(l.en).toBe(short(splitWay(l.src)[0])); if (l.ar) expect(arab.has(l.ar) || arab.has(bare(l.ar)) || l.ar === splitWay(l.src)[0], l.ar).toBe(true); }
      for (const r of p.refs) expect(refs.has(r.net + r.num), r.net + r.num).toBe(true);
      if (p.exit) expect([...w.tiles.values()].some(t => t.signs.some(s => s.node === g.node && s.to === p.to && s.exit === p.exit))).toBe(true);
    }
  });

  it('keeps the columns outside every road, and the boards clear of the traffic and of bridges above', () => {
    expect(UNDER).toBeGreaterThanOrEqual(CLEAR); let n = 0;
    for (const g of all) {
      const own = w.edges.get(g.edge)!; expect(own.flags & (EF.TUNNEL | EF.COVERED), g.key).toBe(0); expect(g.kind === 'post' || g.under >= 5.5, g.key).toBe(true); expect(g.posts.length).toBe(g.kind === 'arm' ? 1 : 2);
      for (const p of g.posts) { n++; const q = at(g, p.lat); for (const e of w.edgesNear(q.x, q.y)) { const r = w.project(e, q.x, q.y); if (r.over < 1 && Math.abs(w.centreZ(e, r.i, r.t) - g.z) < 5) expect(Math.abs(r.lat), `${g.key} ${e.id}`).toBeGreaterThan(e.hw); } }
      if (g.kind !== 'post') for (const p of g.panels) { const q = at(g, p.lat); for (const e of w.edgesNear(q.x, q.y)) { const r = w.project(e, q.x, q.y), dz = w.centreZ(e, r.i, r.t) - g.z; if (Math.abs(r.lat) < e.hw && r.over < .5) expect(dz > 3.5 && dz < 15, `${g.key} under ${e.id}`).toBe(false); } }
    } expect(n).toBeGreaterThan(300);
  });

  it('announces exit 50 on Sheikh Zayed Road 1 km and 500 m ahead', () => {
    const l = all.filter(g => g.panels.some(p => p.exit === '50') && w.edges.get(g.edge)!.name >= 0 && names[w.edges.get(g.edge)!.name][0] === 'Sheikh Zayed Road (south)'); expect(l.map(g => g.dist).sort((a, b) => a - b)).toEqual([0, 500, 1000]);
    const g = l.find(q => !q.dist)!, [on, off] = g.panels; expect(g.theme).toBe('blue'); expect(on.refs[0]).toEqual({ net: 'E', num: '11', way: 'South' }); /* eight lanes, two of them to the exit: pictures 1695812073, 1487547049 */ expect(on.down.length).toBe(6); expect(off.arrow).toBe('slight_right'); expect(off.refs[0].num).toBe('71'); expect(off.lines[0]).toMatchObject({ en: 'Financial Centre St', ar: 'شارع المركز المالي' });
    for (const q of l) for (const p of q.panels) expect(p.dist).toBe(p.through ? 0 : q.dist);
    // No advance board may stand before another exit of the same road.
    for (const q of all) if (q.dist) { let e: Edge | undefined = w.edges.get(q.edge), i = 0, d = q.s - (q.dir === 1 ? e!.len : e!.len); while (e && i++ < 60) { d += e.len; const n: number = q.dir === 1 || i > 1 ? e.b : e.a; if (n === q.node) break; const o: Edge[] = (w.nodes.get(n) ?? []).filter(k => k !== e && k.a === n && k.cls < 8 && !(k.flags & (EF.PRIVATE | EF.CLOSED))); if (!(e.flags & EF.ONEWAY)) break; expect(o.length, `${q.key} at ${n}`).toBe(1); e = o[0]; } }
  });

  it('gives the same boards for the same map, and boards that do not stand in each other', () => {
    expect(JSON.stringify(planGuides(w, names))).toBe(JSON.stringify(all)); expect(thin(all.slice())).toHaveLength(all.length);
    for (const a of all) for (const b of all) if (a.key < b.key && Math.hypot(a.x - b.x, a.y - b.y) < 12 && Math.abs(a.z - b.z) < 4) expect(Math.cos(a.h - b.h), `${a.key} ${b.key}`).toBeLessThan(.8);
  });
});

it('keeps away from the toll gates', () => {
  const gates = (JSON.parse(readFileSync('public/world/manifest.json', 'utf8')).salik as { name: string; gantries: { x: number; y: number }[] }[]).flatMap(g => g.gantries).filter(q => w.tiles.has(`${Math.floor(q.x / 1000)}_${Math.floor(q.y / 1000)}`)); expect(gates.length).toBeGreaterThanOrEqual(4);
  const near = (l: Guide[]) => l.filter(g => gates.some(q => Math.hypot(q.x - g.x, q.y - g.y) < APART)), moved = planGuides(w, names, gates); expect(near(all).length).toBeGreaterThan(0); expect(near(moved)).toEqual([]); expect(APART).toBeGreaterThanOrEqual(60); for (const g of near(all)) if (!g.dist) expect(moved.some(q => q.node === g.node), g.key).toBe(true);
});

describe('parts of a board', () => {
  it('reads numbers, compass words and names', () => {
    expect(parseRef('E11 (North)')).toEqual({ net: 'E', num: '11', way: 'North' }); expect(parseRef('D 71')).toEqual({ net: 'D', num: '71', way: '' }); expect(parseRef('Deira')).toBeNull(); expect(splitWay('(East) Al Naseem Street')).toEqual(['Al Naseem Street', 'East']);
    expect(short('Sheikh Zayed Road')).toBe('Sh Zayed Rd'); expect(makeLine('Abu Dhabi', [])).toEqual({ en: 'Abu Dhabi', ar: 'أبوظبي', src: 'Abu Dhabi' }); expect(makeLine('Nowhere', []).ar).toBe(''); expect(makeLine('ديرة', [])).toEqual({ en: '', ar: 'ديرة', src: 'ديرة' });
  });
  it('sizes a panel to its text and spreads panels between the columns', () => {
    const p = (en: string) => panelSize({ lines: [{ en, ar: '', src: en }], refs: [], arrow: 'up', dist: 0, down: [] }, 1); expect(p('Al Quoz Industrial').w).toBeGreaterThan(p('Deira').w); expect(textWidth('Dubai', 2)).toBeCloseTo(textWidth('Dubai', 1) * 2);
    expect(spread([4, 4], [0, 0], -10, 10, 1)).toEqual([0, 5]); expect(spread([4, 4], [9, 9], -10, 10, 1)).toEqual([3, 8]);
  });
  it('follows the painted arrows at a fork', () => {
    // Ramp to Downtown: two lanes marked straight on for Burj Khalifa, one marked right for The Dubai Mall.
    const g = all.find(q => !q.dist && q.panels.length === 2 && q.panels.every(p => p.lines.length === 1 && /^(Burj Khalifa|The Dubai Mall)$/.test(p.lines[0].en)))!; expect(g.panels.map(p => [p.lines[0].en, p.arrow, p.lanes])).toEqual([['Burj Khalifa', 'up', [0, 1]], ['The Dubai Mall', 'slight_right', [2]]]); expect(g.theme).toBe('brown');
  });
  it('sorts the ways on from a fork', () => { const s = [...w.tiles.values()].flatMap(t => t.signs).find((q: SignBoard) => q.exit === '50')!, e = w.edges.get(s.from)!, b = branches(w, { edge: e, dir: 1 }, [s]); expect(b).toHaveLength(2); expect(b[0].through).toBe(true); expect(angle(b[0].turn - b[1].turn)).toBeGreaterThan(0); });
});
