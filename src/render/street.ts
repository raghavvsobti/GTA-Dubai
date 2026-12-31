import { bloomsAt, clothIndex, districtAt, dress } from './districtDress';
import { TreeDetail } from './treeDetail';
import { sent } from './send';
import { some, whole, type Steps } from '../core/slices';
import * as THREE from 'three';
import { QUAY_RAIL, squareShapes } from './squares';
import { RAIL } from '../core/shore';
import { unpacker } from './ktx';
import { Item, isAwning, onRoof } from '../core/parked';
import type { Tip } from '../core/wrecks';
import { crushRev, laid } from '../core/crush';
import { bytes } from '../core/packs';
import { loadGlb, loadModelFile } from './models/load';
import { Herd } from './herd';
import type { Scene3 } from './scene';
import { env } from './materials';
import { bayMaterial, GREY as GREY_TINT, nameMaterial, near, pictureMaterial, plantDepth, plantMaps, plantMaterial, shopLight, thingMaterial } from './streetMat';

/** File name of each plant and thing, in the order of Item. */
const PLANTS = ['datePalm', 'washingtonia', 'ghaf', 'neem', 'bougainvillea', 'hedge', 'shrub', 'flowers', 'scrub', 'dryGrass', 'umbrella', 'oldGhaf', 'tallTree', 'youngTree'] as const, SCRUB = 8, UMBRELLA = 10;
/** Trees of the desert, their leaves are grey green. The far pictures get the same tint in streetMat.ts. */ const GREY = new Set([2, UMBRELLA, UMBRELLA + 1]);
/** Broad trees come in six shapes, so that no two neighbours look alike. The layout knows two kinds, the seed of the tree picks the shape. The answer counts as the pictures do: 0 to 7. */
const form = (type: number, seed: number) => { if (type < Item.GHAF) return type; const u = seed * 5.31 % 1; return type === Item.GHAF ? u < .34 ? 2 : u < .64 ? 4 : 5 : u < .3 ? 3 : u < .58 ? 6 : u < .78 ? 7 : u < .9 ? 5 : 4; }, grownTo = (type: number, seed: number) => type < Item.GHAF ? 1 : .82 + (seed * 9.77 % 1) * .4;
const THINGS: Partial<Record<Item, string>> = { [Item.BIN]: 'bin', [Item.BENCH]: 'bench', [Item.FEEDER]: 'feeder', [Item.BOLLARD]: 'bollard', [Item.METER]: 'meter', [Item.BARRIER]: 'barrier', [Item.PLANTER]: 'planter', [Item.DISH]: 'dish', [Item.NAME_SIGN]: 'nameSign' };
/** These come from props.glb. */
const SHARED: Partial<Record<Item, string>> = { [Item.CONE]: 'cone', [Item.AC]: 'acCluster', [Item.TANK]: 'waterTank' };
/** From roofs.glb, in three levels. */
const UP: Partial<Record<Item, string>> = { [Item.CHILLER]: 'chiller', [Item.PACK]: 'pack', [Item.SPLIT]: 'split', [Item.PANEL_TANK]: 'panelTank', [Item.DRUMS]: 'drums', [Item.LIFT]: 'liftHouse', [Item.SKYLIGHT]: 'skylight', [Item.LAUNDRY]: 'laundry', [Item.VENTS]: 'vents', [Item.WALL_AC]: 'wallAc', [Item.WALL_LAMP]: 'wallLamp', [Item.SHOP_BOARD]: 'shopBoard', [Item.POTS]: 'pots', [Item.AWNING]: 'awnFixed', [Item.AWN_ROLL]: 'awnRoll', [Item.AWN_DOME]: 'awnDome', [Item.PIPES]: 'pipes' };
const lin = (l: number[]) => l.map(c => new THREE.Color(c));
const CLOTH = { city: lin(dress.city.cloth), karama: lin(dress.karama.cloth), museum: lin(dress.museum.cloth), downtown: lin(dress.downtown.cloth) }, PLASTIC = lin([0xe0571a, 0xe9e7e0]), PAINT = lin([0xc9c2b0, 0xc4b69c, 0xb9b2a6, 0xd2cdc2]);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YZX'), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Vector4();

/** One draw call for many shapes. Every object picks its shape and level of detail, and those out of view are skipped. */
export class Batch {
  readonly mesh: Herd; private n = 0; private was = 0;
  constructor(geos: THREE.BufferGeometry[], mat: THREE.Material, readonly cap: number) { this.mesh = new Herd(geos, mat, cap); this.mesh.castShadow = true; this.mesh.visible = false; }
  begin() { this.n = 0; }
  add(shape: number, m: THREE.Matrix4, c: THREE.Vector4) { if (this.n < this.cap) this.mesh.put(this.n++, shape, m, c); }
  end() { this.mesh.empty(this.n, this.was); this.was = this.n; this.mesh.visible = this.n > 0; }
  get count() { return this.n; }
}

const N = new THREE.Matrix4(), AT = new THREE.Matrix4(), AX = new THREE.Vector3();

/** Draws plants, parking bays and street furniture round the camera. The layout comes with each tile, see streetLayout.ts. */
export class Street {
  readonly group = new THREE.Group(); ready = false; /** road names by index, from the road graph */ names: readonly (readonly string[])[] = [];
  private plants!: Batch; private things!: Batch; private bays!: THREE.InstancedMesh; private glow!: THREE.InstancedMesh; private boards!: THREE.InstancedMesh; far!: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.Material>; private farCap = 0;
  private px = 1e9; private py = 0; private rev = -1; private bent = 0; private dirty = true; private thingShape = new Map<number, [number, number, number]>(); private canvas: HTMLCanvasElement | null = null; private written = '-';
  constructor(private s: Scene3) { s.scene.add(this.group); s.onRebase.push(() => { this.dirty = true; }); this.news = s.world.parked.watch(); }
  /** something changed near the eye */ private news: ReturnType<Scene3['world']['parked']['watch']>; /** the far trees are listed anew, a part in every picture */ private job: Steps | null = null; private again = true; private at = { ox: 0, oy: 0 };

  /** Loads the models and pictures. Until then, and if a file is missing, the game draws its simple palms. */
  async load(base: string) {
    if (this.ready) return; const T = this.s.tier, soft = T.msaa, keys = ['leafC', 'leafD', 'treeC', 'treeD'] as const, url = (f: string) => new URL(`${base}assets/plants/${f}`, document.baseURI).href;
    const ktx = unpacker(this.s.renderer, `${base}assets/textures/basis/`);
    const [plants, street, props, roofs, ...tex] = await Promise.all([loadGlb('assets/plants/plants.glb', 'keep'), loadGlb('assets/plants/street.glb'), loadModelFile('props'), loadGlb('assets/plants/roofs.glb').catch(e => { console.warn('roof models not used', e); return null; }), ...['leaf_color', 'leaf_data', 'tree_color', 'tree_data'].map(f => bytes(url(`${f}.ktx2`)).then(b => new Promise<THREE.CompressedTexture>((ok, no) => ktx.parse(b, ok, no))))]);
    tex.forEach((t, i) => { t.colorSpace = i % 2 ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = Math.min(4, T.aniso); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; plantMaps[keys[i]].value = t; });
    const pick = (g: { scene: THREE.Group }, name: string, map: Record<string, string>) => { const o = g.scene.getObjectByName(name) as THREE.Mesh | undefined; if (!o?.geometry) throw new Error(`no model ${name}`); const r = new THREE.BufferGeometry(); for (const [to, from] of Object.entries(map)) { const a = from.split('|').map(k => o.geometry.attributes[k]).find(Boolean); if (!a) throw new Error(`${name} has no ${from}`); r.setAttribute(to, plain(a)); } r.setIndex(o.geometry.index); o.updateWorldMatrix(true, false); r.applyMatrix4(o.matrixWorld); r.computeBoundingSphere(); r.computeBoundingBox(); return r; };
    const LEAF = { position: 'position', normal: 'normal', uv: 'uv', aLeaf: 'color' }, THING = { position: 'position', normal: 'normal', color: 'color', aORM: '_orm|aORM', aGlow: '_part|aPart' };
    const leafy: THREE.BufferGeometry[] = []; for (const p of PLANTS) for (const l of ['near', 'mid', 'far']) { const i = PLANTS.indexOf(p); leafy.push(pick(plants, `${p}_${(i < 4 || i >= UMBRELLA) && l === 'far' ? 'mid' : l}`, LEAF)); }
    const k = Math.max(.4, T.props / 700); this.plants = new Batch(leafy, plantMaterial(soft), Math.round(2600 * k)); this.plants.mesh.customDepthMaterial = plantDepth();
    const things: THREE.BufferGeometry[] = []; for (const [src, list] of [[street, THINGS], [props, SHARED], [roofs, UP]] as const) if (src) for (const [i, n] of Object.entries(list)) { const a = things.length, three = src === roofs; this.thingShape.set(+i, [a, a + 1, three ? a + 2 : a + 1]); for (const l of three ? ['near', 'mid', 'far'] : ['near', 'far']) things.push(pick(src, `${n}_${l}`, THING)); } for (const [i, [a, b]] of squareShapes()) { this.thingShape.set(i, [things.length, things.length + 1, things.length + 1]); things.push(a, b); } this.things = new Batch(things, thingMaterial(), Math.round(3000 * k));
    const nb = Math.round(1100 * k); this.bays = new THREE.InstancedMesh(bayGeometry(nb), bayMaterial(), nb); this.bays.receiveShadow = true; this.bays.frustumCulled = false; this.bays.renderOrder = 1; this.glow = shopLight(Math.round(420 * k)); this.s.scene.add(this.glow);
    this.far = new THREE.Mesh(new THREE.InstancedBufferGeometry(), pictureMaterial(soft)); this.far.frustumCulled = false; this.far.receiveShadow = true; this.grow(3000);
    const cv = this.canvas = document.createElement('canvas'); cv.width = cv.height = 1024; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = T.aniso; this.boards = new THREE.InstancedMesh(boardGeometry(), nameMaterial(tx), 12); this.boards.frustumCulled = false; this.boards.count = 0;
    this.group.add(this.plants.mesh, this.things.mesh, this.bays, this.far, this.boards); this.ready = this.dirty = true;
  }
  private grow(n: number) {
    this.farCap = n; this.far.geometry.dispose(); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('iQ', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2)); g.instanceCount = 0; this.far.geometry = g;
  }

  private mat(x: number, y: number, z: number, h: number, pitch = 0, roll = 0, sx = 1, sy = 1, sz = 1) { this.s.p(x, y, z, P); return M.compose(P, Q.setFromEuler(E.set(-roll, h, pitch)), S.set(sx, sy, sz)); }
  /** Looks again when the camera moved 8 m, a tile came or went, or cars had to make room. */
  update() {
    if (this.ready) this.fallen(); if (!this.ready) return; this.glow.visible = env.uNight.value > .01 && this.glow.count > 0; const s = this.s, c = s.camera.position, x = c.x + s.ox, y = s.oy - c.z, w = s.world.parked, news = this.news(x, y, 230 * Math.min(1.45, .25 + s.tier.props * .00107)), all = this.dirty || news, bent = crushRev(); this.woods(); if (!all && bent === this.bent && Math.hypot(x - this.px, y - this.py) < 8) return; this.bent = bent;
    this.dirty = false; this.px = x; this.py = y; this.place(x, y);
  }
  /** A thing that tips about the edge of its foot, on the side it falls to. */
  private fall(q: Tip) { const t = q.t, m = this.mat(t.x, t.y, t.z, t.h, 0, 0, q.scale, q.scale, q.scale); if (!t.tilt) return m; const ex = Math.cos(t.fall), ez = -Math.sin(t.fall), r = t.hw; this.s.p(t.x, t.y, t.z, P); m.premultiply(N.makeTranslation(-P.x - ex * r, -P.y, -P.z - ez * r)).premultiply(N.makeRotationAxis(AX.set(ez, 0, -ex), t.tilt)); return m.premultiply(N.makeTranslation(P.x + ex * r, P.y, P.z + ez * r)); }
  private sprout(q: Tip) { return this.fall(q).multiply(N.makeTranslation(0, .5, 0)).multiply(AT.makeScale(.8, .75, .8)); }
  private fallen() { const l = this.s.world.parked.tipped as Tip[]; for (const q of l) if (q.slot >= 0 && q.calm < .5) { this.things.mesh.setMatrixAt(q.slot, this.fall(q)); if (q.type === Item.PLANTER) this.plants.mesh.setMatrixAt(q.leaf!, this.sprout(q)); if (q.type === Item.NAME_SIGN && this.boards.count) { this.boards.setMatrixAt(q.board!, this.fall(q)); this.boards.instanceMatrix.needsUpdate = true; } } }
  /** Pictures of every tree in the loaded tiles. Written anew when a tile came or went, not for a bin that a car knocked over. */
  private woods() {
    const s = this.s, w = s.world.parked, g = () => this.far.geometry.attributes.iP as THREE.InstancedBufferAttribute, n = this.far.geometry instanceof THREE.InstancedBufferGeometry ? this.far.geometry.instanceCount : 0;
    if (this.at.ox !== s.ox || this.at.oy !== s.oy) { /* the render origin moved, the trees with it */ const dx = this.at.ox - s.ox, dz = s.oy - this.at.oy, a = g(), d = a.array as Float32Array; for (let i = 0; i < n * 4; i += 4) { d[i] += dx; d[i + 2] += dz; } sent(a, n); this.at = { ox: s.ox, oy: s.oy }; }
    if (this.rev !== w.rev) { const l = w.tiles(this.rev); if (!l || l.length) this.again = true; this.rev = w.rev; }
    if (!this.job && this.again) { this.again = false; this.job = this.trees(); if (!n) { whole(this.job); this.job = null; } } if (this.job && some(this.job, 1)) this.job = null;
  }
  private *trees(): Steps {
    const s = this.s, ox = s.ox, oy = s.oy, T = [...s.world.tiles.values()].filter(t => t.street); let n = 0; for (const t of T) { const q = t.street!.items; for (let i = 0; i < q.n; i++) if (q.d[i * 7 + 5] <= Item.NEEM) n++; } yield;
    const A = new Float32Array(n * 4), B = new Float32Array(n * 2); n = 0;
    for (const t of T) { const { d, off, n: m } = t.street!.items; for (let i = 0, o = 0; i < m; i++, o += 7) { if (!(i & 2047)) yield; const k = d[o + 5], u = d[o + 6]; if (off[i] || k > Item.NEEM) continue; A[n * 4] = t.ox + d[o] - ox; A[n * 4 + 1] = d[o + 2]; A[n * 4 + 2] = oy - t.oy - d[o + 1]; A[n * 4 + 3] = d[o + 4] * grownTo(k, u); B[n * 2] = form(k, u); B[n++ * 2 + 1] = u; } } yield;
    if (n > this.farCap) this.grow(Math.ceil(n * 1.3)); const g = this.far.geometry, a = g.attributes.iP as THREE.InstancedBufferAttribute, b = g.attributes.iQ as THREE.InstancedBufferAttribute, p = a.array as Float32Array; p.set(A.subarray(0, n * 4)); (b.array as Float32Array).set(B.subarray(0, n * 2)); g.instanceCount = n; this.at = { ox, oy };
    if (ox !== s.ox || oy !== s.oy) { const dx = ox - s.ox, dz = s.oy - oy; for (let i = 0; i < n * 4; i += 4) { p[i] += dx; p[i + 2] += dz; } this.at = { ox: s.ox, oy: s.oy }; } sent(a, n); sent(b, n);
  }
  private readonly treeDetail = new TreeDetail();
  private place(x: number, y: number) {
    const s = this.s, w = s.world.parked, k = Math.min(1.45, .25 + s.tier.props * .00107), few = Math.min(1, s.tier.props / 560), [A, B] = [this.plants, this.things], cut = 105 * k; near.uCut.value = cut; near.uCentre.value.set(x - s.ox, s.oy - y); A.begin(); B.begin(); let glows = 0;
    const signs: number[][] = [], leaf = (type: number, lod: number, m: THREE.Matrix4, seed: number) => { const v = .88 + seed * .24, u = (seed * 7.3) % 1; /* straw, grey green, and what the picture has */ const [r, g, b] = type === SCRUB + 1 ? [3.6, 2.4, 2.7] : type === SCRUB ? seed * 3.7 % 1 < .4 ? [4.7, 2.9, 3.5] : [3.3, 2.1, 3.3] : GREY.has(type) ? GREY_TINT : [1, 1, 1]; A.add(type * 3 + lod, m, C.set(v * (.94 + u * .14) * r, v * g, v * (.9 + u * .1) * b, type <= Item.NEEM || type >= UMBRELLA ? 1 + seed : seed * .999)); };
    w.each('items', x, y, 215 * k, (t, d, o) => {
      const px = t.ox + d[o], py = t.oy + d[o + 1], r = Math.hypot(px - x, py - y), type = d[o + 5], seed = d[o + 6], h = d[o + 3], q = d[o + 4];
      if (type <= Item.NEEM) { if (r < cut) { const f = form(type, seed), z = q * grownTo(type, seed); leaf(f < 4 ? f : f - 4 + UMBRELLA, this.treeDetail.level(t, o, r / k, seed), this.mat(px, py, d[o + 2], h, 0, 0, z, z, z), seed); } return; }
      if (type < Item.BIN || type >= Item.SCRUB) { const dry = type >= Item.SCRUB; if (r > (dry ? 120 : 150) * k || seed > few || r > (dry ? 45 : 75) * k && (dry || type === Item.SHRUB || type === Item.BOUGAINVILLEA) && seed > .6) return; const lay = laid(d, o), lean = lay ? .75 * lay.k : 0, wide = q * (1 + .3 * (lay?.k ?? 0)); leaf(dry ? type - Item.SCRUB + SCRUB : type, r < 24 * k ? 0 : r < 70 * k ? 1 : 2, this.mat(px, py, d[o + 2], h, lay ? -Math.cos(lay.h - h) * lean : 0, lay ? Math.sin(lay.h - h) * lean : 0, wide, q * (1 - .65 * (lay?.k ?? 0)), wide), seed); return; }
      if (type === Item.SHOP_LIGHT) { if (r < 130 * k && glows < this.glow.instanceMatrix.count) { this.glow.setMatrixAt(glows, this.mat(px, py, d[o + 2], h, 0, 0, 1, 1, q)); (this.glow.geometry.attributes.aSeed as THREE.InstancedBufferAttribute).setXY(glows++, seed, dress[districtAt(px, py)].cool); } return; }
      const roof = onRoof(type), wall = type === Item.WALL_AC; if (r > (roof ? 210 : isAwning(type) ? 170 : type === Item.PIPES ? 90 : type >= Item.BED ? 190 : type > Item.AWNING ? 60 : 110) * k && !(wall && r < 58) || (roof || wall) && seed > few) return; const g = this.thingShape.get(type); if (!g) return;
      const district = isAwning(type) ? districtAt(px, py) : null;
      const c = district ? CLOTH[district][clothIndex(district, seed)] : type === Item.LIFT ? PAINT[Math.min(PAINT.length - 1, Math.floor(seed * PAINT.length))] : PLASTIC[(o / 7) % 2];
      // Only striped cloth gets an alpha above one in the furniture batch.
      C.set(c.r, c.g, c.b, seed % 1 + (district && seed < dress[district].stripe ? 2 : 0)); B.add(g[r < (roof ? 45 : 26) * k ? 0 : r < 100 * k ? 1 : 2], this.mat(px, py, d[o + 2], h, 0, 0, q, q, q), C);
      if (type === Item.PLANTER && r < 70 * k) leaf(bloomsAt(px, py, seed) ? Item.BOUGAINVILLEA : Item.SHRUB, r < 24 * k ? 0 : 1, this.mat(px, py, d[o + 2] + .5, h + seed * 6, 0, 0, .8, .75, .8), seed); if (type === Item.NAME_SIGN && r < 60) signs.push([r, px, py, d[o + 2], h, seed]);
    });
    // things that a crash knocked over: they are moved by wrecks.ts, their places here are written every frame
    const bar = this.thingShape.get(QUAY_RAIL), R = 230 * k; if (bar) for (const t of s.world.tiles.values()) { const d = t.street?.rail; if (!d || x < t.ox - R || y < t.oy - R || x > t.ox + 1000 + R || y > t.oy + 1000 + R) continue; C.set(1, 1, 1, .5); for (let o = 0; o < d.length; o += 5) { const X = t.ox + d[o], Y = t.oy + d[o + 1], r = Math.hypot(X - x, Y - y); if (r < R) B.add(bar[r < 60 * k ? 0 : 1], this.mat(X, Y, d[o + 2], d[o + 3], 0, 0, d[o + 4] / RAIL, 1, 1), C); } }
    for (const q of w.tipped as Tip[]) { const g = this.thingShape.get(q.type); q.slot = -1; if (!g || Math.hypot(q.t.x - x, q.t.y - y) > 150) continue; const c = PLASTIC[(q.o / 7) % 2]; C.set(c.r, c.g, c.b, q.seed % 1); q.slot = B.count; B.add(g[0], this.fall(q), C);
      // its plant goes with a planter, its name boards with a post
      if (q.type === Item.PLANTER) { q.leaf = A.count; leaf(bloomsAt(q.t.x, q.t.y, q.seed) ? Item.BOUGAINVILLEA : Item.SHRUB, 1, this.sprout(q), q.seed); }
      if (q.type === Item.NAME_SIGN) { q.board = signs.length /* distance 0: they stay first when sorted */; signs.push([0, q.t.x, q.t.y, q.t.z, q.t.h, q.seed]); } }
    A.end(); B.end(); this.glow.count = glows; sent(this.glow.instanceMatrix, glows); sent(this.glow.geometry.attributes.aSeed as THREE.BufferAttribute, glows);
    let n = 0; const size = this.bays.geometry.attributes.aSize as THREE.InstancedBufferAttribute, cap = this.bays.instanceMatrix.count; w.each('bays', x, y, 190 * k, (t, d, o) => { if (n >= cap) return; this.bays.setMatrixAt(n, this.mat(t.ox + d[o], t.oy + d[o + 1], d[o + 2], d[o + 3], d[o + 4], d[o + 5], d[o + 7], 1, d[o + 6])); size.setXYZ(n++, d[o + 6], d[o + 7], ((d[o] * 3.1 + d[o + 1]) % 1 + 1) % 1); });
    this.bays.count = n; this.bays.visible = n > 0; sent(this.bays.instanceMatrix, n); sent(size, n); this.write(signs);
  }
  /** Writes the nearest street names into the picture that the boards share. A row is distance, x, y, z, heading, name. */
  private write(l: number[][]) {
    l.sort((a, b) => a[0] - b[0]); l.length = Math.min(l.length, 12); const cell = this.boards.geometry.attributes.aCell as THREE.InstancedBufferAttribute, seen: number[] = [];
    l.forEach((q, i) => { let c = seen.indexOf(q[5]); if (c < 0) { c = seen.length; seen.push(q[5]); } this.boards.setMatrixAt(i, this.mat(q[1], q[2], q[3], q[4])); cell.setXY(i, c % 2, Math.floor(c / 2)); }); this.boards.count = l.length; this.boards.visible = l.length > 0; this.boards.instanceMatrix.needsUpdate = cell.needsUpdate = true;
    const key = seen.join(); if (key === this.written) return; this.written = key; const g = this.canvas!.getContext('2d')!; g.textAlign = 'center'; g.textBaseline = 'middle';
    seen.forEach((id, c) => { const x = c % 2 * 512, y = Math.floor(c / 2) * 160, n = this.names[id] ?? ['']; g.fillStyle = '#17427e'; g.fillRect(x, y, 512, 160); g.fillStyle = '#f4f4f0'; const put = (s: string, dy: number, px: number) => { if (!s) return; let f = px; do g.font = `600 ${f}px "Noto Sans", "Noto Sans Arabic", Arial, sans-serif`; while (g.measureText(s).width > 480 && --f > 18); g.fillText(s, x + 256, y + dy); }; put(n[1] ?? '', 50, 58); put(n[0] ?? '', 114, 50); }); (this.boards.material as THREE.MeshStandardMaterial).map!.needsUpdate = true;
  }
  /** Plants near the camera. */ get count() { return this.ready ? this.plants.count : 0; }
  /** Numbers for the performance report. */
  get stats() { return this.ready ? { plants: this.plants.count, things: this.things.count, bays: this.bays.count, trees: this.far.geometry.instanceCount } : null; }
}

/** Draco may hand out interleaved or integer data. A batch needs one plain layout. */
export function plain(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) { const n = a.count, k = a.itemSize === 4 ? 3 : a.itemSize, o = new Float32Array(n * k); for (let i = 0; i < n; i++) { o[i * k] = a.getX(i); if (k > 1) o[i * k + 1] = a.getY(i); if (k > 2) o[i * k + 2] = a.getZ(i); } return new THREE.BufferAttribute(o, k); }

/** One bay, one metre by one metre: a plate with a ramp down to the lane at the front, sloping shoulders and a wheel stop at the back. */
function bayGeometry(n: number) {
  const pos: number[] = [], nor: number[] = [], kind: number[] = [], idx: number[] = [], quad = (p: number[][], q: number[], k = 0) => { const b = pos.length / 3; for (const v of p) { pos.push(...v); nor.push(...q); kind.push(k); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }, a = -.42, L = -.15;
  quad([[a, 0, .5], [.5, 0, .5], [.5, 0, -.5], [a, 0, -.5]], [0, 1, 0]); quad([[-.5, L, .5], [a, 0, .5], [a, 0, -.5], [-.5, L, -.5]], [-.12, 1, 0]);
  // Shoulders that slope down to the ground, so a bay never ends in a step.
  const Z = .72, X = .6; quad([[-.5, -.32, Z], [X, -.32, Z], [.5, 0, .5], [a, 0, .5]], [0, .8, .6], 2); quad([[X, -.32, -Z], [-.5, -.32, -Z], [a, 0, -.5], [.5, 0, -.5]], [0, .8, -.6], 2); quad([[X, -.32, Z], [X, -.32, -Z], [.5, 0, -.5], [.5, 0, .5]], [.6, .8, 0], 2);
  const x0 = .415, x1 = .443, h = .11, z = .33; quad([[x0, h, z], [x1, h, z], [x1, h, -z], [x0, h, -z]], [0, 1, 0], 1); quad([[x0, 0, -z], [x0, 0, z], [x0, h, z], [x0, h, -z]], [-1, 0, 0], 1); quad([[x1, 0, z], [x1, 0, -z], [x1, h, -z], [x1, h, z]], [1, 0, 0], 1); quad([[x0, 0, z], [x1, 0, z], [x1, h, z], [x0, h, z]], [0, 0, 1], 1); quad([[x1, 0, -z], [x0, 0, -z], [x0, h, -z], [x1, h, -z]], [0, 0, -1], 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array(kind), 1)); g.setIndex(idx); g.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)); return g;
}
/** Both faces of a name board, matched to nameSign in pipeline/blender/street.py. */
function boardGeometry() {
  const w = .57, h = .15, y = 2.55, z = .62, x = .0215, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([x, y - h, z + w, x, y - h, z - w, x, y + h, z - w, x, y + h, z + w, -x, y - h, z - w, -x, y - h, z + w, -x, y + h, z + w, -x, y + h, z - w]), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); g.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(24), 2)); return g;
}
