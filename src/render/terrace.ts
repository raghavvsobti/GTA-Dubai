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

/** The lit towers in the polished floor: warm and cool lines that run from the rail to the eye and fade. Painted once, no light and no second picture of the city. */
function streaks() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256); g.globalCompositeOperation = 'lighter'; let r = 11; const next = () => (r = r * 16807 % 2147483647) / 2147483647;
  const line = (x: number, w: number, long: number, a: number, rgb: string) => { const t = g.createLinearGradient(0, 0, 0, long); t.addColorStop(0, `rgba(${rgb},${a})`); t.addColorStop(.35, `rgba(${rgb},${a * .5})`); t.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = t; for (const [k, q] of [[1, .35], [.6, .35], [.25, .3]]) { g.globalAlpha = q; g.fillRect(x - w * k / 2, 0, w * k, long); } g.globalAlpha = 1; };
  line(256, 512, 200, .16, '255,150,92'); for (let i = 0; i < 34; i++) line(next() * 512, 5 + next() * 12, 70 + next() * 150, .16 + next() * .3, next() > .25 ? '255,186,116' : '170,196,255'); line(256, 9, 250, .4, '255,226,190');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** The long soft shadow of an evening, for the tier without shadows. */
function dusk() { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d')!; g.scale(1, .5); const t = g.createRadialGradient(64, 64, 6, 64, 64, 63); t.addColorStop(0, 'rgba(0,0,0,.8)'); t.addColorStop(.55, 'rgba(0,0,0,.5)'); t.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = t; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }

/** before the far land and the city */ const FIRST = -20;
const EYE = new THREE.Vector3();
/** The deck hides what lies below it. e = the eye, x to the towers, y up from the floor, z to the right; dir = where it looks, counter clockwise from x, half = half of the width of the picture. */
export function overEdge(e: { x: number; y: number; z: number }, dir: number, half: number): number {
  const { x0, x1, z } = DECK; if (e.x <= x0 || e.x >= x1 || Math.abs(e.z) >= z || e.y <= 0) return 0; let near = 1e9;
  for (let i = -8; i <= 8; i++) { const a = dir + half * i / 8, c = Math.cos(a), s = -Math.sin(a), to = Math.min(c > 1e-6 ? (x1 - e.x) / c : c < -1e-6 ? (x0 - e.x) / c : 1e9, s > 1e-6 ? (z - e.z) / s : s < -1e-6 ? (-z - e.z) / s : 1e9); near = Math.min(near, to); }
  return near * (e.y + UP) / e.y;
}
export class Terrace {
  readonly group = new THREE.Group(); /** the car upside down under the polished floor, from Medium up */ private twin = new THREE.Group(); private of: THREE.Object3D | null = null; private light!: THREE.MeshBasicMaterial; private floor!: THREE.MeshStandardMaterial; private lines!: THREE.MeshBasicMaterial; private shade!: THREE.Mesh; private at = { x: 0, y: 0, z: 0, h: 0 }; private built = false;
  constructor(private s: Scene3) { this.group.name = 'terrace'; this.group.visible = false; s.scene.add(this.group, this.twin); this.twin.visible = false; s.onRebase.push(() => this.put()); }
  private build() {
    this.built = true; const q = terraceShapes(), add = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); this.group.add(o); return o; };
    const house = add(q.solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 })); house.castShadow = house.receiveShadow = true; house.renderOrder = FIRST; add(q.light, this.light = new THREE.MeshBasicMaterial({ vertexColors: true }));
    const pane = add(q.glass, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .06, transparent: true, opacity: .16, depthWrite: false })); pane.renderOrder = 6;
    const map = slabs(), w = DECK.x1 - DECK.x0, l = DECK.z * 2, deck = new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2); deck.translate((DECK.x0 + DECK.x1) / 2, 0, 0);
    /* The floor is drawn late, for one sees through it into its mirror. This lid takes its place in the depth right after the mirror and the house, so nothing of the city below is shaded. */
    const lid = add(deck, new THREE.MeshBasicMaterial({ colorWrite: false })); lid.position.y = -.006; lid.renderOrder = FIRST + 1; lid.name = 'lid'; map.repeat.set(w / 2.4, l / 2.4);
    this.floor = new THREE.MeshStandardMaterial({ map, color: 0x232429, roughness: .38, transparent: true, opacity: 1 }); const top = add(deck, this.floor); top.renderOrder = -1; top.receiveShadow = true;
    const far = new THREE.PlaneGeometry(l, DECK.x1 + 3).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2); far.translate((DECK.x1 - 3) / 2, .008, 0); this.lines = new THREE.MeshBasicMaterial({ map: streaks(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); add(far, this.lines).renderOrder = 0;
    this.shade = add(new THREE.PlaneGeometry(9, 3.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dusk(), transparent: true, depthWrite: false })); this.shade.position.y = .01; this.shade.renderOrder = 1;
  }
  /** Where the middle of the disc lies, and the way to the towers. */
  place(x: number, y: number, z: number, h: number) { this.at = { x, y, z, h }; if (!this.built) this.build(); this.put(); }
  private put() { if (!this.built) return; const g = this.group; this.s.p(this.at.x, this.at.y, this.at.z, g.position); g.rotation.y = this.at.h; g.updateMatrixWorld(true); }
  /** How far away the lowest line of sight over the edge meets the street, in metres. Nothing on the street is seen before that. */
  sight(c: THREE.PerspectiveCamera): number {
    if (!this.built) return 0; c.updateMatrixWorld(); const mid = c.getWorldDirection(EYE), d = Math.atan2(-mid.z, mid.x); let half = 0; for (const x of [-1, 1]) for (const y of [-1, 1]) { const q = EYE.set(x, y, .5).unproject(c).sub(c.position), a = Math.atan2(-q.z, q.x) - d; half = Math.max(half, Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))); }
    return overEdge(this.group.worldToLocal(EYE.copy(c.position)), d - this.at.h, half);
  }
  /** Once a picture while cars are shown. sun = from where it comes, radians from north clockwise. */
  show(car: THREE.Object3D | null, holder: THREE.Object3D, mirror: boolean, sun: number) {
    this.group.visible = this.built; if (!this.built) return; this.light.color.setScalar(1.15 / Math.max(.3, this.s.renderer.toneMappingExposure));
    this.lines.color.setScalar(.62 / Math.max(.3, this.s.renderer.toneMappingExposure)); const a = Math.PI * 1.5 - sun - this.at.h, o = this.shade; o.visible = !mirror && holder.visible; if (o.visible) { o.rotation.y = a; this.group.worldToLocal(o.position.copy(holder.position)); o.position.x += Math.cos(a) * 1.9; o.position.z -= Math.sin(a) * 1.9; o.position.y = .01; }
    const t = this.twin, on = mirror && !!car; t.visible = on && holder.visible; this.floor.opacity = on ? .62 : 1; if (!on) { this.clear(); return; }
    if (this.of !== car) { this.clear(); this.of = car; const c = car!.clone(true); c.traverse(o => { o.castShadow = false; o.renderOrder = FIRST; }); t.add(c); }
    t.position.copy(holder.position); t.position.y = 2 * this.group.position.y - holder.position.y; t.rotation.copy(holder.rotation); t.scale.set(1, -1, 1);
  }
  private clear() { this.of = null; this.twin.clear(); }
  hide() { if (!this.group.visible && !this.of) return; this.group.visible = this.twin.visible = false; this.clear(); }
}
