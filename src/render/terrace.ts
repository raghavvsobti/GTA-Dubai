/** The terrace high above the street where cars are shown: a stone floor, a flat roof with lines of light, a glass rail and the towers of Downtown behind it.
 *  It stands in the scene of the city, so the light, the sky and the shaders are the ones of the game. */
import * as THREE from 'three';
import type { Scene3 } from './scene';

type C3 = readonly [number, number, number];
/** Metres over the street. */ export const UP = 46;
/** The deck: x looks at the towers, z to the right. The roof ends before the car, so the sky stays open. */
const DECK = { x0: -19, x1: 13, z: 17 }, ROOF = { x1: -4.5, y: 5.4 }, DISC = 3.7;
const STONE: C3 = [.30, .285, .26], PALE: C3 = [.42, .40, .365], DARK: C3 = [.045, .047, .052], WOOD: C3 = [.20, .125, .075], LEAF: C3 = [.075, .12, .05];

class Boxes {
  p: number[] = []; n: number[] = []; c: number[] = [];
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: C3) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).toNonIndexed(), a = g.attributes.position, b = g.attributes.normal; for (let i = 0; i < a.count; i++) { this.p.push(a.getX(i) + (x0 + x1) / 2, a.getY(i) + (y0 + y1) / 2, a.getZ(i) + (z0 + z1) / 2); this.n.push(b.getX(i), b.getY(i), b.getZ(i)); this.c.push(...c); } g.dispose(); return this;
  }
  ring(r0: number, r1: number, y: number, c: C3, parts = 96) { for (let i = 0; i < parts; i++) { const a = i / parts * Math.PI * 2, b = (i + 1) / parts * Math.PI * 2, q = (r: number, t: number) => [Math.cos(t) * r, y, Math.sin(t) * r]; for (const v of [q(r0, a), q(r1, b), q(r1, a), q(r0, a), q(r0, b), q(r1, b)]) { this.p.push(...v); this.n.push(0, 1, 0); this.c.push(...c); } } return this; }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
}
/** The shapes, without a card: for a test and for the terrace. */
export function terraceShapes() {
  const s = new Boxes(), l = new Boxes(), g = new Boxes(), { x0, x1, z } = DECK, H = ROOF.y;
  s.box(x0, -3.2, -z, x1, -2.6, z, DARK); for (const q of [-1, 1]) s.box(x0, -3.2, q > 0 ? z : -z - .4, x1, .16, q > 0 ? z + .4 : -z, PALE); s.box(x1, -3.2, -z - .4, x1 + .4, .16, z + .4, PALE); s.box(x0 - .4, -3.2, -z - .4, x0, .16, z + .4, PALE);
  // The house below, for a look over the edge.
  s.box(x0, -UP, -z, x1, -3.2, z, [.34, .32, .29]);
  // The roof and its columns. Lines of light run under it to the towers.
  s.box(x0, H, -z + 1, ROOF.x1, H + .34, z - 1, PALE); s.box(x0, H - .04, -z + 1.3, ROOF.x1 - .3, H, z - 1.3, WOOD); for (const a of [-9.6, 9.6]) for (const x of [-16, -10]) s.box(x - .16, 0, a - .16, x + .16, H, a + .16, PALE);
  for (const a of [-6.4, -3.2, 0, 3.2, 6.4]) l.box(x0 + 1, H - .1, a - .07, ROOF.x1 - .8, H - .04, a + .07, [1, .93, .8]);
  l.ring(DISC, DISC + .035, .012, [1, .93, .8]);
  // Rail: glass between slim posts, a dark hand rail.
  const post = (x: number, q: number) => s.box(x - .025, .16, q - .025, x + .025, 1.12, q + .025, DARK); for (let q = -z; q <= z + .01; q += 2.125) post(x1 + .2, q); for (let x = x0; x <= x1; x += 2.28) for (const q of [-z - .2, z + .2]) post(x, q);
  s.box(x1 + .16, 1.1, -z - .24, x1 + .24, 1.15, z + .24, DARK); for (const q of [-z - .2, z + .2]) s.box(x0, 1.1, q - .04, x1, 1.15, q + .04, DARK);
  g.box(x1 + .195, .2, -z, x1 + .205, 1.08, z, [.62, .78, .8]); for (const q of [-z - .2, z + .2]) g.box(x0, .2, q - .005, x1, 1.08, q + .005, [.62, .78, .8]);
  // Long planters at both ends of the view, and a bench.
  for (const q of [-1, 1]) { const a = q * 13.4, w = .55; s.box(3.6, 0, a - w, 11.6, .62, a + w, STONE); for (let i = 0; i < 26; i++) { const x = 3.95 + (i % 13) * .61, y = .62 + .16 * ((i * 7) % 5) / 4, b = a + (i < 13 ? -.24 : .24), r = .3 + .05 * ((i * 5) % 3); s.box(x - r, .6, b - .26, x + r, y + .34, b + .26, [LEAF[0] * (1 + (i % 4) * .14), LEAF[1] * (1 + (i % 3) * .16), LEAF[2]]); } }
  s.box(8.6, .3, 4.6, 9.15, .42, 8.4, WOOD); for (const q of [5, 7.9]) s.box(8.7, 0, q, 9.05, .3, q + .12, DARK);
  return { solid: s.done(), light: l.done(), glass: g.done() };
}
/** Large slabs with thin joints. Two metres a picture. */
function slabs() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.fillStyle = '#8b8a86'; g.fillRect(0, 0, 256, 256); let r = 7; const next = () => (r = r * 16807 % 2147483647) / 2147483647;
  for (const [x, y, w, h] of [[0, 0, 128, 128], [128, 0, 128, 128], [0, 128, 128, 128], [128, 128, 128, 128]]) { const v = Math.round(134 + next() * 12); g.fillStyle = `rgb(${v},${v - 2},${v - 6})`; g.fillRect(x + 1, y + 1, w - 2, h - 2); } for (let i = 0; i < 2600; i++) { const v = next() > .5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},.035)`; g.fillRect(next() * 256, next() * 256, 1 + next() * 3, 1 + next() * 2); }
  g.fillStyle = '#4a4946'; for (const q of [0, 128]) { g.fillRect(q, 0, 1.5, 256); g.fillRect(0, q, 256, 1.5); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export class Terrace {
  readonly group = new THREE.Group(); /** the car upside down under the polished floor, on the two upper tiers */ private twin = new THREE.Group(); private of: THREE.Object3D | null = null; private light!: THREE.MeshBasicMaterial; private floor!: THREE.MeshStandardMaterial; private at = { x: 0, y: 0, z: 0, h: 0 }; private built = false;
  constructor(private s: Scene3) { this.group.name = 'terrace'; this.group.visible = false; s.scene.add(this.group, this.twin); this.twin.visible = false; s.onRebase.push(() => this.put()); }
  private build() {
    this.built = true; const q = terraceShapes(), add = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); this.group.add(o); return o; };
    add(q.solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 })); add(q.light, this.light = new THREE.MeshBasicMaterial({ vertexColors: true }));
    const pane = add(q.glass, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .06, transparent: true, opacity: .16, depthWrite: false })); pane.renderOrder = 6;
    const map = slabs(), w = DECK.x1 - DECK.x0, l = DECK.z * 2, deck = new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2); deck.translate((DECK.x0 + DECK.x1) / 2, 0, 0); map.repeat.set(w / 2.4, l / 2.4);
    this.floor = new THREE.MeshStandardMaterial({ map, color: 0x9a9894, roughness: .3, transparent: true, opacity: 1 }); add(deck, this.floor).renderOrder = -1;
  }
  /** Where the middle of the disc lies, and the way to the towers. */
  place(x: number, y: number, z: number, h: number) { this.at = { x, y, z, h }; if (!this.built) this.build(); this.put(); }
  private put() { if (!this.built) return; const g = this.group; this.s.p(this.at.x, this.at.y, this.at.z, g.position); g.rotation.y = this.at.h; g.updateMatrixWorld(true); }
  /** Once a picture while cars are shown. */
  show(car: THREE.Object3D | null, holder: THREE.Object3D, mirror: boolean) {
    this.group.visible = this.built; if (!this.built) return; this.light.color.setScalar(1.15 / Math.max(.3, this.s.renderer.toneMappingExposure));
    const t = this.twin, on = mirror && !!car; t.visible = on && holder.visible; this.floor.opacity = on ? .84 : 1; if (!on) { this.clear(); return; }
    if (this.of !== car) { this.clear(); this.of = car; const c = car!.clone(true); c.traverse(o => { o.castShadow = false; }); t.add(c); }
    t.position.copy(holder.position); t.position.y = 2 * this.group.position.y - holder.position.y; t.rotation.copy(holder.rotation); t.scale.set(1, -1, 1);
  }
  private clear() { this.of = null; this.twin.clear(); }
  hide() { if (!this.group.visible && !this.of) return; this.group.visible = this.twin.visible = false; this.clear(); }
}
