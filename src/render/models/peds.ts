/** People on the pavements. Ten walkers from people.glb in two levels of detail, one material, bones on the graphics chip: every walker has its own step. Files: pipeline/blender/people.sh */
import * as THREE from 'three';
import { loadModelFile } from './load';

export const WALKERS = 10;
/** Body of each walker, a or b, in the order of CROWD in people.py. */
const BODY = [0, 1, 0, 0, 0, 1, 0, 1, 0, 1];
export const BONES = ['hips', 'spine', 'chest', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'];
/** Rows of the picture of bones per body: one step cycle, then two ways to stand. */
const STEPS = 32, ROWS = STEPS + 3, CAP = 48;
/** Metres from the camera to the simple figures. */
export const NEAR = 26;
export interface Walker { x: number; y: number; z: number; h: number; v: number; phase: number; variant: number; /** 0 or more while the person waits at the kerb */ waitT?: number }

const PARS = /* glsl */`attribute vec4 aB;attribute float aPhase;attribute vec2 aWho;uniform highp sampler2D uWalk;varying float vSeed;
vec4 row(float r,int k){return texelFetch(uWalk,ivec2(k,int(r+.5)),0);}
mat3x4 bones(){float at=fract(aPhase/6.2831853)*${STEPS}.,a=aWho.x+floor(at),b=a+1.,f=fract(at);if(aPhase==0.){a=b=aWho.x+${STEPS}.+1.+step(.55,aWho.y);f=0.;}
int i=int(aB.x)/16*3,j=int(mod(aB.x,16.))*3;float w=aB.y/255.;mat3x4 m;for(int k=0;k<3;k++)m[k]=mix(row(a,i+k),row(b,i+k),f)*w+mix(row(a,j+k),row(b,j+k),f)*(1.-w);return m;}`;
function skinned<T extends THREE.Material>(m: T, walk: THREE.Texture, key: string, colour: boolean): T {
  m.onBeforeCompile = s => {
    s.uniforms.uWalk = { value: walk }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + (colour ? 'attribute vec4 color;varying vec4 vC;' : '') + PARS).replace('#include <begin_vertex>', `mat3x4 bo=bones();vec3 transformed=vec4(position,1.)*bo;vSeed=aWho.y;${colour ? 'vC=color;' : ''}`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{mat3x4 bn=bones();objectNormal=vec4(objectNormal,0.)*bn;}');
    if (colour) s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vC;varying float vSeed;`).replace('#include <map_fragment>', /* glsl */`vec3 cw=vC.rgb*vC.rgb;float q=fract(vSeed*7.31)*9.;vec3 ti=q<1.?vec3(1.):q<2.?vec3(.32,.52,.95):q<3.?vec3(.95,.93,.86):q<4.?vec3(.95,.36,.25):q<5.?vec3(.22,.30,.44):q<6.?vec3(.55,.72,.50):q<7.?vec3(1.05,.82,.38):q<8.?vec3(.20,.21,.24):vec3(.62,.86,.92);diffuseColor.rgb=cw*mix(vec3(1.),ti*1.25,vC.a)*(.92+.16*fract(vSeed*3.7));`);
  };
  m.customProgramCacheKey = () => 'walker-' + key; return m;
}

/** Whole bone matrices of the clips as a picture: three texels per bone, one row per moment. The figure looks along +x afterwards, like everything else in traffic. */
export function bonePicture(clips: THREE.AnimationClip[], rest: (name: string) => THREE.Vector3): THREE.DataTexture {
  const d = new Float32Array(BONES.length * 3 * ROWS * 2 * 4), m = new THREE.Matrix4(), t = new THREE.Matrix4(), turn = new THREE.Matrix4().makeRotationY(Math.PI / 2), q = new THREE.Quaternion(), p = new THREE.Vector3();
  (['a', 'b'] as const).forEach((b, bi) => BONES.forEach((n, i) => {
    const r = rest(`${n}_${b}`), write = (row: number, clip: string, k: number) => {
      const c = clips.find(x => x.name === `${clip}_${b}`)!, tr = (what: string) => c.tracks.find(x => x.name === `${n}_${b}.${what}`)!; q.fromArray(tr('quaternion').values as unknown as number[], k * 4).normalize(); p.fromArray(tr('position').values as unknown as number[], k * 3);
      m.makeRotationFromQuaternion(q).setPosition(p).multiply(t.makeTranslation(-r.x, -r.y, -r.z)).premultiply(turn); const e = m.elements, o = ((bi * ROWS + row) * BONES.length + i) * 12; for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) d[o + y * 4 + x] = e[x * 4 + y];
    };
    for (let k = 0; k <= STEPS; k++) write(k, 'walk', k); write(STEPS + 1, 'stand', 0); write(STEPS + 2, 'listen', 0);
  }));
  const x = new THREE.DataTexture(d, BONES.length * 3, ROWS * 2, THREE.RGBAFormat, THREE.FloatType); x.needsUpdate = true; return x;
}

export class Crowd {
  readonly group = new THREE.Group(); ready = false; private near: THREE.InstancedMesh[] = []; private far: THREE.InstancedMesh[] = []; private own = new WeakMap<object, { s: number; phase: number; still: number }>(); private n = 0;
  async load() {
    if (this.ready) return; const g = await loadModelFile('people'), clips = g.animations, walk = bonePicture(clips, n => g.scene.getObjectByName(n)!.position), mat = skinned(new THREE.MeshStandardMaterial({ roughness: .84 }), walk, 'c', true), depth = skinned(new THREE.MeshDepthMaterial(), walk, 'd', false);
    const make = (v: number, l: 'near' | 'far') => { const src = g.scene.getObjectByName(`walker${v}_${l}`) as THREE.Mesh; if (!src) throw new Error('no walker ' + v); const geo = src.geometry.clone(); geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1)); geo.setAttribute('aWho', new THREE.InstancedBufferAttribute(new Float32Array(CAP * 2), 2)); const o = new THREE.InstancedMesh(geo, mat, CAP); o.count = 0; o.frustumCulled = false; o.castShadow = l === 'near'; o.receiveShadow = true; o.customDepthMaterial = depth; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(o); return o; };
    for (let v = 0; v < WALKERS; v++) { this.near.push(make(v, 'near')); this.far.push(make(v, 'far')); } this.ready = true;
  }
  /** mat gives the place of a figure in render space. camX and camY are in the map frame. */
  update(list: readonly Walker[], camX: number, camY: number, mat: (x: number, y: number, z: number, h: number) => THREE.Matrix4) {
    if (!this.ready) return; const all = [this.near, this.far]; for (const l of all) for (const o of l) o.count = 0;
    for (const p of list) {
      let w = this.own.get(p); if (!w) this.own.set(p, w = { s: (this.n++ * .61803) % 1, phase: p.phase, still: 0 }); w.still = p.phase === w.phase ? w.still + 1 : 0; w.phase = p.phase; const v = p.variant % WALKERS, o = all[Math.hypot(p.x - camX, p.y - camY) < NEAR ? 0 : 1][v], i = o.count; if (i >= CAP) continue; o.count = i + 1; o.setMatrixAt(i, mat(p.x, p.y, p.z, p.h));
      const a = o.geometry.attributes; (a.aPhase as THREE.InstancedBufferAttribute).setX(i, p.v < .1 || (p.waitT ?? -1) >= 0 && w.still > 3 ? 0 : p.phase || 1e-4); (a.aWho as THREE.InstancedBufferAttribute).setXY(i, BODY[v] * ROWS, w.s);
    }
    for (const l of all) for (const o of l) { o.visible = o.count > 0; if (!o.count) continue; o.instanceMatrix.needsUpdate = true; o.geometry.attributes.aPhase.needsUpdate = o.geometry.attributes.aWho.needsUpdate = true; }
  }
  get count() { let tris = 0, calls = 0, people = 0; for (const o of [...this.near, ...this.far]) if (o.count) { calls++; people += o.count; tris += o.count * o.geometry.index!.count / 3; } return { tris, calls, people }; }
}
