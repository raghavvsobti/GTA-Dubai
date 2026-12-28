/**
 * The painted shell of a player's car in its real panels: bumpers, bonnet, boot, doors, wings, mirror caps. The files keep one mesh `paint` for one draw call,
 * but every panel is an island of its own in it, because real gaps lie between them. So a panel can come loose without another file, material or shader:
 *
 *   const part = takePanel(paintMesh, 'bumperRear');   // a mesh with the same material, the shell has a hole there now
 *   part.position ...                                  // it lies in the space of the shell, its middle is in part.userData.middle
 *   putBack(paintMesh);                                // all panels on again
 */
import * as THREE from 'three';

export type PanelName = 'bumperFront' | 'bumperRear' | 'bonnet' | 'boot' | 'doorFL' | 'doorFR' | 'doorRL' | 'doorRR' | 'wingRL' | 'wingRR' | 'mirrorL' | 'mirrorR';
export interface Panel { name: PanelName; index: Uint32Array; lo: THREE.Vector3; hi: THREE.Vector3 }
interface Island { n: number; lo: number[]; hi: number[]; id: number }

/** Islands of a mesh. Points within half a millimetre count as one, and triangles belong together when they share an edge: two panels that touch in a single point stay two. */
function islands(g: THREE.BufferGeometry) {
  const P = g.attributes.position, I = g.index!, N = P.count, at = new Map<string, number>(), v = new Int32Array(N), X: number[] = [];
  for (let i = 0; i < N; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = `${Math.round(x * 2000)},${Math.round(y * 2000)},${Math.round(z * 2000)}`; let j = at.get(k); if (j === undefined) { j = X.length / 3; at.set(k, j); X.push(x, y, z); } v[i] = j; }
  const T = I.count / 3, M = X.length / 3, u = Int32Array.from({ length: T }, (_, i) => i), edge = new Map<number, number>(), top = (a: number) => { while (u[a] !== a) a = u[a] = u[u[a]]; return a; };
  for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) { const a = v[I.getX(t * 3 + k)], b = v[I.getX(t * 3 + (k + 1) % 3)]; if (a === b) continue; const e = a < b ? a * M + b : b * M + a, o = edge.get(e); if (o === undefined) edge.set(e, t); else u[top(t)] = top(o); }
  const all = new Map<number, Island>(), of = new Int32Array(I.count / 3);
  for (let t = 0; t < I.count; t += 3) { const id = top(t / 3); let o = all.get(id); if (!o) all.set(id, o = { n: 0, lo: [9, 9, 9], hi: [-9, -9, -9], id }); o.n++; of[t / 3] = id; for (let k = 0; k < 3; k++) { const q = v[I.getX(t + k)] * 3; for (let c = 0; c < 3; c++) { o.lo[c] = Math.min(o.lo[c], X[q + c]); o.hi[c] = Math.max(o.hi[c], X[q + c]); } } }
  return { list: [...all.values()], of };
}

/** Names the panels by their place. length = length of the car. A panel that a car does not have, a bumper of bright metal, a boot on a pickup or rear doors on a coupe, is left out. */
export function findPanels(g: THREE.BufferGeometry, length: number): Panel[] {
  const { list, of } = islands(g), out: Panel[] = [], used = new Set<number>(), big = list.filter(o => o.n > 60), wide = big.filter(o => o.lo[2] < -.3 && o.hi[2] > .3), h = Math.max(...list.map(o => o.hi[1]));
  const give = (name: PanelName, l: (Island | undefined)[]) => { const s = new Set(l.filter(o => o && !used.has(o.id)).map(o => o!.id)); if (!s.size) return; s.forEach(i => used.add(i)); const ix: number[] = [], lo = new THREE.Vector3(9, 9, 9), hi = new THREE.Vector3(-9, -9, -9); of.forEach((id, t) => { if (s.has(id)) ix.push(g.index!.getX(t * 3), g.index!.getX(t * 3 + 1), g.index!.getX(t * 3 + 2)); }); for (const o of list) if (s.has(o.id)) { lo.min(new THREE.Vector3(...o.lo as [number, number, number])); hi.max(new THREE.Vector3(...o.hi as [number, number, number])); } out.push({ name, index: new Uint32Array(ix), lo, hi }); };
  const low = wide.filter(o => o.hi[1] < h * .55 && o.hi[2] - o.lo[2] > 1.4), front = low.filter(o => o.hi[0] > length / 2 - .16).sort((a, b) => a.hi[1] - b.hi[1])[0], rear = low.filter(o => o.lo[0] < -length / 2 + .2).sort((a, b) => a.hi[1] - b.hi[1])[0]; give('bumperFront', [front]); give('bumperRear', [rear]);
  give('bonnet', [wide.filter(o => o.lo[0] > .2 && !used.has(o.id) && o.hi[0] - o.lo[0] > .5 && o.lo[1] > h * .4).sort((a, b) => b.hi[1] - a.hi[1])[0]]);
  give('boot', big.filter(o => o.hi[0] < -length * .27 && o.lo[1] > (rear ? rear.hi[1] - (rear.hi[1] - rear.lo[1]) * .3 : h * .4) && o.lo[2] < 0 && o.hi[2] > 0 && Math.abs(o.lo[2] + o.hi[2]) < .1 && o.hi[1] < h * .85));
  for (const s of [-1, 1]) {
    const side = big.filter(o => !used.has(o.id) && (s < 0 ? o.hi[2] < -.3 : o.lo[2] > .3)), door = side.filter(o => o.hi[1] - o.lo[1] > h * .3 && o.hi[0] - o.lo[0] > .55 && o.hi[0] - o.lo[0] < 1.7 && o.lo[1] < h * .4 && o.hi[2] - o.lo[2] < .25 && o.hi[0] < length * .3 && o.lo[0] > -length * .3).sort((a, b) => b.hi[0] - a.hi[0]);
    give(s < 0 ? 'doorFL' : 'doorFR', [door[0]]); give(s < 0 ? 'doorRL' : 'doorRR', [door[1]]);
    give(s < 0 ? 'wingRL' : 'wingRR', [side.filter(o => o.hi[0] < 0 && o.lo[0] < -length * .35 && o.hi[1] - o.lo[1] > h * .2).sort((a, b) => b.n - a.n)[0]]);
    give(s < 0 ? 'mirrorL' : 'mirrorR', [side.filter(o => o.lo[0] > 0 && o.hi[0] - o.lo[0] < .4 && o.lo[1] > h * .4 && Math.max(-o.lo[2], o.hi[2]) > .8).sort((a, b) => Math.max(-b.lo[2], b.hi[2]) - Math.max(-a.lo[2], a.hi[2]))[0]]);
  }
  return out;
}

interface Kept { panels: Panel[]; whole: THREE.BufferAttribute; off: Set<PanelName> }
/** The panels of this car, worked out once for its mesh (about 30 ms, so ask for them while the screen loads, not in the crash). */
export function panelsOf(paint: THREE.Mesh, length: number): Panel[] {
  const u = paint.userData as { panels?: Kept }; if (!u.panels) { const g = paint.geometry; u.panels = { panels: findPanels(g, length), whole: g.index!, off: new Set() }; const own = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) own.setAttribute(k, a); own.setIndex(g.index); own.boundingBox = g.boundingBox; own.boundingSphere = g.boundingSphere; paint.geometry = own; } return u.panels.panels;
}
function close(paint: THREE.Mesh, k: Kept) {
  if (!k.off.size) { paint.geometry.setIndex(k.whole); return; } const gone = new Set<number>(); for (const p of k.panels) if (k.off.has(p.name)) for (let i = 0; i < p.index.length; i += 3) gone.add(p.index[i]);
  const w = k.whole, ix: number[] = []; for (let t = 0; t < w.count; t += 3) if (!gone.has(w.getX(t))) ix.push(w.getX(t), w.getX(t + 1), w.getX(t + 2)); paint.geometry.setIndex(ix);
}
/** Takes a panel off the shell and hands it out as a mesh of its own with the paint of the car. Null when the car has none of that name or it is off already. */
export function takePanel(paint: THREE.Mesh, name: PanelName, length: number): THREE.Mesh | null {
  const p = panelsOf(paint, length).find(q => q.name === name), k = (paint.userData as { panels: Kept }).panels; if (!p || k.off.has(name)) return null; k.off.add(name); close(paint, k);
  const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(paint.geometry.attributes)) g.setAttribute(n, a); g.setIndex(new THREE.BufferAttribute(p.index, 1)); g.boundingBox = new THREE.Box3(p.lo.clone(), p.hi.clone()); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  const m = new THREE.Mesh(g, paint.material); m.name = 'panel-' + name; m.castShadow = true; m.userData.middle = p.lo.clone().add(p.hi).multiplyScalar(.5); return m;
}
/** All panels, or one, on the shell again. */
export function putBack(paint: THREE.Mesh, name?: PanelName) { const k = (paint.userData as { panels?: Kept }).panels; if (!k) return; if (name) k.off.delete(name); else k.off.clear(); close(paint, k); }
