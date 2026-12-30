/** Leaves out what stands behind other things, for a picture whose camera rests: the home screen. The card itself says whether a shape reached the picture, a few pictures later and without a wait.
 *  Not for what throws a shadow into the picture or stands in a mirror: that does more for it than its own points. */
import * as THREE from 'three';

/** a camera at rest for so many pictures */ const REST = 12, /** questions in one picture */ A_PICTURE = 6, /** pictures until a thing is asked again, a seen one too: what stands in front may load later */ AGAIN = 90;
/** Safari, and every browser on an iPhone or iPad. The home screen asks the card nothing there. */
export const isWebKit = (ua = typeof navigator === 'undefined' ? '' : navigator.userAgent) => /AppleWebKit\//.test(ua) && !/Chrom(e|ium)\//.test(ua);
/** Sights that change no point of the wide home screen, measured once. For browsers that are not asked. */
export const BEHIND: readonly string[] = ['sight_address_sky_view', 'sight_dubai_mall', 'sight_city_walk'];
type Ask = { begin(): WebGLQuery | null; end(): void; /** null = not known yet */ answer(q: WebGLQuery): boolean | null; free(q: WebGLQuery): void };
/** The questions to the card. */
export function asker(r: THREE.WebGLRenderer): Ask {
  const g = r.getContext() as WebGL2RenderingContext, k = g.ANY_SAMPLES_PASSED_CONSERVATIVE;
  return { begin: () => { const q = g.createQuery(); if (q) g.beginQuery(k, q); return q; }, end: () => g.endQuery(k), answer: q => g.getQueryParameter(q, g.QUERY_RESULT_AVAILABLE) ? !!g.getQueryParameter(q, g.QUERY_RESULT) : null, free: q => g.deleteQuery(q) };
}
interface Item { o: THREE.Mesh; /** picture of the last question */ at: number; q: WebGLQuery | null; off: boolean; before: THREE.Object3D['onBeforeRender']; after: THREE.Object3D['onAfterRender'] }
export class Seen {
  private items = new Map<THREE.Object3D, Item>(); private n = 0; private still = 0; private was = new THREE.Matrix4(); private view = new THREE.Matrix4(); private size = 0;
  constructor(/** null = no questions, only the list */ private ask: Ask | null) {}
  get hidden() { let n = 0; for (const i of this.items.values()) if (i.off) n++; return n; }
  /** Once a picture, before it is drawn. of = the roots of what may be hidden, from = metres, nearer things stay. */
  step(camera: THREE.PerspectiveCamera, of: readonly THREE.Object3D[], from = 0, /** without questions: names of what is left out */ list: readonly string[] = []) {
    if (!this.ask) { this.fixed(of, list); return; } this.n++; camera.updateMatrixWorld(); this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); const a = this.view.elements, b = this.was.elements; let moved = false; for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 2e-4 * Math.max(1, Math.abs(a[i]))) { moved = true; break; }
    if (moved) { this.was.copy(this.view); this.still = 0; if (this.items.size) this.clear(); return; } if (++this.still < REST) return;
    for (const i of this.items.values()) if (i.q) { const s = this.ask!.answer(i.q); if (s === null) continue; this.ask!.free(i.q); i.q = null; this.hide(i, !s); }
    if (this.still % 30 === REST % 30) this.look(of, camera.position, from); let left = A_PICTURE;
    for (const i of this.items.values()) { if (!left) break; if (i.q || i.at && this.n - i.at <= AGAIN || !shown(i.o)) continue; left--; i.at = this.n; if (i.off) this.hide(i, false); this.question(i, camera); }
  }
  private names = ''; private fixed(of: readonly THREE.Object3D[], list: readonly string[]) {
    const k = list.join(); if (k !== this.names) { this.clear(); this.names = k; } if (!k || this.n++ % 30) return;
    for (const r of of) for (const q of r.children) if (list.includes(q.name)) q.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || this.items.has(o)) return; const i: Item = { o: m, at: 0, q: null, off: false, before: m.onBeforeRender, after: m.onAfterRender }; this.items.set(o, i); this.hide(i, true); });
  }
  private look(of: readonly THREE.Object3D[], eye: THREE.Vector3, from: number) {
    const now = new Set<THREE.Object3D>(); for (const r of of) r.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || !solid(m.material) || from && away(m, eye) < from) return; now.add(o); if (!this.items.has(o)) this.items.set(o, { o: m, at: 0, q: null, off: false, before: m.onBeforeRender, after: m.onAfterRender }); });
    for (const [o, i] of this.items) if (!now.has(o)) { this.drop(i); this.items.delete(o); }
  }
  /** Around the next draw of the thing. One that is not in the picture at all is not drawn, and the question waits. */
  private question(i: Item, camera: THREE.Camera) {
    const o = i.o; let q: WebGLQuery | null = null; o.onBeforeRender = (...a) => { i.before.apply(o, a); if (!q && a[2] === camera) q = this.ask!.begin(); };
    o.onAfterRender = (...a) => { if (!q) { i.after.apply(o, a); return; } this.ask!.end(); i.q = q; i.after.apply(o, a); o.onBeforeRender = i.before; o.onAfterRender = i.after; };
  }
  /** By its layer, for its own `visible` belongs to the steps of detail. */
  private hide(i: Item, off: boolean) { if (i.off === off) return; i.off = off; if (off) i.o.layers.disable(0); else i.o.layers.enable(0); }
  private drop(i: Item) { this.hide(i, false); if (i.q) this.ask!.free(i.q); i.q = null; i.o.onBeforeRender = i.before; i.o.onAfterRender = i.after; }
  /** All is shown again. */
  clear() { for (const i of this.items.values()) this.drop(i); this.items.clear(); this.still = this.n = 0; }
}
const shown = (o: THREE.Object3D | null) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
const BALL = new THREE.Sphere(), away = (m: THREE.Mesh, eye: THREE.Vector3) => { const g = m.geometry; if ((m as unknown as THREE.InstancedMesh).isInstancedMesh) return 0; if (!g.boundingSphere) g.computeBoundingSphere(); return BALL.copy(g.boundingSphere!).applyMatrix4(m.matrixWorld).center.distanceTo(eye) - BALL.radius; };
const solid = (m: THREE.Material | THREE.Material[]) => !Array.isArray(m) && !m.transparent && !m.alphaTest;
