import * as THREE from 'three';
import { cutMesh, type CutFile } from '../../core/cuts';
import { packed } from '../../core/paths';
import { gunzip } from '../../core/tile';

/** The openings for roads in the drawn landmark models, from public/world/cuts.json.gz. Its walls and ceilings are of stone. */
let file: Promise<CutFile['cuts']> | null = null;
const cuts = () => file ??= (async () => { const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './', r = await fetch(`${base}world/${packed('cuts.json.gz')}`); if (!r.ok) throw new Error(`cuts.json.gz ${r.status}`); return (JSON.parse(new TextDecoder().decode(await gunzip(await r.arrayBuffer()))) as CutFile).cuts; })().catch(e => { console.warn('[cuts]', e); file = null; return {} as CutFile['cuts']; });
const STONE = [.42, .38, .32], PANELS = 12;

export async function openRoads(id: string, geos: THREE.BufferGeometry[]): Promise<THREE.BufferGeometry[]> {
  const own = (await cuts())[id]; if (!own) return geos;
  return geos.map(g => open(g, own));
}
function open(g: THREE.BufferGeometry, { s, q }: CutFile['cuts'][string]): THREE.BufferGeometry {
  const names = ['position', ...Object.keys(g.attributes).filter(n => n !== 'position')], A = names.map(n => g.attributes[n]), pos = A[0], n = pos.count, idx = g.index ? g.index.array : Uint32Array.from({ length: n }, (_, i) => i);
  const at = (i: number, k: number) => pos.getComponent(i, k), get = (i: number) => { const v: number[] = []; for (const a of A) for (let k = 0; k < a.itemSize; k++) v.push(a.getComponent(i, k)); return v; };
  const r = cutMesh(idx, get, at, n, s), index = r ? r.index : Array.from(idx as ArrayLike<number>), more = r ? r.more : [];
  // Walls and ceilings: each polygon gets the attributes of a plain stone panel.
  const like = get(0), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (const c of q) {
    const p = Array.from({ length: c.length / 3 }, (_, i) => new THREE.Vector3().fromArray(c, i * 3)), nor = e1.subVectors(p[1], p[0]).cross(e2.subVectors(p[p.length - 1], p[0])).normalize().clone(), flat = Math.abs(nor.y) > .7, first = n + more.length;
    p.forEach(v => { const out: number[] = []; let o = 0; names.forEach((name, j) => { const m = A[j].itemSize; if (name === 'position') out.push(v.x, v.y, v.z); else if (name === 'normal') out.push(nor.x, nor.y, nor.z); else if (name === 'color') out.push(...STONE, 1); else if (name === 'aKind') out.push(flat ? 0 : PANELS); else if (name === 'aORM') out.push(flat ? .55 : .8, .8, 0); else if (name === 'aWall') out.push(v.x + v.z, v.y); else out.push(...like.slice(o, o + m)); o += m; if (name === 'color') out.length = o; }); more.push(out); });
    for (let i = 2; i < p.length; i++) index.push(first, first + i - 1, first + i);
  }
  const out = new THREE.BufferGeometry(), total = n + more.length; out.userData = g.userData; let o = 0;
  names.forEach((name, j) => { const a = A[j], m = a.itemSize, Type = a.array.constructor as new (l: number) => THREE.TypedArray, t = new THREE.BufferAttribute(new Type(total * m), m, a.normalized);
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) t.setComponent(i, k, a.getComponent(i, k));
    more.forEach((v, i) => { for (let k = 0; k < m; k++) t.setComponent(n + i, k, v[o + k]); }); o += m; out.setAttribute(name, t); });
  out.setIndex(index); return out; /* the uncut model stays: other rows may share it */
}
