import { existsSync, readFileSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, test } from 'vitest';
import type { RoadGraph } from '../src/core/graph';
import type { Lang } from '../src/game/api';
import { outings } from '../src/game/life';
import { newProfile } from '../src/game/save';
import { OP, OUTING_BEATS, OUTING_MISSIONS, OUTING_WORDS } from '../src/game/story/outings';
import { SCRIPT } from '../src/game/story/script';
import { STORY_WORDS } from '../src/game/story/missions';
import type { Beat, Line, Text } from '../src/game/story/types';
import ar from '../src/ui/lang/content/ar';
import hi from '../src/ui/lang/content/hi';
import { CLIP_NAMES, readClips } from '../src/render/outings/clips';
import { DUNES, Field, FLATS, Way } from '../src/render/outings/dunes';
import { GAIT, legAt, sinkAt, loop, loopLen, onLoop, type Joints } from '../src/render/outings/camel';
import { beat, COLS, flashes, lum, panel, ROWS } from '../src/render/outings/lights';
import { course, DHOW, TERRACES } from '../src/render/outings/terrace';
import { loadGraph, loadWorld, square } from './util';

const langs: Lang[] = ['en', 'ar', 'hi'], IDS = ['club', 'safari', 'dhow', 'skydeck', 'beachclub'] as const, L = IDS.flatMap(id => OUTING_BEATS[id] ?? []);
const said = (b: Beat): Line[] => b.t === 'task' ? b.steps.flatMap(s => [s.say, s.after]).filter((l): l is Line => !!l) : 'lines' in b ? b.lines ?? [] : [];
const texts = (b: Beat): [string, Text][] => [[`${b.id} title`, b.title], [`${b.id} goal`, b.goal], ...(b.t === 'card' ? [[`${b.id} text`, b.text]] : []) as [string, Text][], ...(b.t === 'drive' && b.retry ? [[`${b.id} retry`, b.retry]] : []) as [string, Text][], ...(b.t === 'task' ? b.steps.map(s => [`${b.id} ${s.id}`, s.text]) : []) as [string, Text][], ...said(b).map((l, i) => [`${b.id} line ${i}`, l.text] as [string, Text])];
const every = L.flatMap(texts), words = OUTING_MISSIONS.flatMap(m => [m.title, m.brief, ...m.objectives, ...m.hazards, m.to.name]);
const BANNED = /\b(can|may|just|that|very|really|actually|certainly|probably|basically|could|maybe|imagine|unlock|discover|embark)\b/i;

describe('texts of the evenings', () => {
  test('all five evenings have beats, ids are new and unique', () => { for (const id of IDS) expect(OUTING_BEATS[id]?.length, id).toBeGreaterThanOrEqual(3); expect(new Set(L.map(b => b.id)).size).toBe(L.length); const story = new Set(SCRIPT.beats.map(b => b.id)); for (const b of L) { expect(b.id).toMatch(/^o-/); expect(story.has(b.id)).toBe(false); expect(b.money, b.id).toBeUndefined(); } });
  test('three languages, each in its own script, short and without long dashes', () => {
    for (const [n, t] of every) for (const l of langs) { const s = t[l]; expect(s?.trim(), `${n} ${l}`).toBeTruthy(); expect(s, n).not.toMatch(/[\u2013\u2014]/); expect(s.length, `${n} ${l}: ${s}`).toBeLessThan(140); if (l === 'ar') expect(s, n).toMatch(/[\u0600-\u06ff]/); if (l === 'hi') expect(s, n).toMatch(/[\u0900-\u097f]/); }
    for (const [n, t] of every) expect(t.en.match(BANNED)?.[0], `${n}: ${t.en}`).toBeUndefined(); for (const s of words) expect(s.match(BANNED)?.[0], s).toBeUndefined();
  });
  test('Hindi lines of the player hold no gender', () => { for (const b of L) for (const l of said(b)) if (l.who === 'hero') expect(l.text.hi, b.id).not.toMatch(/(गया|गयी|गई|रहा|रही) (हूँ|था|थी)|(ता|ती) (हूँ|था|थी)(?=[ ।,]|$)|पाऊँग[ाी]/); });
  test('Arabic and Hindi for every text of a drive', () => { for (const s of words) for (const [l, main] of [['ar', ar], ['hi', hi]] as const) expect(OUTING_WORDS[l][s] ?? STORY_WORDS[l][s] ?? (main as Record<string, string>)[s], `${l}: ${s}`).toBeTruthy(); });
  test('who speaks in a scene stands in it, talks have a fair length', () => { for (const b of L) if (b.t === 'scene' || b.t === 'task') { expect(b.live ?? b.room, b.id).toBeTruthy(); for (const l of said(b)) expect(b.cast.some(c => c.who === l.who), `${b.id} ${l.who}`).toBe(true); if (b.t === 'scene') { expect(b.lines.length, b.id).toBeGreaterThanOrEqual(3); expect(b.lines.length, b.id).toBeLessThanOrEqual(12); } } else if (b.t === 'drive') { expect(b.retry, b.id).toBeTruthy(); expect(OUTING_MISSIONS.some(m => m.id === b.mission), b.id).toBe(true); } });
});

describe('rules of the evenings', () => {
  const en = (id: (typeof IDS)[number]) => (OUTING_BEATS[id] ?? []).flatMap(texts).map(t => t[1].en).join(' ');
  test('the club: juice at the wheel, taxi both ways, the fine is named, nothing sells alcohol', () => {
    expect(en('club')).toMatch(/limit at the wheel is zero/); expect(en('club')).toMatch(/20,000 to 100,000, prison, or both/); expect(en('club')).toMatch(/booked for the way back/); expect(en('club')).toMatch(/car stays shut until noon/);
    for (const [n, t] of every) expect(t.en, n).not.toMatch(/\b(beer|wine|vodka|whisky|cocktail|champagne|drunk)\b/i);
  });
  test('each way of going has its own beats, and one of them always plays', () => { for (const id of IDS) { const B = OUTING_BEATS[id]!; if (id === 'safari') { expect(B.every(b => !b.when)).toBe(true); continue; } for (const b of B) if (b.when) expect(b.when.choice, b.id).toBe('way'); for (const way of ['drive', 'taxi']) { const p = B.filter(b => !b.when || b.when.is.includes(way)); expect(p.some(b => b.t === 'drive'), `${id} ${way}`).toBe(way === 'drive'); expect(p.at(-1)!.t).toBe('card'); expect(p.some(b => b.t === 'scene' || b.t === 'task')).toBe(true); } } });
  test('the desert guide names the rules of the sand', () => { const s = en('safari'); for (const r of [/never go in alone/, /Two more cars/, /No belt, no dune/, /rubbish bag/, /Camels eat plastic/, /leave its home alone/, /air out/]) expect(s, String(r)).toMatch(r); });
});

describe('places', () => {
  let g: RoadGraph; beforeAll(async () => { g = await loadGraph(); });
  test('every place lies near a public road, every drive has a fair length', () => {
    for (const p of [OP.dhow, OP.deck, OP.beach, ...OUTING_MISSIONS.map(m => m.to)]) expect(g.snap(p.x, p.y)?.d ?? 999, p.name).toBeLessThan(120);
    for (const m of OUTING_MISSIONS) { const a = g.snap(m.from.x, m.from.y)!, b = g.snap(m.to.x, m.to.y)!, r = g.route(g.leaving(a, b), b); expect(r, m.id).toBeTruthy(); expect(r!.length, m.id).toBeGreaterThan(1500); expect(r!.length, m.id).toBeLessThan(15000); expect(m.reward).toBe(0); }
  });
  test('the card and the evening name the same place', () => { for (const [id, p] of [['dhow', OP.dhow], ['skydeck', OP.deck], ['beachclub', OP.beach]] as const) { const q = outings(newProfile('A')).find(q => q.id === id)!.at; expect(Math.hypot(q.x - p.x, q.y - p.y), id).toBeLessThan(150); } });
});

const TILES = new URL('../public/world/t/', import.meta.url);
interface Raw { w: [number, ...number[][]][]; b: unknown[][]; e: unknown[][] }
const raw = (i: number, j: number): Raw | null => { const f = new URL(`${i}_${j}.json.gz`, TILES); return existsSync(f) ? JSON.parse(gunzipSync(readFileSync(f)).toString()) as Raw : null; };
/** Rings of the tiles hold steps of 10 cm. */
const ring = (r: number[], ox: number, oy: number) => { const q: [number, number][] = []; let x = 0, y = 0; for (let k = 0; k < r.length; k += 2) { x += r[k]; y += r[k + 1]; q.push([ox + x / 10, oy + y / 10]); } return q; };
const within = (q: [number, number][], x: number, y: number) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > y) !== (q[j][1] > y) && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; };
const near = (q: [number, number][], x: number, y: number) => { let m = 1e9; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t)); } return m; };

describe('the desert', () => {
  let F: Field; const way = new Way(), T: { x: number; y: number }[] = Array.from({ length: way.n }, (_, i) => way.at(i)).map(p => ({ x: DUNES.x + p.x, y: DUNES.y + p.y }));
  beforeAll(async () => { const w = await loadWorld(square(28, -28, 29, -26)); F = new Field((x, y) => w.terrain(x, y), 1); });
  test('the ride stays in the open desert, far from roads and buildings', async () => {
    const g = await loadGraph(); for (let i = 0; i < T.length; i += 20) expect(g.snap(T[i].x, T[i].y)?.d ?? 9999, `metre ${i}`).toBeGreaterThan(500);
    const w = await loadWorld(square(28, -28, 29, -26)); for (const t of w.tiles.values()) for (const b of t.buildings) { const x = t.ox + b.rings[0][0], y = t.oy + b.rings[0][1]; for (let i = 0; i < T.length; i += 20) expect(Math.hypot(x - T[i].x, y - T[i].y)).toBeGreaterThan(300); }
  });
  test('the new dunes join the real ground without a step', () => { const n = F.n - 1; let worst = 0; for (let i = 0; i <= n; i += 4) for (const [a, b] of [[i, 0], [i, n], [0, i], [n, i]]) { const x = a - DUNES.half, y = b - DUNES.half; worst = Math.max(worst, Math.abs(F.at(x, y) - F.at(x * .985, y * .985))); } expect(worst).toBeLessThan(2.5); });
  test('the way is long enough and never steeper than a slip face', () => { expect(way.len).toBeGreaterThan(900); for (let i = 3; i < way.n - 3; i++) { const p = way.at(i), a = way.at(i - 1.5), b = way.at(i + 1.5); expect(Math.abs(F.at(b.x, b.y) - F.at(a.x, a.y)) / 3, `metre ${i}`).toBeLessThan(.69); expect(Math.abs(p.k)).toBeLessThan(.2); } });
  test('the camels find a soft round away from cars and camp', () => {
    const p = way.at(way.stop), L = loop(F, FLATS.crest, [p, FLATS.camp]), n = loopLen(L); let steep = 0; expect(n).toBeGreaterThan(150); for (let s = 0; s < n; s += 1) { const a = onLoop(L, s), b = onLoop(L, s + 1); steep = Math.max(steep, Math.abs(F.at(b.x, b.y) - F.at(a.x, a.y))); expect(Math.hypot(a.x - p.x, a.y - p.y)).toBeGreaterThan(8); } expect(steep).toBeLessThan(.36);
  });
  test('the feet of a camel do not slide, and its legs move without a jump', () => {
    const J: Joints[] = [{ a: [.5, 1.5], b: [.5, .62], c: [.47, .17] }, { a: [-.56, 1.5], b: [-.66, .69], c: [-.60, .17] }], turn = (p: number[], o: number[], a: number) => [o[0] + Math.cos(a) * (p[0] - o[0]) - Math.sin(a) * (p[1] - o[1]), o[1] + Math.sin(a) * (p[0] - o[0]) + Math.cos(a) * (p[1] - o[1])];
    for (const j of J) { let last: number[] | null = null; for (let u = 0; u <= 1.0001; u += .01) { const a = [...legAt(j, u)], foot = turn(turn(j.c, j.b, a[1]), j.a, a[0]), v = u % 1; if (last) for (let k = 0; k < 3; k++) expect(Math.abs(a[k] - last[k]), `u ${u} joint ${k}`).toBeLessThan(.2); last = a; if (v < GAIT.duty) { expect(Math.abs(foot[0] - (j.c[0] + GAIT.v * GAIT.T * (GAIT.duty / 2 - v))), `u ${u}`).toBeLessThan(.09); expect(Math.abs(foot[1] - j.c[1] - sinkAt(v))).toBeLessThan(.06); } } }
  });
});

describe('the other places', () => {
  test('the boat turns on open water, seven metres from every bank', () => {
    const wet: [number, number][][] = [], dry: [number, number][][] = []; for (let i = -18; i <= -16; i++) for (let j = -20; j <= -18; j++) for (const w of raw(i, j)?.w ?? []) { const [, ...r] = w; r.forEach((q, k) => { const p = ring(q as number[], i * 1000, j * 1000); if (p.length > 2) (k ? dry : wet).push(p); }); }
    expect(wet.length).toBeGreaterThan(0); for (let t = 0; t < 360; t += 4) { const c = course(t), inn = wet.filter(q => within(q, c.x, c.y)); expect(inn.length, `second ${t}: ${c.x.toFixed(0)}, ${c.y.toFixed(0)}`).toBeGreaterThan(0); for (const q of dry) { expect(within(q, c.x, c.y)).toBe(false); expect(near(q, c.x, c.y)).toBeGreaterThan(7); } for (const a of [0, 1.6, 3.1, 4.7]) { const x = c.x + Math.cos(a) * 14, y = c.y + Math.sin(a) * 14; expect(wet.some(q => within(q, x, y)), `bank at second ${t}`).toBe(true); } }
    expect(Math.hypot(course(1).x - course(0).x, course(1).y - course(0).y)).toBeLessThan(DHOW.speed * 1.5); expect(TERRACES.dhow.x).toBe(DHOW.x);
  });
  test('every motion of the outings is in the file, for both bodies', () => { const b = readFileSync(new URL('../public/assets/models/outings_clips.bin', import.meta.url)), c = readClips(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); for (const k of ['a', 'b'] as const) for (const n of CLIP_NAMES) expect(c[k].has(n), `${n} ${k}`).toBe(true); expect(CLIP_NAMES.filter(n => n.startsWith('dance')).length).toBeGreaterThanOrEqual(3); });
  test('the light of the club never flashes', () => { for (const calm of [false, true]) { expect(flashes(Array.from({ length: 4 }, (_, i) => i % 2), 4)).toBeGreaterThan(1); const floor = flashOf(calm); expect(floor, `calm ${calm}`).toBeLessThan(calm ? 1 : 3); } expect(beat.calm).toBe(false); });
});
describe('size of the places', () => {
  /** Files one place loads on a tier: its model, its light map, and the pictures its materials name in the model. */
  const load = (id: string, side: number) => {
    const A = 'public/assets/', b = readFileSync(`${A}models/room_${id}.glb`), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as { nodes: { name?: string; extras?: { side?: number; light?: string[] } }[]; materials: { extras?: { set?: string; pic?: string; max?: number } }[] }, m = j.nodes.find(n => n.name === 'mark')!.extras!, out = new Set([`${A}models/room_${id}.glb`, `${A}models/outings_clips.bin`, `${A}rooms/${Math.min(side, m.side ?? 4096)}/${id}_${m.light![0]}.webp`]);
    for (const { extras: e } of j.materials) { if (e?.set) for (const k of ['albedo', 'nra']) out.add(`${A}rooms/${Math.min(side, e.max ?? 4096)}/${e.set}_${k}.ktx2`); if (e?.pic) out.add(`${A}rooms/${Math.min(side, e.max ?? 2048)}/${e.pic}.webp`); } return [...out];
  };
  test.each(['club', 'camp', 'dhow', 'skydeck', 'beachclub'])('%s stays under 12 MB on high and 3 MB on low, and every file is there', id => { for (const [side, max] of [[4096, 12], [1024, 3]]) { const f = load(id, side); for (const q of f) expect(existsSync(q), q).toBe(true); expect(f.reduce((n, q) => n + statSync(q).size, 0) / 1048576, `${id} at ${side}`).toBeLessThan(max); } });
  test('the camel and the motions are small', () => { expect((statSync('public/assets/models/outing_camel.glb').size + statSync('public/assets/models/outings_clips.bin').size) / 1048576).toBeLessThan(1); });
});
/** Worst number of flashes in one second, over the whole floor and on each panel, in the first two minutes. */
function flashOf(calm: boolean) { const R = 60, S = 120 * R, all = new Float64Array(S); let worst = 0; for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) { const v = Array.from({ length: S }, (_, k) => lum(panel(i, j, k / R, calm))); v.forEach((x, k) => all[k] += x / (COLS * ROWS)); if ((i + j) % 5 === 0) worst = Math.max(worst, flashes(v, R)); } return Math.max(worst, flashes([...all], R)); }
