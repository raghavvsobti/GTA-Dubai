/** Capers: every script is played on the real map from its first word to its last. */
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { RoadGraph } from '../src/core/graph';
import { CAKE } from '../src/game/capers/cake';
import { CAMP, FALCON, FLIGHT } from '../src/game/capers/falcon';
import { free, out } from '../src/game/capers/lot';
import { CALLER, CAPERS } from '../src/game/capers/list';
import { Tower, Trail } from '../src/game/capers/parts';
import { best, hasBonus, paidFor, worth } from '../src/game/capers/pay';
import { SET_AT, VALET_AT } from '../src/game/capers/sites';
import { SET, STUNT } from '../src/game/capers/stunt';
import type { Over, T3 } from '../src/game/capers/types';
import { VALET } from '../src/game/capers/valet';
import { VOICES } from '../src/game/capers/voices';
import { newProfile, readProfile } from '../src/game/save';
import { appendFileSync } from 'node:fs';
import { Bench, still, to } from './capersBench';
import { NEEDS } from '../src/render/caperNeeds';
import { Counter } from './capersDraw';
import { loadGraph, Tiles } from './util';

const log = (...a: unknown[]) => { if (process.env.CAPER_LOG) appendFileSync(process.env.CAPER_LOG, `${JSON.stringify(a)}\n`); };
let g: RoadGraph; const draws = new Counter(); beforeAll(async () => { g = await loadGraph(); Bench.eye = b => draws.see(b); });
/** Played first, counted here: the budget is 15 draw calls for the things of a caper. */
afterAll(() => { if (process.env.CAPER_LOG) appendFileSync(process.env.CAPER_LOG, JSON.stringify([...draws.most]) + '\n'); if (process.env.CAPER_LOG) appendFileSync(process.env.CAPER_LOG + '.built', JSON.stringify([...draws.built].map(([k, s]) => [k, [...s].sort()])) + '\n'); for (const [id, n] of draws.most) expect(n, id).toBeLessThanOrEqual(15); /* nothing is built during the drive: the start card has it all */ for (const [id, s] of draws.built) expect([...s].filter(k => !NEEDS[id]?.includes(k)), id).toEqual([]); });
describe('closed places', () => {
  test('no road, house or water of the map lies under them', () => { const T = new Tiles(null); for (const { lot } of [VALET_AT, SET_AT]) { const f = free(T.world([`${Math.floor(lot.x / 1000)}_${Math.floor(lot.y / 1000)}`]), lot); expect(f).not.toBeNull(); expect(f!.hi - f!.lo).toBeLessThan(1); } });
});
describe('the cake', () => {
  test('a calm car keeps it, a wild one does not', () => {
    const calm = new Tower(5), wild = new Tower(5); for (let i = 0; i < 3600; i++) { const t = i / 60; calm.step(1 / 60, { vx: 10 + 2 * Math.sin(t), yaw: .12 * Math.sin(t / 2) } as never); wild.step(1 / 60, { vx: 14 + 6 * Math.sin(t * 1.4), yaw: .55 * Math.sin(t * 1.1) } as never); }
    expect(calm.whole).toBeGreaterThan(.95); expect(wild.whole).toBeLessThan(.4); expect(wild.top).toBeLessThanOrEqual(1);
  });
  test('two hotels, one aunt: the autopilot brings it to the right wedding', () => {
    const b = new Bench(g, CAKE); let asked = 0; const r = b.play({ each: r => { if (r.choice && r.choice.left < 10) { asked++; r.answer(1); } } });
    expect(asked).toBe(1); expect(r.over?.won, JSON.stringify([r.t, r.meter?.v, r.goal, r.car.x, r.car.y, b.d.car.damage])).toBe(true); log('cake', Math.round(r.t), r.over, r.meter!.v.toFixed(2), b.heard.length); expect(r.t).toBeLessThan(600);
  }, 300000);
});
describe('the stunt', () => {
  test('a take can be done, and the melons can be hurt', () => {
    const b = new Bench(g, STUNT); let hurt = 0; const S = SET, L = SET_AT.lot; const P = (x: number, y: number) => out(L, x, y); let phase = '', px = 0;
    const r = b.play({ max: 400, each: r => { b.toot = r.car.airborne; hurt = Math.max(hurt, r.props.filter(p => p.kind === 'melon' && p.fell !== undefined).length); }, hands: r => {
      const n = r.goal?.name[0] ?? '', c = r.car; if (n !== phase) { phase = n; px = r.t; } const [ax] = [((c.x - L.x) * Math.cos(L.h) + (c.y - L.y) * Math.sin(L.h))];
      if (n.startsWith('Jump')) return to(r, ...P(ax + 14, 0), 18); if (n.startsWith('Slide')) { if (ax < S.smoke.x - 22) return to(r, ...P(ax + 14, 0), 15); const t = r.t - px; return { steer: 1, throttle: .7, brake: 0, handbrake: Math.floor(t * 2) % 2 === 0 }; }
      if (n.startsWith('Stop')) { const d = r.far(r.goal!); if (d < 1.6) return still; const a = r.side(r.goal!); if (Math.abs(a) > 1.2 && d < 16) return { steer: a > 0 ? 1 : -1, throttle: 0, brake: c.vx > -3 ? 1 : 0, handbrake: false }; return to(r, r.goal!.x, r.goal!.y, Math.min(8, .6 + d * .4)); } return still;
    } });
    log('stunt', Math.round(r.t), r.over, r.meter?.v, phase, b.heard.slice(-3), hurt); expect(r.over?.won).toBe(true); expect(hurt).toBe(0);
  }, 120000);
});
describe('the falcon', () => {
  test('her way lies in the dunes, and a driver who follows keeps her in sight', () => {
    const b = new Bench(g, FALCON), T = new Trail(FLIGHT, 2, 3); let s = 0; const r = b.play({ max: 700, hands: r => { const c = r.car; if (r.task?.[0].startsWith('It sits')) { const d = r.far({ x: CAMP.x - 14, y: CAMP.y + 6 }); return d < 8 ? still : to(r, CAMP.x - 14, CAMP.y + 6, Math.min(9, 1 + d * .3)); } s = Math.max(s, T.near(c, s)); const q = T.at(s + 12); return to(r, q.x, q.y, 12); } });
    log('falcon', Math.round(r.t), r.over, b.low, b.heard); expect(r.over?.won).toBe(true);
  }, 120000);
});

describe('the valet', () => {
  /** Drives along the row and turns into the bay, nose first or tail first, and lets the car that rolls go by. In metres of the ground. */
  const park = (wild = 0, back = true) => { let key = '', pts: [number, number][] = [], m = 0, last = 0, rear = false, cut = 0; return (r: import('../src/game/capers/run').Run) => {
    const c = r.car, L = VALET_AT.lot, g = r.goal; if (!g) return still; const k = `${g.x},${g.y}`, X = g.x - L.x, up = g.y > L.y ? 1 : -1, y0 = 1.8 * up, R = 7;
    if (k !== key) { key = k; m = 0; pts = []; rear = false; const tail = back && r.task![0].startsWith('Reverse'), end = tail ? X + R : X - R; for (let x = -20; x < end; x += .25) pts.push([x, x < -12 ? -5 + (y0 + 5) * (x + 20) / 8 : y0]); cut = tail ? pts.length : 1e9; for (let a = 0; a < Math.PI / 2; a += .03) pts.push([tail ? X + R - Math.sin(a) * R : X - R + Math.sin(a) * R, y0 + (R - Math.cos(a) * R) * up]); for (let y = y0 + R * up; Math.abs(y) < 24; y += .25 * up) pts.push([X, y]); }
    const x = c.x - L.x, y = c.y - L.y, end = rear ? pts.length : Math.min(pts.length, cut); let bd = 1e9; for (let i = m; i < Math.min(end, m + 40); i++) { const d = Math.hypot(pts[i][0] - x, pts[i][1] - y); if (d < bd) { bd = d; m = i; } }
    if (!rear && m >= cut - 3) { if (c.speed > .01) return still; rear = true; m = cut; c.select(-1); /* the lever */ }
    const roll = r.props.find(p => p.kind === 'car' && p.v !== undefined), w = roll ? roll.x - L.x : 0, away = w < last; last = w; if (roll && r.task![0].startsWith('One') && Math.abs(y) < 4 && x > X - R - 1.5 && !(away && w < X - 7 || w < X - 14)) return still;
    const q = pts[Math.min(end - 1, m + (rear ? 10 : 16))], left = Math.abs(g.y - L.y) - Math.abs(y); if (Math.abs(x - X) < 1.5 && left < .15 + wild) return still; const u = to(r, L.x + q[0], L.y + q[1], rear ? Math.min(2, .4 + left * .4) : Math.min(4.2, .5 + (cut < 1e9 ? (cut - m) * .12 : left * .45)) + wild, rear); return { ...u, steer: Math.max(-1, Math.min(1, u.steer * 1.5)) };
  }; };
  test('four guests, four bays, and the horn finds the last car', () => {
    const b = new Bench(g, VALET), drive = park(); let t = 0, honks = 0, found = false;
    const r = b.play({ max: 480, hands: r => { if (r.task?.[0] && !r.task[0].startsWith('Press')) return drive(r); t++; b.toot = t % 240 < 20; if (b.toot && t % 240 === 1) honks++; const L = VALET_AT.lot, c = r.car, his = r.props.find(p => p.kind === 'car' && p.blink); if (his && b.heard.at(-1)!.includes('That one')) found ||= r.far(his) < 9; return found ? still : to(r, c.x + 8, L.y + 6, 3); } });
    log('valet', Math.round(r.t), r.over, r.meter?.v, b.heard.slice(-4), honks); expect(r.over?.won, JSON.stringify([r.t, r.count, r.goal, r.car.x - VALET_AT.lot.x, r.car.y - VALET_AT.lot.y])).toBe(true); expect(honks).toBeGreaterThan(1); expect(b.heard.join()).toContain('out of gear'); expect(r.t).toBeLessThan(480);
  }, 120000);
  test('who only stands around loses the mood, and nothing else', () => { const b = new Bench(g, VALET), r = b.play({ max: 200, hands: () => still }); expect(r.over?.won).toBe(false); expect(r.t).toBeGreaterThan(60); }, 60000);
});
describe('all capers', () => {
  const texts = (v: unknown, at: string, into: [string, T3][]) => { if (Array.isArray(v) && v.length === 3 && v.every(x => typeof x === 'string')) into.push([at, v as unknown as T3]); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) texts(x, `${at}.${k}`, into); return into; };
  test('every text has three languages, fits, and never says he or she of the player', async () => {
    const { readFileSync, readdirSync } = await import('node:fs'); let n = 0;
    for (const f of readdirSync('src/game/capers')) { const src = readFileSync(`src/game/capers/${f}`, 'utf8'); for (const m of src.matchAll(/\['((?:[^'\\]|\\.)*)', '((?:[^'\\]|\\.)*)', '((?:[^'\\]|\\.)*)'\]/g)) { const [, en, ar, hi] = m; if (!/[a-zA-Z]/.test(en) || !/[\u0600-\u06ff]/.test(ar) && !/[\u0900-\u097f]/.test(hi)) continue; n++; expect(en.replace(/\\/g, '').length, `${f}: ${en}`).toBeLessThanOrEqual(90); expect(ar, `${f}: ${en}`).toMatch(/[\u0600-\u06ff]/); expect(hi, `${f}: ${en}`).toMatch(/[\u0900-\u097f]/); } }
    expect(n).toBeGreaterThan(100);
  });
  test('each one can be told, found and owned', () => {
    expect(new Set(CAPERS.map(d => d.id)).size).toBe(CAPERS.length); expect(new Set(CAPERS.map(d => d.item.id)).size).toBe(CAPERS.length);
    for (const d of CAPERS) { expect(texts(d, d.id, []).length).toBeGreaterThanOrEqual(6); expect(VOICES[CALLER[d.id] as keyof typeof VOICES], d.id).toBeTruthy(); expect(d.mins).toBeGreaterThanOrEqual(1); expect(d.mins).toBeLessThanOrEqual(8); const q = d.sign ?? d.at, s = g.snap(q.x, q.y); expect(s && s.d, d.id).toBeLessThan(260); }
  });
  test('a medal is paid once, a better one pays the difference, and losing costs nothing', () => {
    const o = (stars: 0 | 1 | 2 | 3, bonus = false): Over => ({ won: stars > 0, stars, bonus, line: ['', '', ''], who: '', title: ['', '', ''] }), d = CAKE, p0 = newProfile('Test');
    expect(paidFor(p0, d, o(0)).money).toBe(p0.money); const p1 = paidFor(p0, d, o(1)), p2 = paidFor(p1, d, o(3, true)), p3 = paidFor(p2, d, o(3, true)), all = paidFor(p0, d, o(3, true));
    expect(p2.money).toBe(all.money); expect(p3.money - p2.money).toBe(worth(p2, d, o(3, true)).pay); expect(p3.money - p2.money).toBeLessThanOrEqual(d.pay * .1 + 5); expect(best(p2.discovered, d.id)).toBe(3); expect(hasBonus(p2.discovered, d.id)).toBe(true); expect(p3.discovered.length).toBe(p2.discovered.length); expect(p2.roof).toBe(d.item.id);
    const back = readProfile(JSON.stringify(p2))!; expect(back.roof).toBe(d.item.id); expect(back.discovered).toEqual(p2.discovered); const old = readProfile(JSON.stringify(p0))!; expect(old.roof).toBeUndefined(); expect(old.money).toBe(p0.money);
  });
});
