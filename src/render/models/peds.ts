/** People on the pavements: 24 figures from the avatar library in three levels of detail, one material, one picture array, bones on the graphics chip. Every walker has its own step, clothes colour and height. Files: pipeline/blender/people_crowd.py */
import * as THREE from 'three';
import { unpacker } from '../ktx';
import data from '../walkers.json';
import { MAX_FALLS } from '../../core/knock';
import { joints, local, pose } from '../fallen';
import { MORE, readGaits, wayOf } from './gaits';
import { loadModelFile } from './load';

export const WALKERS = data.walkers.length, BONES = data.bones, ROWS = data.rows;
/** first row in the picture of bones, steps, length in metres (walk) or seconds */
export const CLIPS = data.clips as unknown as Record<string, [number, number, number]>;
/** The simulation adds this to the phase of a person for every metre. */ export const PER_M = 4.4;
/** Metres from the camera to the simpler figures. */
export const NEAR = 24, MIDDLE = 62; const CAP = 48;
export interface Walker { /** light of street lamps and shop windows here at night, 0 to 1 */ lit?: number; /** carries a bag from a shop */ bag?: boolean; x: number; y: number; z: number; h: number; v: number; phase: number; variant: number; /** 0 or more while the person waits at the kerb */ waitT?: number; /** fallen: the row of its own bones, see render/fallen.ts */ row?: number; doll?: Float32Array; base?: number; /** a clip other than walk: stand, look, phone, text, or drive and ride for people in and on vehicles, whose z is then the seat */ clip?: string; /** own place in render space, for people in moving things: used instead of x, y, z and h, which still say how far away the person is */ place?: THREE.Matrix4; /** out for shopping: nobody in work clothes */ shop?: boolean; /** figure 0 to 23 of walkers.json, else one is chosen */ figure?: number }

// ---- clothes ----------------------------------------------------------------------------------------------------
/** Colours for hot days. null = as in the picture. */
type Dye = number | null; type Set2 = { /** one garment from the shoulders down */ whole?: Dye[]; top?: Dye[]; low?: Dye[] };
const SHIRT: Dye[] = [null, 0xf1efe9, 0xcfdcea, 0xe9d8cc, 0xb9cbb8, 0x8ea6c4, 0xe6dfc9, 0xd9b9a7], TEE: Dye[] = [0xf0eee8, 0x9fb3bd, 0xc9b79c, 0x5d7461, 0x36475f, 0xc98d74, 0xdcd3bf, 0x8d3f3a], JEANS: Dye[] = [null, null, 0xbfae8e, 0x49525e, 0xd8cfbb, 0x26303f], SLACKS: Dye[] = [null, 0x2b3242, 0x8d8169, 0x55585e, 0xc2b597], SUIT: Dye[] = [0x2a3040, 0xb7a788, 0x6f7681, 0xd9cfbd, 0x3c3f45, 0x4b5c78], BLOUSE: Dye[] = [0xf3ede4, 0xe5b7ae, 0xa9c3c8, 0xd8c48f, 0xb9a5cb, 0xd77f6b, 0x7fa08a, null], DRESS: Dye[] = [0x7a2f3a, 0x2f4a5c, 0xc79a6b, 0x6d7f5d, 0x8d6f8f, 0xd9c7ae, 0x2a2b33];
export const WEAR: Record<string, Set2> = {
  m_a21: { whole: [null, 0xf4f2ec, 0xe9e2d2, 0xd7dbde] }, m_a19: { whole: [null, 0xf4f2ec, 0xddd2bd, 0xc9d3dc] }, m_a15: { whole: [null, 0xe8e2d3, 0xb8c4c9, 0xc9b79c, 0xa8b09c, 0x8b98a8] },
  business_m06: { top: SHIRT, low: SLACKS }, m_a11: { top: TEE, low: JEANS }, m_a16: { top: SHIRT, low: JEANS }, m_a08: { top: SHIRT, low: SLACKS }, m_a07: { top: TEE, low: JEANS }, business_m03: { whole: SUIT }, m_a17: { top: TEE, low: JEANS }, construction_m08: {}, construction_m07: {},
  f_a10: { whole: [null, null, 0x1b2030, 0x2c1f2b, 0x4a3b36, 0x23302c] }, f_a06: { whole: [null, 0x8a9a8c, 0xc4a08c, 0x5c6b86, 0xb9a5b8, 0xd3c2a2] }, f_a01: { top: BLOUSE, low: JEANS }, business_f01: { whole: SUIT }, f_a05: { top: BLOUSE, low: JEANS }, f_a17: { top: BLOUSE, low: JEANS }, f_a08: { top: BLOUSE, low: JEANS }, business_f03: { whole: SUIT }, business_f04: { whole: SUIT }, f_party_02: { whole: DRESS },
};
/** The mix of the city: how often a figure comes, and how far its skin goes from the picture towards brown, from and to. Most men on foot are South Asian, in shirt and trousers. */
const MIX: Record<string, [often: number, from: number, to: number]> = { m_a21: [2, 0, .3], m_a19: [2, 0, .3], m_a15: [2, .1, .6], m_a02: [3, .35, .85], medical_m03: [1, 0, .2], construction_m08: [1, .2, .7], m_a04: [3, 0, .4], m_a10: [3, 0, .5], m_a03: [2, .35, .8], m_a06: [1, .05, .4], wood_m01: [3, .1, .5], construction_m03: [1, 0, .2], m_a09: [2, .35, .85], f_a10: [2, 0, .25], f_a06: [2, 0, .4], f_a05: [1, .1, .45], f_party_02: [2, 0, .35], business_f01: [2, .15, .6], f_a15: [1, .1, .4], f_a03: [1, .1, .5], medical_f02: [2, .2, .6] };
const TURNS = data.walkers.flatMap((w, i) => Array<number>(MIX[w[0]]?.[0] ?? 1).fill(i)), FEW = TURNS.filter(i => i % 2), WORK = new Set(data.walkers.flatMap((w, i) => w[1].startsWith('construction') ? [i] : []));
/** Who a new passer-by is: nobody who is already close by, and no second builder within 70 m. Gives the own number of the person and the figure. */
export function choose(p: Walker, list: readonly Walker[], known: (q: Walker) => number | undefined, low: boolean, next: () => number): [s: number, figure: number] {
  const T = low ? FEW : TURNS, far = (q: Walker) => Math.hypot(q.x - p.x, q.y - p.y), crew = p.shop || list.some(q => q !== p && far(q) < 70 && WORK.has(known(q) ?? -1)), near = new Set(list.filter(q => q !== p && far(q) < 14).map(known)); let s = 0, v = 0;
  for (let k = 0; k < 12; k++) { s = part(next() * .61803); v = T[Math.floor(s * T.length)]; if (!near.has(v) && !(crew && WORK.has(v))) break; } return [s, v];
}
const SEATED = new Set(['drive', 'ride', 'sit']), HOLD = new Set(['phone', 'text']), C = new THREE.Color(), pick = <T,>(l: readonly T[], u: number) => l[Math.floor(u * l.length) % l.length], part = (u: number) => u - Math.floor(u);
/** What one passer-by wears: linear colours, red below 0 = as in the picture. s = own number of the person, 0..1. */
export function outfit(walker: number, s: number): { top: number[]; low: number[]; skin: number; tall: number } {
  const w = WEAR[data.walkers[walker][1]] ?? {}, rgb = (d: Dye | undefined) => d === null || d === undefined ? [-1, 0, 0] : C.setHex(d).toArray(), one = w.whole && rgb(pick(w.whole, part(s * 37.7)));
  return { top: one ?? rgb(w.top && pick(w.top, part(s * 37.7))), low: one ?? rgb(w.low && pick(w.low, part(s * 91.3))), skin: (([, a, b]) => a + (b - a) * part(s * 53.1))(MIX[data.walkers[walker][0]] ?? [1, 0, .3]), tall: .96 + .075 * part(s * 17.9) };
}

// ---- shader -----------------------------------------------------------------------------------------------------
const PARS = /* glsl */`attribute vec4 aB;attribute vec4 aRow;attribute vec4 aM;attribute vec4 aTop;uniform highp sampler2D uSteps;
mat3x4 bones(){int i=int(aB.x)/8*3,j=int(aB.y)/8*3;float w=aB.z/255.;ivec2 r=ivec2(aRow.xy);mat3x4 m;for(int k=0;k<3;k++)m[k]=mix(mix(texelFetch(uSteps,ivec2(j+k,r.x),0),texelFetch(uSteps,ivec2(i+k,r.x),0),w),mix(texelFetch(uSteps,ivec2(j+k,r.y),0),texelFetch(uSteps,ivec2(i+k,r.y),0),w),aRow.z);return m;}`;
const LOOK = /* glsl */`attribute vec4 aS;attribute vec4 aLow;varying vec4 vDye;varying vec3 vSkin;varying vec4 vAt;varying vec2 vLight;varying float vWarm;`;
/** 0 by day, 1 at night: the light of lamps and shop windows on people, from above and all round. */
const LAMPS = { value: 0 };
function skinned<T extends THREE.Material>(m: T, steps: THREE.Texture, pic: THREE.Texture | null): T {
  m.onBeforeCompile = s => {
    s.uniforms.uSteps = { value: steps }; if (pic) { s.uniforms.uPic = { value: pic }; s.uniforms.uLamps = LAMPS; }
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${pic ? LOOK : ''}${PARS}`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{mat3x4 bn=bones();objectNormal=normalize(vec4(objectNormal,0.)*bn);}').replace('#include <begin_vertex>', `mat3x4 bo=bones();vec3 transformed=vec4(position,1.)*bo;bool bag=aM.z>9.&&aM.z<200.;if(aM.z>200.&&mod(aTop.w,200.)<99.||bag&&aTop.w<399.)transformed=vec3(0.,.02,0.);${pic ? `{float p=floor(aB.w/32.+.5);vWarm=aRow.w;vAt=vec4(uv,mod(aTop.w,100.),p);vLight=vec2(max(aM.x*aM.x/65025.,.004),aM.y/255.);vDye=p==1.?vec4(aTop.rgb,1.):p==2.?vec4(aLow.rgb,1.):vec4(-1.,aLow.w,-1.,-1.);vec3 k=aS.rgb/255.;vSkin=k*k*4.;if(p==0.||p==7.)vSkin*=mix(vec3(.93),vec3(.66,.50,.38),aLow.w);else if(p<5.)vSkin*=.84;if(bag){float h=fract(aLow.w*7.3+aTop.x*3.1);vAt.w=8.;vDye=vec4(h<.4?vec3(.52,.36,.20):h<.62?vec3(.78,.76,.72):h<.8?vec3(.04,.12,.10):vec3(.05,.07,.16),1.);vLight.y=.8;}}` : ''}`);
    if (pic) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform highp sampler2DArray uPic;varying vec4 vDye;varying vec3 vSkin;varying vec4 vAt;varying vec2 vLight;varying float vWarm;uniform float uLamps;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.46)*vWarm*uLamps*(.36+.24*vLight.y)*(.62+.38*dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz));')
      .replace('#include <map_fragment>', /* glsl */`vec4 tx=texture(uPic,vec3(vAt.xy,floor(vAt.z+.5)));if(vAt.w>5.5&&vAt.w<6.5&&tx.a<.42)discard;vec3 cw=tx.rgb*vSkin;if(vAt.w>5.5&&vAt.w<6.5&&dot(tx.rgb,vec3(.2126,.7152,.0722))>.12+6.*vLight.x)discard;if(vAt.w>5.5&&vAt.w<6.5)cw*=mix(vec3(1.),mix(vec3(.93),vec3(.66,.50,.38),vDye.g),smoothstep(.06,.2,dot(tx.rgb,vec3(.2126,.7152,.0722))));if(vDye.r>=0.){float k=dot(tx.rgb,vec3(.2126,.7152,.0722))/vLight.x;cw=vDye.rgb*(vAt.w>7.5?1.:.84*pow(min(k,1.9),.7));}diffuseColor=vec4(cw*(.42+.58*vLight.y),1.);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vAt.w<.5||vAt.w>6.5?.66:vAt.w>2.5&&vAt.w<3.5?.5:.86;');
  };
  m.customProgramCacheKey = () => 'walker-' + (pic ? 'c' : 'd'); return m;
}

/** The scarf of this head hangs over the neck: it is cloth, so it does not take the colour that joins a bare neck to the cheeks. */
function scarf(g: THREE.BufferGeometry) { const b = g.attributes.aB as THREE.BufferAttribute, s = g.attributes.aS.clone() as THREE.BufferAttribute; for (let i = 0; i < b.count; i++) if (Math.floor(b.getW(i) / 32 + .5) === 7) s.setXYZ(i, 127, 127, 127); g.setAttribute('aS', s); }

/** Long gowns, and heads with grey hair. */
const GOWN = new Set(['m_a21', 'm_a19', 'm_a15', 'f_a10', 'f_a06']), GREY = new Set(['m_a03', 'medical_m03']);

export class Crowd {
  /** more ways to walk, once they have come */ private ways: Record<string, [number, number, number]> = {};
  readonly group = new THREE.Group(); ready = false; private bones: THREE.DataTexture | null = null; private rest: Float32Array[] = []; /** the figures are on their way */ coming = false; private lod: THREE.InstancedMesh[][] = [[], [], []]; private own = new WeakMap<object, { s: number; w: number; phase: number; still: number; go: number; clip: string; /** the way this person walks */ way: string; /** clip on show, its last row, and how far the next one has come in */ was: string; row: number; mix: number } & ReturnType<typeof outfit>>(); private m = new THREE.Matrix4(); private n = 0; private t = 0; private low = false; private from: [THREE.WebGLRenderer, boolean, string] | null = null;
  /** Where the files come from. They are loaded when the first people are near, not at the start of the game. small = pictures for phones and weak devices. */
  use(r: THREE.WebGLRenderer, small: boolean, base = './') { this.from = [r, small, base]; }
  async load() {
    if (this.ready || this.coming || !this.from) return; this.coming = true; const [r, small, base] = this.from, url = (f: string) => new URL(`${base}assets/${f}`, document.baseURI).href; this.low = small; const ktx = unpacker(r, url('textures/basis/'));
    try {
      const [g, raw, pic] = await Promise.all([loadModelFile('walkers/people'), fetch(url('models/walkers/steps.bin')).then(a => { if (!a.ok) throw new Error('steps ' + a.status); return a.arrayBuffer(); }), ktx.loadAsync(url(`models/walkers/people${small ? '_small' : ''}.ktx2`))]);
      /* the walk and the poses, then more ways to walk, then the people who have fallen */ const all = new Uint16Array(BONES.length * 12 * (ROWS + MORE + MAX_FALLS)); all.set(new Uint16Array(raw)); const steps = this.bones = new THREE.DataTexture(all, BONES.length * 3, ROWS + MORE + MAX_FALLS, THREE.RGBAFormat, THREE.HalfFloatType); steps.needsUpdate = true; pic.anisotropy = small ? 1 : 4;
      const mat = skinned(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), steps, pic), depth = skinned(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), steps, null), dyn = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(CAP * n), n).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
      for (let l = 0; l < 3; l++) for (let v = 0; v < WALKERS; v++) { const src = g.scene.getObjectByName(`walker${v}_${l}`) as THREE.Mesh; if (!src) throw new Error(`no walker ${v} ${l}`); const geo = src.geometry.clone(); if (data.walkers[v][0] === 'f_a06') scarf(geo); geo.setAttribute('aRow', dyn(4)); geo.setAttribute('aTop', dyn(4)); geo.setAttribute('aLow', dyn(4)); const o = new THREE.InstancedMesh(geo, mat, CAP); o.count = 0; o.visible = false; o.frustumCulled = false; o.castShadow = l === 0 || small && l === 1; o.receiveShadow = true; o.customDepthMaterial = depth; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(o); this.lod[l].push(o); }
      for (let v = 0; v < WALKERS; v++) this.rest[v] = joints(this.lod[0][v].geometry);
      this.ready = true; void fetch(url('models/walkers/gaits.bin')).then(a => { if (!a.ok) throw new Error('gaits ' + a.status); return a.arrayBuffer(); }).then(b => { const g = readGaits(b, ROWS); (steps.image.data as unknown as Uint16Array).set(g.rows, ROWS * BONES.length * 12); steps.needsUpdate = true; this.ways = g.clips; }).catch(e => console.warn('one way to walk for all', e));
    } finally { this.coming = false; }
  }
  /** mat gives the place of a figure in render space, where eye is the camera. */
  update(list: readonly Walker[], eye: { x: number; z: number }, mat: (x: number, y: number, z: number, h: number) => THREE.Matrix4, dt = 1 / 60, night = 0) {
    LAMPS.value = night;
    if (!this.ready) { if (list.length && this.from && !this.coming) void this.load().catch(e => { this.from = null; console.warn('walkers not used', e); }); return; }
    this.t += dt; for (const l of this.lod) for (const o of l) o.count = 0;
    for (const p of list) {
      let w = this.own.get(p); if (!w) { const [s, u] = choose(p, list, q => this.own.get(q)?.w, this.low, () => this.n++); const v = p.figure ?? u; const a = part(s * 71.7); this.own.set(p, w = { s, w: v, phase: p.phase, still: 0, go: p.clip ? 0 : 1, clip: a < .06 ? 'phone' : a < .30 ? 'text' : a < .50 ? 'look' : 'stand', way: '', was: '', row: 0, mix: 1, ...outfit(v, part(s * 7.31)) }); }
      w.still = p.phase === w.phase ? w.still + 1 : 0; w.phase = p.phase; if (p.clip && SEATED.has(p.clip)) w.go = 0; const walks = !(p.v < .1 || p.clip || w.still > 3); w.go = Math.min(1, Math.max(0, w.go + (walks ? dt : -dt) * 3.5));
      const doll = p.doll, body = data.walkers[w.w][2], m = p.place ? this.m.copy(p.place) : mat(p.x, p.y, doll ? p.base! : p.z, doll ? 0 : p.h), e = m.elements, far = Math.hypot(e[12] - eye.x, e[14] - eye.z), l = far < NEAR && !this.low ? 0 : far < (this.low ? NEAR : MIDDLE) ? 1 : 2, o = this.lod[l][w.w], i = o.count; if (i >= CAP) continue; o.count = i + 1; const [a0, an, step] = this.ways[(w.way ||= wayOf(p, GOWN.has(data.walkers[w.w][1]), GREY.has(data.walkers[w.w][0]), w.clip, part(w.s * 5.77))) + '_' + body] ?? CLIPS['walk_' + body], [b0, bn, bs] = CLIPS[`${p.clip ?? w.clip}_${body}`], ra = a0 + part(p.phase / PER_M / (step * w.tall) + w.s * 3.7) * an, rb = b0 + part(this.t / bs + w.s) * bn, now = p.clip ?? w.clip; if (w.was !== now) { w.mix = w.was && w.go < .5 ? 0 : 1; w.was = now; } if (w.mix < 1) w.mix = Math.min(1, w.mix + dt * 2.5); else w.row = Math.round(rb); for (let k = 0; k < 11; k++) if (k % 4 < 3) e[k] *= w.tall; o.setMatrixAt(i, m);
      const q = o.geometry.attributes; if (w.go <= 0 && w.mix < 1) (q.aRow as THREE.InstancedBufferAttribute).setXYZ(i, w.row, Math.round(rb), w.mix * w.mix * (3 - 2 * w.mix)); else if (w.go >= 1 || w.go <= 0) { const r = w.go >= 1 ? ra : rb, f = Math.floor(r); (q.aRow as THREE.InstancedBufferAttribute).setXYZ(i, f, f + 1, r - f); } else (q.aRow as THREE.InstancedBufferAttribute).setXYZ(i, Math.round(rb), Math.round(ra), w.go * w.go * (3 - 2 * w.go));
      if (doll) { const row = ROWS + MORE + p.row!; e[0] = 1; e[1] = e[2] = 0; e[4] = e[6] = 0; e[5] = 1; e[8] = e[9] = 0; e[10] = 1; for (let k = 0; k < 11; k++) if (k % 4 < 3) e[k] *= w.tall; o.setMatrixAt(i, m); (q.aRow as THREE.InstancedBufferAttribute).setXYZ(i, row, row, 0); pose(this.rest[w.w], local(doll, p.x, p.y, p.base!, w.tall), this.bones!.image.data as Uint16Array, row); this.bones!.needsUpdate = true; }
      (q.aRow as THREE.InstancedBufferAttribute).setW(i, p.shop ? 1 : p.lit ?? (p.place || p.clip === 'drive' ? .2 : .45)); (q.aTop as THREE.InstancedBufferAttribute).setXYZW(i, w.top[0], w.top[1], w.top[2], w.w + (l < 2 && (w.go < .75 ? HOLD.has(p.clip ?? w.clip) : this.ways.call_a && (w.way === 'call' || w.way === 'type')) ? 100 : 0) + (p.shop ? 200 : 0) + (p.bag && l < 2 ? 400 : 0)); (q.aLow as THREE.InstancedBufferAttribute).setXYZW(i, w.low[0], w.low[1], w.low[2], w.skin);
    }
    for (const l of this.lod) for (const o of l) { o.visible = o.count > 0; if (!o.count) continue; o.instanceMatrix.needsUpdate = true; for (const k of ['aRow', 'aTop', 'aLow']) o.geometry.attributes[k].needsUpdate = true; }
  }
  get count() { let tris = 0, calls = 0, people = 0; for (const l of this.lod) for (const o of l) if (o.count) { calls++; people += o.count; tris += o.count * o.geometry.index!.count / 3; } return { tris, calls, people }; }
}
