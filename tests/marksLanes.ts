import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
// @ts-expect-error draco3d has no types
import draco3d from 'draco3d';
import { cutModel, cutPoly, PAVE, planes, type CutFile, type Seg } from '../src/core/cuts';
import { loungers } from '../src/core/loungers';
import { Marks, type MarkFile, type MarkRow } from '../src/core/marks';
import { tapers, halfAt } from '../src/core/tapers';
import { EF, type Edge } from '../src/core/types';
import type { World } from '../src/core/world';
import { SPANNED, unsupported } from './support';
import { loadGraph, Tiles } from './util';

/** The landmark models against every lane: what a car would drive through, seen or unseen. Used by tests/intact.test.ts and tools/landmarkCuts.ts. */
const root = new URL("../public/", import.meta.url);
export const file = (f: string) => { const b = readFileSync(new URL(`world/${f}`, root)); return JSON.parse((f.endsWith('gz') ? gunzipSync(b) : b).toString()); };
export type Row = MarkRow & { clear_poly?: number[][][] };
/** Islands out at sea and boats: no car comes near. */ const SEA = /^(world_|yacht)/;
let io: Promise<NodeIO> | null = null;
const reader = () => io ??= (async () => new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() }))();
const models = new Map<string, Promise<Float32Array | null>>();
const json = (f: string) => JSON.parse(readFileSync(new URL(`../src/render/models/sights/${f}.json`, import.meta.url), 'utf8'));
/** Umbrellas and loungers that the game draws on a beach beside the model. No opening is cut out of them. */ const beds = (id: string) => loungers(id === 'the_beach' ? json('jbr_seats') : json('coast')[id]?.seats ?? []);
/** Triangles of the near model: x forward, y up, z right. */
export function triangles(model: string): Promise<Float32Array | null> {
  let p = models.get(model); if (!p) models.set(model, p = (async () => {
    let doc; try { doc = await (await reader()).read(new URL(`assets/models/landmarks_${model}.glb`, root).pathname); } catch { return null; }
    const node = doc.getRoot().listNodes().find(n => n.getName() === 'near')!, M = node.getWorldMatrix(), out: number[] = [];
    for (const q of node.getMesh()!.listPrimitives()) { const a = q.getAttribute('POSITION')!, I = q.getIndices(), n = I ? I.getCount() : a.getCount(), v = [0, 0, 0]; for (let i = 0; i < n; i++) { a.getElement(I ? I.getScalar(i) : i, v); for (let k = 0; k < 3; k++) out.push(M[k] * v[0] + M[4 + k] * v[1] + M[8 + k] * v[2] + M[12 + k]); } }
    return Float32Array.from(out);
  })()); return p;
}
/** A grid over the triangles of a model, to look up those near a piece of road. */
export function grid(t: Float32Array) {
  const C = 6, m = new Map<number, number[]>(), key = (i: number, j: number) => i * 4096 + j;
  for (let q = 0; q < t.length; q += 9) for (let i = Math.floor(Math.min(t[q], t[q + 3], t[q + 6]) / C); i <= Math.floor(Math.max(t[q], t[q + 3], t[q + 6]) / C); i++) for (let j = Math.floor(Math.min(t[q + 2], t[q + 5], t[q + 8]) / C); j <= Math.floor(Math.max(t[q + 2], t[q + 5], t[q + 8]) / C); j++) (m.get(key(i, j)) ?? m.set(key(i, j), []).get(key(i, j))!).push(q);
  return { near: (x0: number, z0: number, x1: number, z1: number) => { const s = new Set<number>(); for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) for (const q of m.get(key(i, j)) ?? []) s.add(q); return s; } };
}
/** Is something of the model drawn within `tol` metres of this place in plan, between the two heights? */
function drawnNear(t: Float32Array, g: ReturnType<typeof grid>, x: number, z: number, lo: number, hi: number, tol: number): boolean {
  for (const q of g.near(x - tol, z - tol, x + tol, z + tol)) {
    if (Math.max(t[q + 1], t[q + 4], t[q + 7]) < lo || Math.min(t[q + 1], t[q + 4], t[q + 7]) > hi) continue;
    let left = 0, right = 0;
    for (let i = 0; i < 3; i++) { const ax = t[q + i * 3], az = t[q + i * 3 + 2], dx = t[q + (i + 1) % 3 * 3] - ax, dz = t[q + (i + 1) % 3 * 3 + 2] - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - ax - dx * u, z - az - dz * u) <= tol) return true; const side = dx * (z - az) - dz * (x - ax); if (side > 1e-9) left++; else if (side < -1e-9) right++; }
    if (left === 3 || right === 3) return true;
  }
  return false;
}
/** The outline closes gaps that a car of 1.4 m does not fit through, so its middle there is up to 0.7 m from what is drawn. */ const NEAR = .75;
/** Is a part of the model inside this opening? */
export function reaches(t: Float32Array, g: ReturnType<typeof grid>, s: Seg, e = .6, lip = PAVE): boolean {
  const P = planes(s, e, lip), r = s[6] + .6;
  for (const q of g.near(Math.min(s[0], s[3]) - r, Math.min(s[1], s[4]) - r, Math.max(s[0], s[3]) + r, Math.max(s[1], s[4]) + r)) { const p = [0, 3, 6].map(o => [t[q + o], t[q + o + 1], t[q + o + 2]]), c = cutPoly(p, P); if (c && area(p) - c.reduce((a, l) => a + area(l), 0) > .02) return true; }
  return false;
}
const area = (p: number[][]) => { let x = 0, y = 0, z = 0; for (let i = 2; i < p.length; i++) { const a = p[i - 1].map((v, k) => v - p[0][k]), b = p[i].map((v, k) => v - p[0][k]); x += a[1] * b[2] - a[2] * b[1]; y += a[2] * b[0] - a[0] * b[2]; z += a[0] * b[1] - a[1] * b[0]; } return Math.hypot(x, y, z) / 2; };

export interface Placed { row: Row; w: World; g0: number; edges: Edge[]; /** map to model */ to(x: number, y: number): [number, number]; back(u: number, v: number): [number, number] }
/** Every landmark with its ground and the roads near it. */
export async function* placed(only?: string[]): AsyncGenerator<Placed & { tris: Float32Array }> {
  const rows = (file('landmarks.json').landmarks as Row[]).filter(r => !SEA.test(r.id) && (!only || only.includes(r.id))), tiles = new Tiles(tapers(await loadGraph()));
  for (const row of rows.sort((a, b) => a.x - b.x || a.y - b.y)) {
    const tris = await triangles(row.model ?? row.id); if (!tris?.length) continue;
    const a = row.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), back = (u: number, v: number): [number, number] => [row.x + u * c + v * s, row.y + u * s - v * c], to = (x: number, y: number): [number, number] => [(x - row.x) * c + (y - row.y) * s, (x - row.x) * s - (y - row.y) * c];
    let R = 0; for (let i = 0; i < tris.length; i += 3) R = Math.max(R, Math.hypot(tris[i], tris[i + 2])); R += 20;
    const keys: string[] = []; for (let i = Math.floor((row.x - R) / 1000); i <= Math.floor((row.x + R) / 1000); i++) for (let j = Math.floor((row.y - R) / 1000); j <= Math.floor((row.y + R) / 1000); j++) if (tiles.have.has(`${i}_${j}`)) keys.push(`${i}_${j}`); if (!keys.length) continue;
    const w = tiles.world(keys), seen = new Set<number>(), edges: Edge[] = [];
    for (const t of w.tiles.values()) for (const e of t.edges) if (!seen.has(e.id) && (e.cls < 9 || e.flags & EF.RACEWAY)) { seen.add(e.id); for (let i = 0; i < e.x.length; i++) { if (i && Math.min(e.x[i], e.x[i - 1]) < row.x + R && Math.max(e.x[i], e.x[i - 1]) > row.x - R && Math.min(e.y[i], e.y[i - 1]) < row.y + R && Math.max(e.y[i], e.y[i - 1]) > row.y - R) { edges.push(e); break; } } }
    yield { row, w, g0: row.base ?? w.terrain(row.x, row.y), edges, to, back, tris };
  }
}
/** The pieces of a road in the frame of a model: every 3 m, with the width that solids.ts leaves open there. */
export function pieces(p: Placed, e: Edge, margin: number): Seg[] {
  const n = Math.max(1, Math.ceil(e.len / 3)), out: Seg[] = [], at = (k: number) => { const s = e.len * k / n, m = p.w.at(e, 1, s, 0), [u, v] = p.to(m.x, m.y); return [u, v, m.z - p.g0, Math.max(halfAt(e, s, 1), halfAt(e, s, -1)) + (margin ? margin + p.w.solids.room(e, s) : 0)]; };
  let a = at(0); for (let k = 1; k <= n; k++) { const b = at(k); out.push([a[0], a[1], a[2], b[0], b[1], b[2], Math.max(a[3], b[3]), 2.6]); a = b; } return out;
}

export interface Count { /** pieces of road that run through a model: something drawn stands in a lane */ drawn: string[]; /** pieces of road whose lane middles lie inside the outline of a model */ solid: string[]; /** walls of the outlines, from 1 m long or with no other near them, with nothing drawn where they stand: invisible walls */ bare: string[]; /** models where a part hangs that the openings took the support from */ hanging: string[] }
/** The whole map: every landmark model as the game draws it, and its outline for cars, against every lane. */
export async function landmarkLanes(cuts: CutFile = file('cuts.json.gz'), marks: MarkFile = file('marks.json.gz'), only?: string[], radians = false): Promise<Count> {
  const out: Count = { drawn: [], solid: [], bare: [], hanging: [] };
  for await (const p of placed(only)) {
    const own = cuts.cuts[p.row.id], cut = own ? cutModel(p.tris, own) : p.tris, more = beds(p.row.id), tris = more.length ? Float32Array.from([...cut, ...more]) : cut, g = grid(tris), hang = own && !SPANNED.has(p.row.id) ? unsupported(p.tris, cut).count : 0, M = new Marks([radians ? { ...p.row, rot: p.row.rot * 180 / Math.PI } : p.row], marks), rings = new Set<NonNullable<ReturnType<Marks['at']>>[number]>();
    if (hang > 0) out.hanging.push(`${p.row.id} ${hang}`);
    // Every piece of the outline, as the game reads it, has to stand where something is drawn.
    const all = new Set<NonNullable<ReturnType<Marks['at']>>[number]>(), mine = marks.models[p.row.id] ?? marks.models[p.row.model ?? p.row.id];
    for (const layer of mine ?? []) for (const q of layer) { let u = 0, v = 0; for (let i = 0; i < q.length; i += 2) { u += q[i] / 20; v += q[i + 1] / 20; const [x, y] = p.back(u, v); for (const m of M.at(x, y)) all.add(m); } }
    for (const m of all) { const lo = m.low ? .35 : 2, hi = m.b.h; const look = (x: number, y: number) => { const [u, v] = p.to(x, y); return drawnNear(tris, g, u, v, lo - .1, hi + .1, NEAR); };
      for (const r of m.b.rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const l = Math.hypot(r[i] - r[j], r[i + 1] - r[j + 1]), x = (r[i] + r[j]) / 2, y = (r[i + 1] + r[j + 1]) / 2; if (l >= 1 && !look(x, y)) out.bare.push(`${p.row.id} ${x.toFixed(0)},${y.toFixed(0)} ${l.toFixed(1)} m ${m.low ? 'low' : 'high'}`); }
      for (let k = 0; k < m.posts.length; k += 3) if (!look(m.posts[k], m.posts[k + 1])) out.bare.push(`${p.row.id} ${m.posts[k].toFixed(0)},${m.posts[k + 1].toFixed(0)} post`);
    }
    for (const e of p.edges) {
      // The lanes themselves, 5 cm in from the outer line, from the paving to the roof of a car.
      if (pieces(p, e, 0).some(s => { s[6] -= .05; s[7] = 2; return /* inside of the openings by 8 cm, so that rounding of the list does not count */ reaches(tris, g, s, .5, PAVE + .08); })) out.drawn.push(`${p.row.id} ${e.id}`);
      const lanes = e.lf + e.lb || 1; let hit = false; for (let s = .5; s < e.len && !hit; s += 1) for (let k = 0; k < lanes && !hit; k++) { const q = p.w.at(e, 1, s, (k - (lanes - 1) / 2) * e.lw); for (const m of M.at(q.x, q.y)) { if (!m.low) continue; rings.add(m); if (q.z + 2 > p.g0 + .35 && q.z + .35 < p.g0 + Math.min(2, m.b.h) && inRings(m.b.rings, q.x, q.y)) { hit = true; break; } } } if (hit) out.solid.push(`${p.row.id} ${e.id}`);
    }
  }
  return out;
}
const inRings = (rs: ArrayLike<number>[], x: number, y: number) => { let c = false; for (const r of rs) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
