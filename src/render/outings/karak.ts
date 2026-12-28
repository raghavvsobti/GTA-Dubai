/** The blue van, the stand of Zoya, the kettle and the cups. The body of the van is the van of the street traffic, everything else is made here. Names and signs are invented. */
import * as THREE from 'three';
import { libraryGeometry, loadModelFile } from '../models/load';

const M = (color: number, roughness = .7, metalness = 0, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, up?: THREE.Object3D) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; up?.add(o); return o; };
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), rod = (r: number, h: number, r2 = r, n = 16) => new THREE.CylinderGeometry(r2, r, h, n);
/** A drawn picture: signs, cloth, dust. */
export function drawn(w: number, h: number, f: (g: CanvasRenderingContext2D) => void) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const stripes = (a: string, b: string, n = 8) => drawn(512, 256, g => { for (let i = 0; i < n * 2; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(i * 256 / n, 0, 256 / n + 1, 256); } g.fillStyle = 'rgba(0,0,0,.10)'; for (let y = 0; y < 256; y += 3) g.fillRect(0, y, 512, 1); });
export const signBoard = (text: string, sub: string, o: { back: string; ink: string; edge: string; round?: boolean }) => drawn(1024, 256, g => {
  g.fillStyle = o.back; g.fillRect(0, 0, 1024, 256); g.strokeStyle = o.edge; g.lineWidth = 12; g.strokeRect(14, 14, 996, 228); g.fillStyle = o.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; let n = 128; do { g.font = `700 ${n}px "Trebuchet MS", "Segoe UI", sans-serif`; n -= 6; } while (g.measureText(text).width > 930); g.fillText(text, 512, sub ? 104 : 132); if (sub) { g.font = '600 58px "Trebuchet MS", Tahoma, sans-serif'; g.globalAlpha = .85; g.fillText(sub, 512, 200); }
});

/** What the van has already. 0 the wreck, 1 it runs, 2 painted, 3 counter and awning, 4 lights, 5 its own sign. */
export type VanLevel = 0 | 1 | 2 | 3 | 4 | 5;
export interface VanOptions { level: VanLevel; name?: string; /** 1994: washed blue, a hand-painted sign */ old?: boolean; night?: boolean }
export interface Van { root: THREE.Group; /** what reaches past the body: folded away under a cloth */ out: THREE.Group; /** the opening in the side, where somebody stands: x along the van, y up, z out of its right side */ hatch: THREE.Vector3; dispose(): void }
const BLUE = new THREE.Color(0x2f6f9f), DULL = new THREE.Color(0x5f7480), RUST = new THREE.Color(0x6b4a34);
/** Front = +x, right side = +z, wheels on y 0. */
export async function blueVan(o: VanOptions): Promise<Van> {
  const file = await loadModelFile('traffic_heavy'), src = libraryGeometry(file, 'van_hiace_near'), g = src.clone(), glass = libraryGeometry(file, 'van_hiace_glass'), n = g.attributes.position.count, part = g.attributes.aPart, col = new Float32Array(n * 3), pos = g.attributes.position, C = new THREE.Color(), wreck = o.level < 2 && !o.old, node = file.scene.getObjectByName('van_hiace_near')!, pane = file.scene.getObjectByName('van_hiace_glass')!; node.updateWorldMatrix(true, false); pane.updateWorldMatrix(true, false);
  const old = g.attributes.color, noise = (x: number, y: number, z: number) => { const s = Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5; return s - Math.floor(s); };
  for (let i = 0; i < n; i++) {
    const p = Math.round(part.getX(i)), x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (p === 1) { C.copy(wreck ? DULL : BLUE); if (y > 1.32 && !wreck) C.lerp(new THREE.Color(0xe9e4d4), .92); const d = noise(Math.round(x * 3), Math.round(y * 4), Math.round(z * 3)); if (wreck) C.lerp(d > .78 ? RUST : new THREE.Color(0x8f9190), d > .78 ? .65 : d * .35); } else { C.setRGB(old.getX(i), old.getY(i), old.getZ(i)); if (wreck && p === 0) C.lerp(new THREE.Color(0x7a6f60), .45); }
    if (p === 4) C.set(0x5a0f0f); if (p === 3) C.set(0xd8dcdc); if (p === 5 || p === 6) C.set(0xb8661a); col.set([C.r, C.g, C.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.applyMatrix4(node.matrixWorld); const gg = glass.clone().applyMatrix4(pane.matrixWorld); for (const q of [g, gg]) for (const k of ['aORM', 'aPart', 'aHub']) q.deleteAttribute(k);
  const root = new THREE.Group(), all: { dispose(): void }[] = [g, gg], paint = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: wreck ? .82 : .38, metalness: .05, clearcoat: wreck ? 0 : .5, clearcoatRoughness: .25 }), dark = new THREE.MeshPhysicalMaterial({ color: wreck ? 0x47463f : 0x0d1518, roughness: wreck ? .7 : .08, transparent: true, opacity: .82 }); all.push(paint, dark);
  const body = mesh(g, paint, 0, 0, 0, root); mesh(gg, dark, 0, 0, 0, root).renderOrder = 2; g.computeBoundingBox(); const B = g.boundingBox!, side = B.max.z, top = B.max.y, hx = -.75, hw = 1.7, hy = 1.02, hh = .82, hatch = new THREE.Vector3(hx, hy, side); void body;
  const has = (l: number) => o.level >= l || !!o.old, wood = M(0x9a6b3f, .6), white = M(0xf1ece0, .5), steel = M(0xb9bfc2, .28, .9); all.push(wood, white, steel);
  const out = new THREE.Group(); root.add(out); // all that reaches past the body: hatch, shelf, awning, lamps, board
  if (o.level >= 1 || o.old) { // the opening with the light of the kitchen inside
    const inside = drawn(512, 256, q => { const d = q.createLinearGradient(0, 0, 0, 256); d.addColorStop(0, '#ffe2a8'); d.addColorStop(1, '#a8672c'); q.fillStyle = d; q.fillRect(0, 0, 512, 256); q.fillStyle = '#6d4222'; q.fillRect(0, 86, 512, 9); q.fillRect(0, 176, 512, 9); for (let i = 0; i < 13; i++) { q.fillStyle = ['#c9402e', '#e7b24a', '#f3efe2', '#2d6d74', '#7a3b1f'][i % 5]; q.fillRect(16 + i * 38, 46 + (i % 3) * 6, 25, 40 - (i % 3) * 6); q.fillStyle = ['#f3efe2', '#c9402e', '#e7b24a'][i % 3]; q.beginPath(); q.ellipse(28 + i * 38, 164, 13, 12, 0, 0, 7); q.fill(); } });
    const lit = new THREE.MeshStandardMaterial({ map: inside, emissive: 0xffffff, emissiveMap: inside, emissiveIntensity: o.night ? .7 : .4, roughness: .9 }); all.push(inside, lit); mesh(box(hw, hh, .02), lit, hx, hy + hh / 2, side + .005, out); for (const [w, h, x, y] of [[hw + .12, .06, hx, hy + hh], [hw + .12, .06, hx, hy], [.06, hh, hx - hw / 2, hy + hh / 2], [.06, hh, hx + hw / 2, hy + hh / 2]] as const) mesh(box(w, h, .05), white, x, y, side + .015, out);
  }
  if (has(3)) {
    mesh(box(hw + .3, .045, .42), wood, hx, hy - .02, side + .22, out); for (const k of [-1, 1]) { const a = mesh(rod(.012, .5), steel, hx + k * (hw / 2 - .1), hy - .19, side + .2, out); a.rotation.x = .75; }
    const cloth = stripes('#f4efe2', o.old ? '#6f8f9c' : '#e39a2b'), m = new THREE.MeshStandardMaterial({ map: cloth, roughness: .92, side: THREE.DoubleSide }); all.push(cloth, m); const a = new THREE.PlaneGeometry(hw + .5, 1.15, 12, 6), v = a.attributes.position; for (let i = 0; i < v.count; i++) v.setZ(i, -Math.sin((v.getY(i) / 1.15 + .5) * Math.PI) * .06 + Math.sin(v.getX(i) * 5) * .012); a.computeVertexNormals(); const w = mesh(a, m, hx, hy + hh + .16, side + .5, out); w.rotation.x = -Math.PI / 2 + .42; const f = mesh(new THREE.PlaneGeometry(hw + .5, .16), m, hx, hy + hh - .1, side + 1.02, out); f.rotation.x = .1; for (const k of [-1, 1]) { const r = mesh(rod(.014, 1.1), steel, hx + k * (hw / 2 + .2), hy + hh + .1, side + .5, out); r.rotation.x = Math.PI / 2 + .42; }
  }
  if (has(4) && !o.old) {
    const bulb = new THREE.MeshStandardMaterial({ color: 0xffe3a6, emissive: 0xffb84d, emissiveIntensity: o.night ? 5 : 1.1 }); all.push(bulb); const s = new THREE.SphereGeometry(.03, 10, 8); all.push(s); for (let i = 0; i < 17; i++) { const u = i / 16; const b = mesh(s, bulb, hx - (hw + .5) / 2 + u * (hw + .5), hy + hh - .2 - Math.sin(u * Math.PI * 4 % Math.PI) * .05, side + 1.04, out); b.castShadow = false; }
    if (o.night) { const l = new THREE.PointLight(0xffcf9c, 3.6, 7, 1.8); l.position.set(hx, hy + hh - .1, side + .9); out.add(l); const k = new THREE.PointLight(0xffd6a6, 1.2, 3.5, 2); k.position.set(hx, hy + .5, side + .35); out.add(k); }
  }
  if (has(5) || o.old) { const t = o.old ? signBoard('KARAK', 'كرك', { back: '#efe6cf', ink: '#2c5f86', edge: '#2c5f86' }) : signBoard(o.name ?? 'KARAK', 'كرك', { back: '#123a47', ink: '#ffd27a', edge: '#e39a2b' }), m = new THREE.MeshStandardMaterial({ map: t, roughness: .6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: o.old ? 0 : o.night ? .9 : .12 }); all.push(t, m); const s = mesh(box(1.9, .46, .05), [white, white, white, white, m, white] as unknown as THREE.Material, hx, top + .26, side - .32, out); s.rotation.x = -.06; for (const k of [-1, 1]) mesh(rod(.02, .3), steel, hx + k * .7, top + .02, side - .34, out); }
  if (o.level === 0 && !o.old) { // flat tyres: it leans
    root.rotation.z = .012; root.rotation.x = -.02; }
  return { root, out, hatch, dispose() { for (const d of all) d.dispose(); root.removeFromParent(); } };
}

/** The shiny stand of Zoya: a cart, an orange roof, a sign with lamps. Front = +z. */
export function zoyaStand(night: boolean): { root: THREE.Group; dispose(): void } {
  const root = new THREE.Group(), all: { dispose(): void }[] = [], keep = <T extends { dispose(): void }>(d: T) => (all.push(d), d), orange = keep(M(0xe2611c, .35)), cream = keep(M(0xf6efe0, .5)), steel = keep(M(0xc3c8ca, .22, .95)), wood = keep(M(0xb98a55, .55)), black = keep(M(0x1d2023, .5));
  mesh(box(1.9, .82, .72), orange, 0, .56, 0, root); mesh(box(1.92, .1, .74), cream, 0, .2, 0, root); mesh(box(2.06, .05, .9), wood, 0, 1, .02, root); for (const x of [-.72, .72]) for (const z of [-.37, .37]) { const w = mesh(rod(.16, .05, .16, 22), black, x, .16, z, root); w.rotation.x = Math.PI / 2; mesh(rod(.05, .06), steel, x, .16, z, root).rotation.x = Math.PI / 2; }
  for (const x of [-.93, .93]) for (const z of [-.32, .32]) mesh(rod(.018, 1.35), steel, x, 1.68, z, root);
  const cloth = keep(stripes('#fff4df', '#e2611c', 7)), roof = keep(new THREE.MeshStandardMaterial({ map: cloth, roughness: .9, side: THREE.DoubleSide })), r = new THREE.CylinderGeometry(.86, .86, 2.2, 24, 1, true, Math.PI * .23, Math.PI * .54); r.rotateZ(Math.PI / 2); const c = mesh(r, roof, 0, 1.72, 0, root); c.rotation.x = -Math.PI / 2 + Math.PI / 2;
  const t = keep(signBoard("ZOYA'S KARAK", 'Toast like home', { back: '#fff4df', ink: '#d1490d', edge: '#e2611c' })), m = keep(new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: night ? .8 : .1, roughness: .6 })); mesh(box(1.7, .42, .04), [cream, cream, cream, cream, m, cream] as unknown as THREE.Material, 0, .6, .385, root);
  const bulb = keep(new THREE.MeshStandardMaterial({ color: 0xffe3a6, emissive: 0xffb84d, emissiveIntensity: night ? 5 : 1 })), s = keep(new THREE.SphereGeometry(.032, 10, 8)); for (let i = 0; i < 13; i++) mesh(s, bulb, -1.02 + i * .17, 2.22 + Math.abs(Math.cos(i * 1.57)) * .03, .52, root).castShadow = false;
  if (night) { const l = new THREE.PointLight(0xffcf9c, 2.6, 6, 1.8); l.position.set(0, 2.05, .6); root.add(l); }
  for (let i = 0; i < 5; i++) { const j = mesh(rod(.055, .16), keep(new THREE.MeshPhysicalMaterial({ color: [0xd98b1f, 0xc3521d, 0xe8b23a][i % 3], roughness: .25, transparent: true, opacity: .9 })), .45 + i * .12, 1.1, -.22, root); mesh(rod(.057, .03), black, j.position.x, 1.195, -.22, root); }
  return { root, dispose() { for (const d of all) d.dispose(); root.removeFromParent(); } };
}

/** Kettle, glass and the stream between them. Origin on the counter under the glass. fill 0..1.15 = how much is in the glass, 1 = the line. */
export class Pour {
  readonly root = new THREE.Group(); private tea: THREE.Mesh; private jet: THREE.Mesh; private pot = new THREE.Group(); private foam: THREE.Mesh; private steam: THREE.Sprite[] = []; private all: { dispose(): void }[] = []; private t = 0; private lean = 0; row = new THREE.Group();
  constructor() {
    const keep = <T extends { dispose(): void }>(d: T) => (this.all.push(d), d), glass = keep(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .04, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1 })), tea = keep(M(0xb9722f, .32)), foam = keep(M(0xe0ab6c, .8)), steel = keep(M(0xcfd3d4, .2, 1)), brass = keep(M(0xc99a3f, .3, .9)), gold = keep(new THREE.MeshBasicMaterial({ color: 0xffcf5a }));
    const wall = keep(new THREE.LatheGeometry([[0, 0], [.03, 0], [.031, .004], [.0275, .035], [.034, .092], [.0345, .094]].map(([x, y]) => new THREE.Vector2(x, y)), 40)); const g = mesh(wall, glass, 0, 0, 0, this.root); g.renderOrder = 3; g.castShadow = false; mesh(keep(new THREE.TorusGeometry(.0325, .0007, 8, 48)), gold, 0, .076, 0, this.root).rotation.x = Math.PI / 2;
    this.tea = mesh(keep(new THREE.CylinderGeometry(.0312, .0278, 1, 32)), tea, 0, 0, 0, this.root); this.foam = mesh(keep(new THREE.CylinderGeometry(.0305, .0305, .003, 32)), foam, 0, 0, 0, this.root); const jet = keep(new THREE.CylinderGeometry(.0032, .0022, 1, 10)); this.jet = mesh(jet, tea, 0, 0, 0, this.root);
    const pot = keep(new THREE.LatheGeometry([[0, 0], [.074, 0], [.082, .012], [.078, .07], [.052, .118], [.045, .124], [.047, .13], [.012, .148], [.012, .16], [0, .162]].map(([x, y]) => new THREE.Vector2(x, y)), 40)); mesh(pot, steel, 0, 0, 0, this.pot); const spout = new THREE.CatmullRomCurve3([new THREE.Vector3(-.07, .035, 0), new THREE.Vector3(-.115, .06, 0), new THREE.Vector3(-.135, .115, 0), new THREE.Vector3(-.165, .13, 0)]); mesh(keep(new THREE.TubeGeometry(spout, 24, .0105, 12)), steel, 0, 0, 0, this.pot); const h = mesh(keep(new THREE.TorusGeometry(.062, .008, 10, 30, Math.PI)), brass, 0, .125, 0, this.pot); h.scale.y = 1.15; this.root.add(this.pot, this.row);
    const puff = keep(drawn(64, 64, q => { const r = q.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); })); for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0 }))); this.steam.push(s); this.root.add(s); }
    for (let i = 0; i < 4; i++) { const c = new THREE.Group(); mesh(wall, glass, 0, 0, 0, c).renderOrder = 3; const f = mesh(this.tea.geometry, tea, 0, .038, 0, c); f.scale.y = .07; f.visible = false; c.position.set(.13 + i * .085, 0, -.1); this.row.add(c); }
  }
  /** cups = how many stand ready behind it. */
  update(dt: number, on: boolean, fill: number, cups = 0) {
    this.t += dt; this.lean += ((on ? 1 : 0) - this.lean) * (1 - Math.exp(-dt * 14)); const f = Math.max(.002, Math.min(1.16, fill)) * .072; this.tea.scale.y = f; this.tea.position.y = .003 + f / 2; this.foam.position.y = .004 + f; this.foam.visible = fill > .08; this.tea.visible = fill > .01; const top = .27; this.pot.rotation.z = this.lean * .62; this.pot.position.set(.135 - this.lean * .012, top - .085 - this.lean * .01, 0); if (this.lean < .3) this.pot.position.x += .05 * (1 - this.lean / .3);
    const up = on && this.lean > .75; this.jet.visible = up; if (up) { const a = top - .015, b = .004 + f; this.jet.scale.set(1 + Math.sin(this.t * 31) * .12, a - b, 1); this.jet.position.set(0, (a + b) / 2, 0); }
    this.steam.forEach((s, i) => { const u = (this.t * .33 + i / 6) % 1; s.position.set(Math.sin(this.t * 1.3 + i * 2) * .008, .09 + u * .16, .004); s.scale.setScalar(.03 + u * .07); s.material.opacity = fill > .15 ? Math.sin(u * Math.PI) * .34 : 0; }); this.row.children.forEach((c, i) => { c.children[1].visible = i < cups; });
  }
  dispose() { for (const d of this.all) d.dispose(); this.root.removeFromParent(); }
}
