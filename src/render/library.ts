import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface Lods { near: THREE.BufferGeometry; mid?: THREE.BufferGeometry; far: THREE.BufferGeometry }
export type PropKey = 'palm' | 'lamp' | 'lampShort' | 'signal' | 'busStop';
export interface Library { peds: THREE.BufferGeometry[]; pedMat: THREE.Material; props: Record<PropKey, Lods>; propMat: THREE.Material; signalLamps: { y: number; x: number; z: number }[]; landmark?: (id: string) => Promise<THREE.Object3D>; night: { value: number }[]; source: 'glb' | 'code' }

const box = (l: number, h: number, w: number, x: number, y: number, z = 0) => new THREE.BoxGeometry(l, h, w).translate(x, y, z);
/** Colour, part id and roughness/metalness on each vertex, so one draw call covers one kind. */
const paint = (g: THREE.BufferGeometry, c: number, part = 0, glow = 0, r = .7, m = 0) => { const n = g.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1)); g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1)); const o = new Float32Array(n * 2); for (let i = 0; i < n; i++) { o[i * 2] = r; o[i * 2 + 1] = m; } g.setAttribute('aORM', new THREE.BufferAttribute(o, 2)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const merge = (l: THREE.BufferGeometry[]) => mergeGeometries(l)!;

export function propMat(glow: { value: number }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'dd-prop';
  m.onBeforeCompile = s => { s.uniforms.uGlow = glow; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; attribute float aState; varying float vGlow; varying float vState;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow=aGlow; vState=aState;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; varying float vState; uniform float uGlow;').replace('#include <emissivemap_fragment>', 'float G=floor(vGlow+.5), S=floor(vState+.5); if(G==1.) totalEmissiveRadiance+=vec3(1.,.82,.58)*uGlow*7.; if(G==2.&&S==1.) totalEmissiveRadiance+=vec3(1.,.03,.02)*7.; if(G==3.&&S==2.) totalEmissiveRadiance+=vec3(1.,.5,.02)*7.; if(G==4.&&S==3.) totalEmissiveRadiance+=vec3(.05,1.,.45)*5.;'); }; return m;
}
function palm(): Lods { const g: THREE.BufferGeometry[] = [paint(new THREE.CylinderGeometry(.17, .24, 7, 7, 3).translate(0, 3.5, 0), 0x77624a)]; for (let i = 0; i < 14; i++) { const f = new THREE.PlaneGeometry(3.1, .55, 5, 1).translate(1.55, 0, 0), p = f.attributes.position; for (let q = 0; q < p.count; q++) { const x = p.getX(q), u = x / 3.1; p.setY(q, 1.0 * u - 2.1 * u * u * (i % 2 ? 1 : .6)); p.setZ(q, p.getZ(q) + (p.getY(q) * 0) + (q > 5 ? .28 : -.28) * (1 - u * .8)); } f.computeVertexNormals(); g.push(paint(f.rotateY(i * 2.4).translate(0, 7, 0), i % 3 ? 0x56692f : 0x47592a)); } const far = merge([paint(new THREE.CylinderGeometry(.18, .22, 7, 4).translate(0, 3.5, 0), 0x77624a), paint(new THREE.ConeGeometry(2.6, 1.5, 6, 1, true).translate(0, 7, 0), 0x4d6030)]); return { near: merge(g), far }; }
function lamp(h: number): Lods { const n = merge([paint(new THREE.CylinderGeometry(.06, .11, h, 6).translate(0, h / 2, 0), 0x8f979c, 0, 0, .5, .6), paint(box(h * .2, .07, .07, h * .1, h), 0x8f979c), paint(box(.75, .09, .3, h * .22, h), 0xb9bfc2), paint(box(.6, .03, .24, h * .22, h - .06), 0xfff2d8, 0, 1)]); return { near: n, far: n }; }
const HEAD = [1, 2, 3].map(i => ({ y: 6.35 - i * .38, x: -.22, z: 0 }));
function signal(): Lods { const g = [paint(new THREE.CylinderGeometry(.09, .12, 6.2, 8).translate(0, 3.1, 0), 0x3b4146), paint(box(.12, .12, 4.4, 0, 6.05, -2.2), 0x3b4146)]; const head = (y: number, z: number) => { g.push(paint(box(.24, 1.25, .46, -.08, y, z), 0x14171a)); [2, 3, 4].forEach((k, i) => g.push(paint(new THREE.CircleGeometry(.15, 14).rotateY(-Math.PI / 2).translate(-.21, y + .39 - i * .39, z), k === 2 ? 0x4a0d0b : k === 3 ? 0x4a340a : 0x0a4022, 0, k))); }; head(5.6, -4.2); head(3.2, 0); const n = merge(g); return { near: n, far: n }; }
function ped(v: number) { const c = [0xf4f2ec, 0x17181a, 0x38506b, 0xe8a21c][v], g = [paint(v < 2 ? new THREE.CylinderGeometry(.17, .27, 1.42, 9).translate(0, .75, 0) : new THREE.CylinderGeometry(.2, .17, .7, 8).translate(0, 1.15, 0), c), paint(new THREE.SphereGeometry(.12, 9, 7).translate(0, 1.62, 0), 0x9a6b4b), paint(new THREE.SphereGeometry(.135, 9, 5, 0, 6.3, 0, 1.7).translate(-.01, 1.64, 0), v === 0 ? 0xffffff : v === 1 ? 0x17181a : v === 2 ? 0x1d1510 : 0xffd21f)]; if (v > 1) for (const z of [-.09, .09]) g.push(paint(box(.15, .82, .13, 0, .41, z), 0x262b33)); return merge(g); }
function shelter(): Lods { const n = merge([paint(box(4.2, .12, 1.9, 0, 2.6), 0xd8dadb), paint(box(4.2, 2.3, .06, 0, 1.4, .85), 0x9fc3cf), paint(box(3.2, .08, .45, 0, .5, .5), 0x6d5a45), paint(box(.1, 2.6, .1, -2, 1.3, .8), 0x70777b), paint(box(.1, 2.6, .1, 2, 1.3, .8), 0x70777b)]); return { near: n, far: n }; }

/** Simple shapes built in code. The Blender library replaces them when it loads. */
export function codeLibrary(): Library {
  const glow = { value: 0 };
  const pm = propMat(glow); return { peds: [0, 1, 2, 3].map(ped), pedMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), props: { palm: palm(), lamp: lamp(10), lampShort: lamp(6), signal: signal(), busStop: shelter() }, propMat: pm, signalLamps: HEAD, night: [glow], source: 'code' };
}
