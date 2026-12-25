/** The people of the story: figures that are put together from parts, move with clips, blink, speak and look at each other. Models: pipeline/blender/people.sh, notes: docs/CHARACTERS.md. */
import * as THREE from 'three';
import { beat } from './outings/lights';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import type { CastMember, Look, Pose, Who } from '../game/story/types';

type V = [number, number, number]; type Body = 'a' | 'b';
/** Colours behind the numbers of a Look, the same as in src/ui/story/Face.tsx. */
export const SKIN = [0xf0c9a4, 0xdfae82, 0xc98f62, 0xad7348, 0x8a5634, 0x653c26], HAIR = [0x17181b, 0x3a2619, 0x6e3a22, 0x8d8f90], CLOTH = [0xeef0ea, 0x147078, 0x24406e, 0xa8452f, 0xd39a2d, 0x5d6b3c];
const HAIRS = ['crop', 'side', 'curly', 'long', 'bun'] as const;
/** Colour, then roughness, fuzz at the edges, strength of the weave, diagonal weave. */
type Fabric = 'cotton' | 'knit' | 'denim' | 'wool' | 'silk' | 'leather' | 'rubber' | 'vest';
const FABRIC: Record<Fabric, V | [number, number, number, number]> = { cotton: [.86, .10, .5], knit: [.95, .22, .8], denim: [.88, .10, 1, 1], wool: [.9, .22, .35, .5], silk: [.6, .16, .2], leather: [.42, 0, 0], rubber: [.55, 0, 0], vest: [.8, .1, .3] };

export interface Person {
  body: Body; skin: number; hair: string | null; hairColour: number; brow?: number; stubble?: number; beard?: boolean; stache?: boolean; glasses?: boolean;
  /** mesh, colour, fabric, name of the picture if it is not the mesh */ wear: [string, number, Fabric][]; /** shape of the face, -1..1 */ face?: Partial<Record<'wide' | 'long' | 'nose' | 'heavy', number>>; tall?: number; arms?: boolean;
}
const WHITE = 0xe9e9e4, INK = 0x1b1d22, KHAKI = 0x9b8a6c, GREY = 0x4b5058, BROWN = 0x3a2417, BLACK = 0x15161a;
/** Clothes of the six outfits. */
function outfit(n: number, c: number, b: Body): [string, number, Fabric][] {
  switch (n) {
    case 1: return [['tee', c, 'knit'], ['jeans', 0x2c4468, 'denim'], ['sneaker', WHITE, 'leather']];
    case 2: return [['polo', c, 'knit'], ['trousers', KHAKI, 'cotton'], ['sneaker', 0x6e7276, 'leather']];
    case 3: return [['kurta', c, b === 'a' ? 'cotton' : 'silk'], ['trousers', c === CLOTH[0] ? 0xd9d4c6 : WHITE, 'cotton'], ['formal', 0x5b3a22, 'leather']];
    case 4: return [['bib_shirt', 0xf4f5f0, 'cotton'], ['blazer', c === CLOTH[0] ? 0xd8d2c2 : c, 'wool'], ['trousers', c === CLOTH[2] ? 0x1d2a44 : GREY, 'wool'], ['formal', BROWN, 'leather']];
    case 5: return [['hoodie', c, 'knit'], ['jeans', 0x22262e, 'denim'], ['sneaker', WHITE, 'leather']];
    default: return [['shirt', c, 'cotton'], ['trousers', c === CLOTH[2] ? 0x9a9284 : 0x2b3140, 'wool'], ['formal', BROWN, 'leather']];
  }
}
/** A person from the numbers of the character screen. */
export function fromLook(l: Look): Person {
  const c = CLOTH[l.colour] ?? CLOTH[1], wrap = l.hair === 5, w = outfit(l.outfit, c, l.body); if (wrap) w.push([l.body === 'a' ? 'turban' : 'scarf', c, l.body === 'a' ? 'cotton' : 'silk']);
  return { body: l.body, skin: SKIN[l.skin] ?? SKIN[3], hair: wrap ? null : HAIRS[l.hair as 0] ?? 'crop', hairColour: HAIR[l.hairColour] ?? HAIR[0], stubble: l.beard ? 1 : l.body === 'a' ? .25 : 0, beard: l.beard === 2 && l.body === 'a', stache: l.beard > 0 && l.body === 'a', glasses: l.glasses, wear: w, arms: l.outfit === 1 || l.outfit === 2 };
}
const L = (o: Partial<Look>): Look => ({ body: 'a', skin: 3, hair: 1, hairColour: 0, beard: 0, outfit: 0, colour: 1, glasses: false, ...o });
/** The people with a name. Their clothes match the portraits of the interface. No real person, company or authority. */
export const NAMED: Record<Exclude<Who, 'hero' | 'system'>, () => Person> = {
  friend: () => ({ ...fromLook(L({ beard: 2 })), wear: [['bib_tee', 0xf4f5f0, 'knit'], ['over', CLOTH[4], 'cotton'], ['jeans', 0x2c4468, 'denim'], ['sneaker', WHITE, 'leather']], face: { wide: .5, heavy: .35 }, tall: 1.01 }),
  hr: () => ({ ...fromLook(L({ body: 'b', skin: 2, hair: 3, hairColour: 1, outfit: 4, colour: 2 })), face: { long: .35, nose: -.4 } }),
  agent: () => ({ ...fromLook(L({ skin: 1, hairColour: 1, beard: 1, outfit: 4, colour: 5 })), face: { long: .5, nose: .6, wide: -.4 }, tall: 1.03 }),
  instructor: () => ({ ...fromLook(L({ body: 'b', skin: 2, hair: 5, outfit: 4, colour: 1, glasses: true })), wear: [['bib_shirt', 0xf4f5f0, 'cotton'], ['blazer', CLOTH[1], 'wool'], ['trousers', INK, 'wool'], ['formal', BLACK, 'leather'], ['scarf', 0xd9c39a, 'silk']], face: { wide: .5, heavy: .3 }, tall: 1.01 }),
  examiner: () => ({ ...fromLook(L({ hair: 0, hairColour: 3 })), brow: 0x9a9d9c, stache: true, stubble: .3, wear: [['shirt', 0x1d3142, 'cotton'], ['trousers', 0x17232f, 'wool'], ['formal', BLACK, 'leather'], ['cap', 0x1d3142, 'cotton']], face: { heavy: 1, wide: .6, nose: .7 }, tall: .99 }),
  clerk: () => ({ ...fromLook(L({ body: 'b', skin: 1, hair: 4, colour: 0 })), face: { long: -.4, nose: -.2, wide: -.2 }, tall: .98 }),
  driver: () => ({ ...fromLook(L({ skin: 4, hair: 0, outfit: 2 })), stache: true, stubble: .6, arms: false, wear: [['shirt', 0xcfd9cf, 'cotton'], ['trousers', INK, 'cotton'], ['formal', BLACK, 'leather']], face: { heavy: .6, nose: .4 }, tall: .97 }),
  family: () => ({ ...fromLook(L({ body: 'b', skin: 3, hair: 4, hairColour: 3, outfit: 3, colour: 3 })), brow: 0x4a4744, wear: [['kurta', CLOTH[3], 'silk'], ['trousers', 0xe6d9bd, 'cotton'], ['drape', CLOTH[4], 'silk'], ['formal', 0x6b4427, 'leather']], face: { heavy: .9, wide: .3, long: -.3 }, tall: .96 }),
  flatmate: () => ({ ...fromLook(L({ skin: 1, hair: 2, outfit: 1, colour: 1 })), face: { wide: .4, long: -.3, nose: -.3 }, tall: .97 }),
  guide: () => ({ ...fromLook(L({ skin: 2, hair: 0, beard: 2, outfit: 2, colour: 5 })), face: { long: .3, nose: .4 }, tall: 1.02 }),
};
const rng = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Poses of an evening out: nobody comes in work clothes. */
const OUT: Pose[] = ['dance1', 'dance2', 'dance3', 'dance4', 'dj', 'bar', 'floor', 'floortalk', 'cup', 'photo', 'lounge'];
/** A passer-by. The same seed gives the same person. */
export function fromSeed(seed: number, pose: Pose = 'stand'): Person {
  const out = OUT.includes(pose), party = out && pose !== 'floor' && pose !== 'floortalk' && pose !== 'cup';
  const r = rng(seed * 7919 + 13), pick = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)], n = () => r() * 2 - 1, k = r(), face = { wide: n(), long: n() * .8, nose: n(), heavy: r() < .4 ? r() : 0 }, tall = 1 + n() * .035;
  const skin = pick(SKIN), dark = r() < .86 ? pick([HAIR[0], HAIR[0], 0x241a16]) : HAIR[3];
  if (k < .17 && pose !== 'cheer' && !party) return { body: 'a', skin: SKIN[2 + Math.floor(r() * 2)], hair: null, hairColour: HAIR[0], stubble: 1, beard: true, stache: true, wear: [['kandura', 0xf2f1ec, 'cotton'], ['ghutra', 0xf2f1ec, 'cotton'], ['agal', 0x101114, 'wool'], ['trousers', WHITE, 'cotton'], ['formal', 0x6b4427, 'leather']], face, tall };
  if (k < .31 && !party) return { body: 'b', skin: SKIN[1 + Math.floor(r() * 3)], hair: null, hairColour: HAIR[0], wear: [['kandura', 0x1a1a1f, 'silk'], ['scarf', 0x1a1a1f, 'silk'], ['trousers', BLACK, 'cotton'], ['formal', BLACK, 'leather']], face, tall };
  if (k < .43 && pose !== 'luggage' && !out) { const c = pick([0x2e5f96, 0x3a6ea5, 0x55606a]); return { body: 'a', skin: SKIN[3 + Math.floor(r() * 3)], hair: 'crop', hairColour: HAIR[0], stubble: r(), stache: r() < .5, wear: [['shirt', c, 'cotton'], ['trousers', c, 'cotton'], ['vest', r() < .5 ? 0xd8e31d : 0xf26a1b, 'vest'], ['helmet', pick([0xf2c21b, 0xf0f0ec, 0x2a66b0]), 'rubber'], ['formal', 0x4a3524, 'leather']], face, tall }; }
  const body = r() < .55 ? 'a' : 'b', o = pick(pose === 'luggage' ? [1, 5, 2] : [0, 0, 1, 1, 2, 4, 5, 3]), c = pick([...CLOTH, 0x7d97b5, 0x9c4f63, 0xb7b9b4, 0x3d4b45]);
  return { body, skin, hair: body === 'a' ? pick(['crop', 'crop', 'side', 'side', 'curly']) : pick(['long', 'long', 'bun', 'curly']), hairColour: r() < .12 && skin === SKIN[0] ? HAIR[2] : dark, stubble: body === 'a' ? r() : 0, beard: body === 'a' && r() < .25, stache: body === 'a' && r() < .4, glasses: r() < .22, wear: outfit(o, c, body), arms: o === 1 || o === 2, face, tall };
}

// ---- files ------------------------------------------------------------------------------------------------------
interface Rig { names: string[]; parent: number[]; at: THREE.Vector3[]; inverse: THREE.Matrix4[]; clips: Map<string, THREE.AnimationClip> }
interface Bank { geo: Map<string, THREE.BufferGeometry>; names: Map<string, string[]>; tex: Map<string, { map: THREE.Texture | null; normal: THREE.Texture | null }>; rig: Record<Body, Rig> }
let bank: Promise<Bank> | null = null;
const url = (f: string) => new URL(`${(import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './'}${f}`, document.baseURI).href;
/** KTX2Loader wants to know which packed formats the graphics chip reads. A context for a moment answers that without the renderer of the game. */
function chip() { const c = document.createElement('canvas').getContext('webgl2'), has = (n: string) => !!c?.getExtension(n); const r = { isWebGLRenderer: true, extensions: { has, get: (n: string) => c?.getExtension(n) } }; return { r: r as unknown as THREE.WebGLRenderer, end: () => c?.getExtension('WEBGL_lose_context')?.loseContext() }; }
async function open(): Promise<Bank> {
  const c = chip(), ktx = new KTX2Loader().setTranscoderPath(url('assets/textures/basis/')).setWorkerLimit(2).detectSupport(c.r); c.end();
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx).loadAsync(url('assets/models/cast.glb')); ktx.dispose();
  const geo: Bank['geo'] = new Map(), names: Bank['names'] = new Map(), tex: Bank['tex'] = new Map(), rig = {} as Bank['rig'];
  g.scene.traverse(o => { const m = o as THREE.SkinnedMesh; if (!m.isMesh) return; geo.set(o.name, m.geometry); if (m.morphTargetDictionary) names.set(o.name, Object.keys(m.morphTargetDictionary)); const q = m.material as THREE.MeshStandardMaterial; if (!tex.has(q.name)) tex.set(q.name, { map: q.map, normal: q.normalMap }); if (q.map) q.map.anisotropy = 4; });
  for (const b of ['a', 'b'] as const) { const s = (g.scene.getObjectByName(`head_${b}_0`) as THREE.SkinnedMesh).skeleton, n = s.bones.map(x => x.name); rig[b] = { names: n.map(x => x.slice(0, -2)), parent: s.bones.map(x => n.indexOf(x.parent?.name ?? '')), at: s.bones.map(x => x.position.clone()), inverse: s.boneInverses, clips: new Map(g.animations.filter(a => a.name.endsWith('_' + b)).map(a => [a.name.slice(0, -2), a])) }; }
  return { geo, names, tex, rig };
}

// ---- materials --------------------------------------------------------------------------------------------------
/** Light of a street lamp near the scene, so that faces stay readable at night. */
const lamp = { uKey: { value: new THREE.Color(0, 0, 0) }, uKeyDir: { value: new THREE.Vector3(0, 1, 0) } };
const mats = new Map<string, THREE.MeshStandardMaterial>();
interface Patch { vert?: string; frag?: string; map?: string; light?: string; normal?: string; rough?: string; wrap?: string; u?: Record<string, { value: unknown }> }
function patch(m: THREE.MeshStandardMaterial, key: string, p: Patch) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, lamp, p.u); const put = (from: string, to: string) => { s.fragmentShader = s.fragmentShader.replace(from, to); };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 _x;varying vec4 vX;varying vec3 vRest;${p.vert?.split('@')[0] ?? ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvX=_x;vRest=position;${p.vert?.split('@')[1] ?? ''}`);
    put('#include <common>', `#include <common>\nuniform vec3 uKey,uKeyDir;varying vec4 vX;varying vec3 vRest;\nfloat h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n${p.frag ?? ''}`);
    if (p.map) put('#include <map_fragment>', p.map); if (p.rough) put('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + p.rough); if (p.normal) put('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n' + p.normal);
    put('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', 'vec4 nq=texture2D(normalMap,vNormalMapUv);vec3 mapN=vec3(nq.r,nq.a,0.)*2.-1.;mapN.z=sqrt(max(0.,1.-dot(mapN.xy,mapN.xy)));'));
    if (p.wrap) put('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(/(float dotNL = saturate\( dot\( geometryNormal, directLight\.direction \) \);\s*vec3 irradiance = dotNL \* directLight\.color;)/, `$1\nvec3 wrapped = saturate( ( dot( geometryNormal, directLight.direction ) + ${p.wrap} ) / ( 1. + ${p.wrap} ) ) * directLight.color;`).replace(/(reflectedLight\.directDiffuse \+= )irradiance/, '$1wrapped'));
    put('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n{IncidentLight kl;kl.color=uKey;kl.direction=normalize((viewMatrix*vec4(uKeyDir,0.)).xyz);kl.visible=true;RE_Direct(kl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}');
    put('#include <aomap_fragment>', `float ao=vX.x;reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular*=ao*ao;reflectedLight.directDiffuse*=mix(.72,1.,ao);${p.light ?? ''}`);
  };
  m.customProgramCacheKey = () => 'cast-' + key; return m;
}
const col = (h: number) => ({ value: new THREE.Color(h) });
function cached(key: string, make: () => THREE.MeshStandardMaterial) { let m = mats.get(key); if (!m) { m = make(); m.name = 'cast ' + key; mats.set(key, m); } return m; }
/** Light scatters in skin: it reaches round the edge of the shadow, red most. */
const SCATTER = 'vec3(.34,.13,.07)';
function skinMat(b: Bank, tex: string, tone: number, hair: number, brow: number, stubble: number) {
  const face = tex !== 'arm'; return cached(`skin ${tex} ${tone} ${hair} ${brow} ${stubble.toFixed(1)}`, () => {
    const t = b.tex.get(tex)!, m = new THREE.MeshStandardMaterial({ color: tone, roughness: .5, map: t.map, normalMap: t.normal, normalScale: new THREE.Vector2(.9, -.9) });
    return patch(m, face ? 'face' : 'hand', { wrap: SCATTER, u: { uHair: col(hair), uBrow: col(brow), uStub: { value: stubble } }, frag: 'uniform vec3 uHair,uBrow;uniform float uStub;',
      map: face ? `vec4 tx=texture2D(map,vMapUv);diffuseColor.rgb*=tx.rgb*1.4;vec2 sp=vMapUv*360.;vec2 sc=floor(sp);float sd=smoothstep(.42,.1,length(fract(sp)-.3-.4*vec2(h2(sc),h2(sc+7.)))),sf=smoothstep(1.4,.5,fwidth(sp.x));float sb=vX.y*uStub;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.60,.63,.70)+uHair*.08,sb*.62);diffuseColor.rgb=mix(diffuseColor.rgb,uHair,sb*mix(.12,sd*.55,sf));diffuseColor.rgb=mix(diffuseColor.rgb,uBrow,tx.a*.9);` : 'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.12,.94,.9)+vec3(.05,.03,.03),vX.y*.7);',
      rough: face ? 'roughnessFactor=mix(roughnessFactor,.36,smoothstep(.12,.3,tx.r-tx.g)*.8);roughnessFactor+=.12*sb+.2*tx.a;' : 'roughnessFactor=mix(roughnessFactor,.28,vX.y);' });
  });
}
function clothMat(b: Bank, tex: string, colour: number, f: Fabric) {
  return cached(`cloth ${tex} ${colour} ${f}`, () => {
    const t = b.tex.get(tex), [rough, fuzz, weave, twill = 0] = FABRIC[f] as [number, number, number, number?], m = new THREE.MeshStandardMaterial({ roughness: rough, normalMap: t?.normal ?? null, normalScale: new THREE.Vector2(1, -1), side: THREE.DoubleSide });
    return patch(m, 'cloth' + (f === 'vest' ? 'vest' : f === 'denim' ? 'denim' : '') + (t?.normal ? '' : ' plain'), { u: { uCol: col(colour), uFab: { value: new THREE.Vector4(fuzz, weave, twill, 0) } }, vert: 'attribute vec4 color;varying vec4 vC;varying vec2 vU;@vC=color;vU=uv;', frag: 'uniform vec3 uCol;uniform vec4 uFab;varying vec4 vC;varying vec2 vU;',
      map: `vec2 wp=vU*(${f === 'denim' ? '620.' : '760.'});float wf=smoothstep(.55,.2,max(fwidth(wp.x),fwidth(wp.y))),wv=mix(sin(wp.x*6.283)*sin(wp.y*6.283),sin((wp.x+wp.y)*6.283),uFab.z);vec3 cb=mix(vC.rgb,uCol*vC.rgb,vC.a);cb*=1.+wv*wf*.16*uFab.y;float mt=h2(floor(vU*300.))*.5+h2(floor(vU*90.))*.5-.5;cb*=1.+mt*.05*uFab.y;`
        + (f === 'denim' ? 'float wn=smoothstep(.55,1.,vX.x)*(.5+.5*sin(vU.x*41.)*sin(vU.y*37.));cb=mix(cb,cb*1.35+vec3(.02,.03,.045),wn*.5)*(1.+mt*.22);' : '') + (f === 'vest' ? 'float by=vRest.y*2.,bd=max(step(abs(by-1.02),.026),step(abs(by-1.17),.026));bd=max(bd,step(abs(abs(vRest.x*2.)-.115),.024)*step(1.17,by));cb=mix(cb,vec3(.62,.64,.66),bd);' : '') + 'diffuseColor.rgb=cb;',
      light: 'float nv=saturate(dot(normal,normalize(vViewPosition)));reflectedLight.indirectDiffuse*=1.+uFab.x*2.*pow(1.-nv,3.);reflectedLight.directDiffuse*=1.+uFab.x*1.5*pow(1.-nv,3.);' });
  });
}
/** 1 while the target has several samples per pixel. Without them hair needs a hard edge. */
const SOFT = { value: 1 }, soften = (r: THREE.WebGLRenderer) => { const t = r.getRenderTarget(); SOFT.value = t ? +(t.samples > 0) : +!!r.getContextAttributes()?.antialias; };
function hairMat(b: Bank, tex: 'hair' | 'dots', colour: number) {
  return cached(`${tex} ${colour}`, () => {
    const m = new THREE.MeshStandardMaterial({ roughness: tex === 'hair' ? .46 : .75, side: tex === 'hair' ? THREE.DoubleSide : THREE.FrontSide, map: b.tex.get(tex)!.map, alphaToCoverage: true, color: 0xffffff, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); /* edges are cut by coverage, the picture stays opaque */ if (tex === 'dots') m.map!.wrapS = m.map!.wrapT = THREE.RepeatWrapping;
    return patch(m, tex, { u: { uCol: col(colour), uSoft: SOFT }, frag: 'uniform vec3 uCol;uniform float uSoft;', normal: 'normal=normalize(vNormal);',
      map: tex === 'hair' ? 'vec4 tx=texture2D(map,vMapUv);vec2 ts=vMapUv*512.;float lv=max(0.,.5*log2(max(dot(dFdx(ts),dFdx(ts)),dot(dFdy(ts),dFdy(ts))))),ca=tx.a*(1.+lv*.28);if(vX.y>.01){ca=saturate((ca-vX.y)/max(fwidth(ca),.0001)+.5);if(ca<mix(.5,.02,uSoft))discard;diffuseColor.a=ca;}diffuseColor.rgb=uCol*(.55+tx.r*1.35)*mix(.45,1.,vX.x);'
        : '/* bigger dots further away, so that hair stays hair */vec2 du=vMapUv*16.;float fw=max(fwidth(du.x),fwidth(du.y))*128.,dk=exp2(-clamp(ceil(log2(max(fw,.01))),0.,4.));vec4 tx=textureGrad(map,du*dk,dFdx(du)*dk,dFdy(du)*dk);float ca=mix(smoothstep(-.12,.12,tx.a-vX.y+.30),saturate(1.5-vX.y*2.4),smoothstep(1.,2.5,fw*dk));if(ca<mix(.5,.02,uSoft))discard;diffuseColor.a=ca;diffuseColor.rgb=uCol*(.6+tx.r*.9)*mix(.45,1.1,vX.x);',
      light: 'vec3 dT=normalize(dFdx(vViewPosition)*dFdy(vMapUv.x)-dFdy(vViewPosition)*dFdx(vMapUv.x)+1e-6),vD=normalize(vViewPosition);\n#if NUM_DIR_LIGHTS > 0\nvec3 hL=normalize(directionalLights[0].direction+vD);float th=dot(dT,hL)+(tx.r-.5)*.25;reflectedLight.directSpecular*=.35;reflectedLight.directSpecular+=reflectedLight.directDiffuse*(pow(max(0.,1.-th*th),40.)*1.6+pow(max(0.,1.-(th+.12)*(th+.12)),12.)*.5)+uCol*0.;\n#endif\nreflectedLight.indirectSpecular*=.6;' });
  });
}
const eyeMat = (b: Bank) => cached('eye', () => patch(new THREE.MeshStandardMaterial({ roughness: .07, map: b.tex.get('iris')!.map }), 'eye', { light: 'float lid=mix(.34,1.,smoothstep(.0215,.004,vRest.y+.6*abs(vRest.x)*0.));reflectedLight.indirectDiffuse*=lid;reflectedLight.directDiffuse*=lid;' }));
const teethMat = () => cached('teeth', () => patch(new THREE.MeshStandardMaterial({ color: 0xe6ddcb, roughness: .3 }), 'teeth', { light: 'reflectedLight.directDiffuse*=ao*.6;reflectedLight.directSpecular*=.4;' }));
const plain = (c: number, rough = .5, metal = 0, glow = 0) => cached(`plain ${c} ${rough} ${metal} ${glow}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, emissive: glow ? c : 0, emissiveIntensity: glow }));
const lens = () => cached('lens', () => new THREE.MeshStandardMaterial({ color: 0x9fb4b8, roughness: .04, transparent: true, opacity: .14, depthWrite: false }));

// ---- things in the hand -----------------------------------------------------------------------------------------
const boxes = new Map<string, THREE.BufferGeometry>();
function block(w: number, h: number, d: number, r: number, m: THREE.Material, x = 0, y = 0, z = 0) { const k = [w, h, d, r].join(); let g = boxes.get(k); if (!g) boxes.set(k, g = new RoundedBoxGeometry(w, h, d, 2, r)); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; }
const turned = (p: [number, number][], m: THREE.Material) => { const k = 't' + p.join(); let g = boxes.get(k); if (!g) boxes.set(k, g = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), 24)); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
const all = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...o); return g; };
const PROPS: Record<string, () => THREE.Group> = {
  phone: () => all(block(.0085, .152, .073, .004, plain(0x16181c, .3)), block(.001, .142, .066, .0004, plain(0x6f8fa0, .15, 0, .35), .0045)),
  clipboard: () => all(block(.005, .315, .23, .002, plain(0x5a3d26, .6)), block(.003, .29, .208, .001, plain(0xf3f2ec, .85), .004, -.006), block(.012, .022, .085, .003, plain(0xb9bdc1, .3, .9), .006, .146), ...[0, 1, 2, 3, 4, 5].map(i => block(.001, .004, i % 3 === 2 ? .1 : .16, .0004, plain(0x8a9094, .9), .0062, .1 - i * .034, i % 3 === 2 ? .03 : 0))),
  glass: () => all(turned([[0, -.045], [.026, -.045], [.034, .055], [.031, .055], [.025, -.036], [0, -.036]], plain(0xc9dbe2, .06, .1)), turned([[0, -.035], [.0245, -.035], [.0285, .028], [0, .028]], plain(0xe0801e, .15))),
  finjan: () => all(turned([[0, -.02], [.013, -.02], [.028, .024], [.026, .024], [.012, -.014], [0, -.014]], plain(0xece6d8, .2))),
  pot: () => all(turned([[0, -.10], [.058, -.10], [.074, -.075], [.050, -.01], [.032, .02], [.052, .062], [.038, .078], [.012, .11], [.001, .135]], plain(0xb98f46, .24, 1)), ...[[.055, .035, .045, .03], [.085, .045, .04, .022], [.115, .038, .035, .014]].map(([z, y, l, w]) => block(w, .018, l, .006, plain(0xb98f46, .24, 1), 0, y, z))),
  pen: () => all(block(.007, .135, .007, .003, plain(0x1d3f78, .35))),
  luggage: () => all(block(.27, .60, .42, .045, plain(0x24506a, .42), 0, .38, 0), ...[-.12, -.04, .04, .12].map(z => block(.284, .52, .018, .006, plain(0x1c3f54, .5), 0, .38, z)), ...[-.1, .1].map(z => block(.012, .30, .014, .004, plain(0xb9bdc1, .3, .9), -.05, .78, z)), block(.026, .026, .235, .011, plain(0x17181b, .6), -.05, .925, 0), ...[-.1, .1].flatMap(x => [-.16, .16].map(z => block(.03, .06, .05, .014, plain(0x17181b, .7), x, .034, z)))),
  chair: () => all(block(.46, .035, .44, .014, plain(0xa9784a, .6), 0, .452, -.02), block(.44, .20, .022, .01, plain(0xa9784a, .6), 0, .80, -.25), ...[-.2, .2].flatMap(x => [block(.024, .45, .024, .008, plain(0x2a2d31, .5, .6), x, .225, .17), block(.024, .90, .024, .008, plain(0x2a2d31, .5, .6), x, .45, -.235)])),
};

// ---- one person --------------------------------------------------------------------------------------------------
const q0 = new THREE.Quaternion(), e0 = new THREE.Euler(0, 0, 0, 'YXZ'), v0 = new THREE.Vector3(), HANDY = 22 * Math.PI / 180;
const TILE = .5, clamp = THREE.MathUtils.clamp, ease = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
/** Clip per pose, and how much the head follows what goes on: 1 = freely. */
const FREE: Partial<Record<Pose, number>> = { floor: .8, floortalk: .9, cup: .4, pour: .15, bar: .7, lounge: .5, stand: 1, talk: 1, listen: 1, phone: .5, text: .12, wave: 1, walk: .3, sit: .9, clipboard: .55, handshake: 1, luggage: 1, cheer: .5 };
/** A hand that goes to a place, for example onto a scanner. Vectors in the space of the parent, y up. fingers = where they point, palm = where the palm looks. */
export interface Grip { to: THREE.Vector3; fingers: THREE.Vector3; palm: THREE.Vector3 }
const m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D3 = new THREE.Vector3(), E3 = new THREE.Vector3(), H3 = new THREE.Vector3();
/** Turn that takes the axes x = fingers, y = palm of a hand into the world. */
const frameOf = (f: THREE.Vector3, p: THREE.Vector3, out: THREE.Matrix4) => { const x = f.clone().normalize(), z = x.clone().cross(p).normalize(); return out.makeBasis(x, z.clone().cross(x), z); };
export class Figure {
  readonly root = new THREE.Group(); pose: Pose = 'stand'; /** where to look, in render space */ readonly look = new THREE.Vector3(); looks = false; speaks = false; readonly height: number;
  private bones: Record<string, THREE.Bone> = {}; private mixer: THREE.AnimationMixer; private act: THREE.AnimationAction | null = null; private clip = ''; private near: THREE.Object3D[] = []; private far: THREE.Object3D[] = []; private skel: THREE.Skeleton; private base: [THREE.Object3D, THREE.Quaternion][] = []; private morphs: { m: THREE.Mesh; i: Record<string, number> }[] = []; private props: { name: string; o: THREE.Object3D }[] = [];
  private t: number; private blinkAt = 1; private yaw = 0; private pitch = 0; private eyeY = 0; private eyeP = 0; private dart = [0, 0, 0]; private say = 0; private syl = [0, .5, .5]; private open = 0; private round = 0; private smile = 0; private brow = 0; private rnd: () => number; private level = -1;
  constructor(private b: Bank, readonly who: Who | 'extra', readonly p: Person, seed = 1) {
    this.rnd = rng(seed * 31 + 7); this.t = this.rnd() * 20; const R = b.rig[p.body], B = R.names.map((n, i) => { const o = new THREE.Bone(); o.name = `${n}_${p.body}`; o.position.copy(R.at[i]); this.bones[n] = o; return o; }); B.forEach((o, i) => { if (R.parent[i] >= 0) B[R.parent[i]].add(o); else this.root.add(o); });
    this.skel = new THREE.Skeleton(B, R.inverse); this.mixer = new THREE.AnimationMixer(this.root); this.root.scale.setScalar(p.tall ?? 1); this.height = (p.body === 'a' ? 1.636 : 1.522) * (p.tall ?? 1); for (const n of ['neck', 'head', 'eyeL', 'eyeR']) this.base.push([this.bones[n], new THREE.Quaternion()]);
    const wide = p.wear.map(w => w[0]), hat = wide.some(w => ['turban', 'scarf', 'ghutra', 'cap', 'helmet'].includes(w)), brow = p.brow ?? p.hairColour, skin = skinMat(b, 'face_' + p.body, p.skin, p.hairColour, brow, p.stubble ?? 0), hands = skinMat(b, 'arm', p.skin, p.hairColour, brow, 0);
    this.part('head', skin); this.part('hand', hands); if (p.arms) this.part('arm', hands);
    for (const [n, c, f] of p.wear) this.part(n, clothMat(b, ({ polo: 'tee', vest: 'tee', bib_tee: 'tee', bib_shirt: 'shirt' } as Record<string, string>)[n] ?? n, c, f));
    if (p.hair && !(hat && !wide.includes('cap'))) this.part(wide.includes('cap') ? 'crop' : p.hair, hairMat(b, p.hair === 'crop' || wide.includes('cap') ? 'dots' : 'hair', p.hairColour)); if (wide.includes('cap')) for (const l of [this.near, this.far]) l[l.length - 1].scale.multiplyScalar(.972); if (p.beard) this.part('beard', hairMat(b, 'dots', p.hairColour)); if (p.stache) this.part('stache', hairMat(b, 'dots', p.hairColour));
    this.part('eye', eyeMat(b), 'eyeL'); this.part('eye', eyeMat(b), 'eyeR'); for (const s of [1, -1]) { this.part('lash_' + p.body, hairMat(b, 'hair', 0x0c0b0b), 'head', false); this.near[this.near.length - 1].scale.x *= s; } this.part('teeth', teethMat(), 'head', false); if (p.glasses) { this.part('glasses', plain(0x1c1d20, .3), 'head', false); this.part('lens', lens(), 'head', false); }
    for (const [k, v] of Object.entries(p.face ?? {})) this.shape(k, v); this.setLevel(0); this.play('stand', 0); this.mixer.update(this.t);
  }
  /** Adds a mesh in both levels: skinned if the file has one for this body, else on the head. */
  private part(n: string, mat: THREE.Material, bone = 'head', both = true) {
    for (const l of both ? [0, 1] : [0]) {
      const own = this.b.geo.get(`${n}_${this.p.body}_${l}`), name = own ? `${n}_${this.p.body}_${l}` : `${n}_${l}`, g = own ?? this.b.geo.get(name); if (!g) { if (!l) console.warn('[cast] no mesh', n); continue; }
      let o: THREE.Mesh; if (own) { const s = new THREE.SkinnedMesh(g, mat); s.bind(this.skel, new THREE.Matrix4()); o = s; this.root.add(s); }
      else { o = new THREE.Mesh(g, mat); o.scale.setScalar(TILE); this.bones[bone].add(o); if (bone === 'head') { const h = this.b.rig[this.p.body], i = h.names.indexOf('head'); o.position.copy(SEAT[this.p.body]).sub(rest(h, i)); } }
      const d = this.b.names.get(name); if (d) { o.morphTargetInfluences = d.map(() => 0); this.morphs.push({ m: o, i: Object.fromEntries(d.map((k, i) => [k, i])) }); }
      const thin = ['lash_a', 'lash_b', 'teeth', 'lens', 'eye'].includes(n); o.frustumCulled = false; o.castShadow = !thin; o.receiveShadow = !thin || n === 'eye' || n === 'teeth'; if (mat.alphaToCoverage) o.onBeforeRender = soften; (l ? this.far : this.near).push(o);
    }
  }
  private shape(k: string, v: number) { for (const { m, i } of this.morphs) if (k in i) m.morphTargetInfluences![i[k]] = v; }
  /** 0 = all details, 1 = for a figure in the distance. */
  setLevel(l: 0 | 1) { if (l === this.level) return; this.level = l; for (const o of this.near) o.visible = !l; for (const o of this.far) o.visible = !!l; }
  private play(c: string, fade = .4) { if (c === this.clip) return; const a = this.b.rig[this.p.body].clips.get(c); if (!a) return; this.clip = c; const n = this.mixer.clipAction(a); n.reset(); n.time = c === 'handshake' || c === 'wave' ? 0 : this.rnd() * a.duration; this.lag = /^(dance|dj)/.test(c) ? Math.floor(this.rnd() * 4) : -1; n.setEffectiveWeight(1).setEffectiveTimeScale(c === 'walk' || this.lag >= 0 ? 1 : .94 + this.rnd() * .12).play(); if (this.act) this.act.crossFadeTo(n, fade, false); this.act = n; }
  /** Plays a clip by its name, without a chair or a phone, until the next setPose. at = seconds to start from, speed for dances that follow a beat. */
  motion(name: string, fade = .3, at?: number, speed = 1) { for (const q of this.props) q.o.removeFromParent(); this.props = []; this.fixed = true; this.play(name, fade); if (at !== undefined && this.act) { this.act.time = at % this.act.getClip().duration; this.act.setEffectiveTimeScale(speed); } } private fixed = false;
  /** Puts a thing into a hand or on another bone. */
  hang(bone: string, o: THREE.Object3D) { this.bones[bone].add(o); return o; }
  setPose(p: Pose, chair = true) { this.pose = p; this.fixed = false; const want = ({ phone: ['phone'], text: ['phone'], clipboard: ['clipboard', 'pen'], luggage: ['luggage'], sit: chair ? ['chair'] : [], bar: ['glass'], cup: ['finjan'], pour: ['pot', 'finjan'], photo: ['phone'] } as Partial<Record<Pose, string[]>>)[p] ?? []; for (const q of this.props) q.o.removeFromParent(); this.props = want.map(name => ({ name, o: this.hold(name, p) })); this.clipFor(); }
  /** Seconds behind the first dancer, whole bars. -1 = this clip has no beat */ private lag = -1;
  private clipFor() { if (this.fixed) return; const p = this.pose; this.play(p === 'talk' || p === 'stand' || p === 'listen' ? (this.speaks ? 'talk' : p === 'talk' ? 'stand' : p) : p); }
  private hold(name: string, p: Pose) {
    const o = PROPS[name](), g = new THREE.Group(), b = this.p.body === 'a' ? 1 : .9; g.add(o);
    if (name === 'chair') { this.root.add(g); g.scale.setScalar(1 / (this.p.tall ?? 1)); return g; } if (name === 'luggage') { this.root.add(g); g.position.set(-.292 * b, 0, .02); g.scale.setScalar(b * .97); return g; }
    const left = name === 'clipboard' || name === 'pot', s = left ? -1 : 1; this.bones[left ? 'handL' : 'handR'].add(g); g.rotation.z = left ? HANDY : -HANDY; g.scale.setScalar(b);
    if (name === 'glass' || name === 'finjan' || name === 'pot') { o.position.set(s * .040, -.085, name === 'pot' ? .02 : 0); o.rotation.x = s * Math.PI / 2; if (name === 'pot') { o.rotation.set(-Math.PI / 2 - .35, 0, 0); o.position.set(-.075, -.10, .03); } } else if (name === 'phone') { o.position.set(s * .030, -.082, .008); o.rotation.set(p === 'phone' ? -.35 : -.5, p === 'phone' ? Math.PI : 0, 0); } else if (name === 'pen') { o.position.set(.028, -.082, .045); o.rotation.set(1.05, 0, .55); } else { o.position.set(-.024, -.115, .04); o.rotation.set(1.25, Math.PI, 0); }
    return g;
  }
  /** World place of the eyes, in the space of the parent. */
  eyeAt(o: THREE.Vector3) { return this.bones.head.getWorldPosition(o).add(v0.set(0, .064, 0)); }
  update(dt: number, still = false) {
    this.t += dt; if (this.speaks !== this.spoke) { this.spoke = this.speaks; this.clipFor(); } for (const [o, q] of this.base) o.quaternion.copy(q); if (this.lag >= 0 && this.act) this.act.time = (beat.t + this.lag + 99 * this.act.getClip().duration - dt) % this.act.getClip().duration; this.mixer.update(dt); for (const [o, q] of this.base) q.copy(o.quaternion); if (still) return;
    // look at the target with neck, head and eyes
    let y = 0, p = 0; if (this.looks) { this.root.updateWorldMatrix(true, false); this.bones.head.getWorldPosition(v0); const s = v0.y + .07; v0.copy(this.look).sub(v0); const up = this.look.y - s; const a = this.root.getWorldQuaternion(q0).invert(); v0.y = 0; v0.applyQuaternion(a); const d = Math.hypot(v0.x, v0.z); y = Math.atan2(v0.x, v0.z); p = -Math.atan2(up, Math.max(.3, d)); if (Math.abs(y) > 2.2) y = p = 0; }
    const f = (FREE[this.pose] ?? 0); const wy = clamp(y, -1.1, 1.1) * f, wp = clamp(p, -.4, .4) * f; this.yaw = ease(this.yaw, wy, 4.5, dt); this.pitch = ease(this.pitch, wp, 4.5, dt);
    this.turn('neck', this.yaw * .38, this.pitch * .4); this.turn('head', this.yaw * .5, this.pitch * .55 + (this.speaks ? Math.sin(this.t * 2.3) * .025 + this.open * .03 : 0));
    const D = this.dart; if ((D[0] -= dt) < 0) { D[0] = .5 + this.rnd() * 2.2; D[1] = (this.rnd() - .5) * (this.rnd() < .2 ? .5 : .1); D[2] = (this.rnd() - .5) * .08; }
    let ey = 0, ep = 0; if (this.looks && f > .2 && y) { this.bones.head.updateWorldMatrix(true, false); this.bones.head.worldToLocal(v0.copy(this.look)); v0.y -= .064; v0.z -= .08; ey = Math.atan2(v0.x, Math.max(.05, v0.z)); ep = -Math.atan2(v0.y, Math.max(.3, Math.hypot(v0.x, v0.z))); }
    this.eyeY = ease(this.eyeY, clamp(ey + D[1], -.5, .5), 28, dt); this.eyeP = ease(this.eyeP, clamp(ep + D[2] + (this.pose === 'text' ? .28 : 0), -.3, .4), 28, dt); for (const n of ['eyeL', 'eyeR']) this.bones[n].quaternion.setFromEuler(e0.set(this.eyeP, this.eyeY, 0));
    this.grab('L', dt); this.grab('R', dt);
    // blink, mouth, brows
    this.blinkAt -= dt; if (this.blinkAt < -.17) this.blinkAt = this.rnd() < .12 ? .12 : 1.6 + this.rnd() * 3.8; const u = this.blinkAt < 0 ? 1 - Math.abs(-this.blinkAt / .085 - 1) : 0, lid = clamp(u * 1.3, 0, 1); this.shape('blink', Math.max(lid, clamp(this.eyeP * 1.1, 0, .4)));
    const S = this.syl; if (this.speaks) { this.say += dt * (4.4 + S[1] * 2.6); if (this.say > 1) { this.say %= 1; const gap = this.rnd() < .13; S[0] = gap ? 0 : .35 + this.rnd() * .65; S[1] = this.rnd(); S[2] = this.rnd(); } } else S[0] = 0;
    const w = this.speaks ? Math.sin(Math.PI * this.say) ** .7 * S[0] : 0; this.open = ease(this.open, w * .62, 26, dt); this.round = ease(this.round, this.speaks && S[2] > .62 ? .75 * w : 0, 18, dt); this.smile = ease(this.smile, this.pose === 'cheer' ? .95 : this.pose === 'wave' || this.pose === 'handshake' ? .7 : this.speaks ? .16 + (S[2] < .35 ? .22 * w : 0) : .14, 6, dt); this.brow = ease(this.brow, this.pose === 'cheer' ? .8 : this.speaks && S[1] > .8 ? .75 : .05, 7, dt);
    this.shape('open', this.pose === 'cheer' ? Math.max(this.open, .45) : this.open); this.shape('round', this.round); this.shape('smile', this.smile); this.shape('brow', this.brow);
  }
  private spoke = false;
  private grips: Partial<Record<'L' | 'R', { g: Grip; k: number; want: number }>> = {};
  /** Moves a hand to a place and keeps it there. null lets it go. */
  reach(side: 'L' | 'R', g: Grip | null) { const o = this.grips[side]; if (g) this.grips[side] = { g, k: o?.k ?? 0, want: 1 }; else if (o) o.want = 0; }
  /** Two bones and a wrist: the elbow stays on its side, the hand turns as the grip says. */
  private grab(side: 'L' | 'R', dt: number) {
    const o = this.grips[side]; if (!o) return; o.k = o.want > o.k ? Math.min(1, o.k + dt * 1.25) : Math.max(0, o.k - dt * 1.4); if (!o.k) { delete this.grips[side]; return; } const u = o.k * o.k * (3 - 2 * o.k), { ['arm' + side]: a, ['fore' + side]: f, ['twist' + side]: t, ['hand' + side]: h } = this.bones;
    this.root.updateWorldMatrix(true, true); a.getWorldPosition(A); f.getWorldPosition(B); h.getWorldPosition(C); D3.copy(C).lerp(o.g.to, u); if (u < 1) D3.y += Math.sin(u * Math.PI) * .05; const l1 = A.distanceTo(B), l2 = B.distanceTo(C); E3.copy(D3).sub(A); let d = E3.length(); E3.divideScalar(d); d = Math.min(d, (l1 + l2) * .995); D3.copy(A).addScaledVector(E3, d);
    // elbow: on the circle around the line from shoulder to hand, down and a little outside
    H3.set(side === 'L' ? .55 : -.55, -1, -.25).applyQuaternion(this.root.getWorldQuaternion(q0)); H3.addScaledVector(E3, -H3.dot(E3)).normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), r = Math.sqrt(Math.max(0, l1 * l1 - x * x)), el = A.clone().addScaledVector(E3, x).addScaledVector(H3, r); q3.setFromUnitVectors(B.clone().sub(A).normalize(), el.clone().sub(A).normalize()); a.getWorldQuaternion(q1).premultiply(q3); a.quaternion.copy(a.parent!.getWorldQuaternion(q2).invert().multiply(q1));
    a.updateWorldMatrix(false, true); h.getWorldPosition(C); f.getWorldPosition(B); q3.setFromUnitVectors(C.sub(B).normalize(), D3.clone().sub(B).normalize()); f.getWorldQuaternion(q1).premultiply(q3); f.quaternion.copy(f.parent!.getWorldQuaternion(q2).invert().multiply(q1)); f.updateWorldMatrix(false, true);
    // wrist: the forearm bone takes a part of the roll, so the skin does not wring
    const s = side === 'L' ? 1 : -1, c0 = Math.cos(HANDY), s0 = Math.sin(HANDY), rest = frameOf(new THREE.Vector3(s * s0, -c0, 0), new THREE.Vector3(-s * c0, -s0, 0), m0).invert(), want = q3.setFromRotationMatrix(frameOf(o.g.fingers, o.g.palm, m1).multiply(rest)).clone(); t.quaternion.identity(); t.updateWorldMatrix(false, true); const loc = t.getWorldQuaternion(q1).invert().multiply(want), ax = h.position.clone().normalize(), p = ax.dot(v0.set(loc.x, loc.y, loc.z)), roll = 2 * Math.atan2(p, loc.w), rr = Math.atan2(Math.sin(roll), Math.cos(roll)); t.quaternion.setFromAxisAngle(ax, rr * .6 * u); h.quaternion.slerp(q2.copy(t.quaternion).invert().multiply(loc), u);
  }
  private turn(b: string, y: number, p: number) { this.bones[b].quaternion.premultiply(q0.setFromEuler(e0.set(p, y, 0))); }
  dispose() { this.root.removeFromParent(); this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root); this.skel.dispose(); }
}
/** Place between the eyes of a figure at rest. */
const SEAT: Record<Body, THREE.Vector3> = { a: new THREE.Vector3(0, 1.636, .086), b: new THREE.Vector3(0, 1.522, .079) };
function rest(r: Rig, i: number) { const o = new THREE.Vector3(); for (; i >= 0; i = r.parent[i]) o.add(r.at[i]); return o; }

// ---- the scene ---------------------------------------------------------------------------------------------------
interface Placed { f: Figure; m: CastMember; r: number; a: number; turn: number }
export class Cast {
  private bank: Bank | null = null; private list: Placed[] = []; private loose: Figure[] = []; private at = { x: 0, y: 0, z: 0, h: 0 }; private t = 0; private other: Who | null = null; private lastSpoke: Who | null = null; private eye: V = [0, 0, 0]; private key = '';
  constructor(readonly parent: THREE.Object3D, readonly place: (x: number, y: number, z: number, out: THREE.Vector3) => void) {}
  async load() { this.bank = await (bank ??= open().catch(e => { bank = null; throw e; })); }
  set(members: CastMember[], spot: { x: number; y: number; z: number; h: number }, look: Look) {
    if (!this.bank) return; const key = JSON.stringify([members, spot]), same = key === this.key; if (!same) this.clear(); this.key = key; this.at = { ...spot };
    if (same) { this.list = this.list.map(q => { if (q.m.who !== 'hero') return q; q.f.dispose(); return this.add(q.m, look); }); return; } this.list = members.map(m => this.add(m, look)); this.update(0, null, 0);
  }
  private add(m: CastMember, look: Look): Placed { const p = m.who === 'hero' || m.who === 'system' ? fromLook(look) : m.who === 'extra' ? fromSeed(m.seed ?? 1, m.pose) : NAMED[m.who](), f = new Figure(this.bank!, m.who, p, (m.seed ?? 0) * 3 + m.who.length * 11 + (m.who.charCodeAt(0) || 1)); f.setPose(m.pose, !this.seats); this.parent.add(f.root); return { f, m, r: m.right, a: m.ahead, turn: m.turn * Math.PI / 180 }; }
  /** Adds clips from another file to the skeletons, see src/render/outings/clips.ts. */
  addClips(c: Record<Body, Map<string, THREE.AnimationClip>>) { if (this.bank) for (const b of ['a', 'b'] as const) for (const [k, v] of c[b]) this.bank.rig[b].clips.set(k, v); }
  /** A single person outside a scene. The caller moves it, calls update() and dispose() of the figure. */
  person(p: Person, seed = 1, who: Who | 'extra' = 'extra'): Figure { if (!this.bank) throw new Error('load() first'); const f = new Figure(this.bank, who, p, seed); this.parent.add(f.root); return f; }
  /** The light on faces at night, in render space. */
  faces(dir: THREE.Vector3, colour: THREE.Color) { lamp.uKeyDir.value.copy(dir).normalize(); lamp.uKey.value.copy(colour); }
  pose(who: Who, pose: Pose) { for (const q of this.list) if (q.m.who === who) q.f.setPose(pose, !this.seats); }
  /** A person takes another place and pose, for example sits down. */ go(who: Who, right: number, ahead: number, turn: number, pose: Pose) { for (const q of this.list) if (q.m.who === who) { q.m = { ...q.m, right, ahead, turn, pose }; q.r = right; q.a = ahead; q.turn = turn * Math.PI / 180; q.f.setPose(pose, !this.seats); } }
  /** true = the place has real seats, so nobody brings a chair */ seats = false;
  /** Tells the people where the camera is, in map coordinates. */ watch(eye: V) { this.eye = eye; }
  /** A hand of a person goes to a place, in render space. null lets it go. */ reach(who: Who, side: 'L' | 'R', g: Grip | null) { for (const q of this.list) if (q.m.who === who) q.f.reach(side, g); }
  private stares = new Map<string, THREE.Vector3>(); /** A person looks at a place, in render space, for example into a lens. null = at people again. */ stare(who: Who, at: THREE.Vector3 | null) { if (at) this.stares.set(who, at); else this.stares.delete(who); }
  /** Place between the eyes of a person, in render space. */ head(who: Who, out: THREE.Vector3) { const q = this.list.find(k => k.m.who === who); if (!q) return false; q.f.eyeAt(out); return true; }
  /** A person for the character screen. update() of this class moves it. */
  figure(look: Look): THREE.Object3D { if (!this.bank) throw new Error('load() first'); const f = new Figure(this.bank, 'hero', fromLook(look), 5); this.loose.push(f); f.root.userData.dispose = () => { f.dispose(); this.loose = this.loose.filter(q => q !== f); }; return f.root; }
  /** Map place of a point beside the spot. */
  private map(r: number, a: number, z: number): V { const { x, y, z: g, h } = this.at, c = Math.cos(h), s = Math.sin(h); return [x + c * a + s * r, y + s * a - c * r, g + z]; }
  private night = 0;
  update(dt: number, speaking: Who | null, night: number) {
    this.t += dt; this.night = night; if (speaking && speaking !== this.lastSpoke) { this.other = this.lastSpoke; this.lastSpoke = speaking; } const main = this.list.filter(q => q.m.who !== 'extra'), talker = main.find(q => q.m.who === speaking);
    for (const q of this.list) {
      let a = q.a, r = q.r, t = q.turn; if (q.m.pose === 'walk') { const u = (this.t * 1.3 + 6) % 36, d = (u < 18 ? u : 36 - u) - 6; a += Math.cos(t) * d; r -= Math.sin(t) * d; t += Math.PI * (u < 1.4 ? 1 - u / 1.4 : u < 18 ? 0 : u < 19.4 ? (u - 18) / 1.4 : 1); }
      const p = this.map(r, a, 0), o = q.f.root; this.place(p[0], p[1], p[2], o.position); o.rotation.y = this.at.h + t + Math.PI / 2; const far = Math.hypot(p[0] - this.eye[0], p[1] - this.eye[1]); q.f.setLevel(q.m.who === 'extra' && far > 4.5 ? 1 : 0);
      // the speaker looks at the one who spoke before, all others at the speaker
      const to = q === talker ? main.find(k => k !== q && k.m.who === this.other) ?? main.find(k => k !== q) : q.m.who === 'extra' ? undefined : talker ?? main.find(k => k !== q); q.f.speaks = q === talker; q.f.looks = !!to || (main.length === 1 && q === main[0]); if (to) to.f.eyeAt(q.f.look); else if (q.f.looks) { this.place(this.eye[0], this.eye[1], this.eye[2], q.f.look); }
      const g = this.stares.get(q.m.who); if (g) { q.f.looks = true; q.f.look.copy(g); } q.f.update(dt);
    }
    for (const f of this.loose) f.update(dt); const c = this.at, dx = this.eye[0] - c.x, dy = this.eye[1] - c.y, n = Math.hypot(dx, dy) || 1; lamp.uKeyDir.value.set(dx / n * .7 - dy / n * .35, .85, -(dy / n) * .7 - dx / n * .35).normalize(); lamp.uKey.value.setRGB(1, .78, .54).multiplyScalar(night * LAMP);
  }
  /** Eye and aim of the camera. It stays over the pavement or the road and never goes to the side of the buildings, which is on the right. */
  shot(kind: 'wide' | 'two' | 'close', who?: Who): { eye: V; aim: V } {
    const main = this.list.filter(q => q.m.who !== 'extra'), me = main.find(q => q.m.who === who) ?? main[0]; let e: V, aim: V;
    const block = (r: number, a: number, r2: number, a2: number, skip?: Placed) => { let c = 0; for (const q of this.list) { if (q === skip) continue; const dr = r2 - r, da = a2 - a, l = dr * dr + da * da, u = clamp(((q.r - r) * dr + (q.a - a) * da) / l, 0, 1), d = Math.hypot(q.r - r - dr * u, q.a - a - da * u); c += Math.max(0, .42 - d) * 9 + Math.max(0, .7 - Math.hypot(q.r - r, q.a - a)) * 8; } return c; };
    const side = (r: number) => Math.max(0, r - 1.1) * 9 + Math.max(0, -r - 2.7) * 6;
    if (!me) { e = this.map(-1.5, -5, 1.6); aim = this.map(0, 0, 1.2); }
    else if (kind === 'wide') {
      const cr = main.reduce((s, q) => s + q.r, 0) / main.length, ca = main.reduce((s, q) => s + q.a, 0) / main.length, ext = Math.max(...main.map(q => Math.hypot(q.r - cr, q.a - ca))), D = 3.9 + ext * 1.5; let best = 1e9, br = 0, ba = 0;
      for (const s of [-1, 1]) for (const g of [.42, .28, .6, .14]) { const r = cr - Math.sin(g) * D, a = ca + s * Math.cos(g) * D, c = side(r) + main.reduce((k, q) => k + block(r, a, q.r, q.a, q), 0) + Math.abs(g - .42) + (s > 0 ? .3 : 0); if (c < best) { best = c; br = r; ba = a; } } e = this.map(br, ba, 1.55); aim = this.map(cr, ca, 1.12);
    } else {
      const z = me.m.pose === 'sit' ? 1.19 : me.f.height, close = kind === 'close', solo = main.length === 1; let best = 1e9, br = 0, ba = 0;
      for (const k of close ? [1, .85, .72] : [1, .85]) for (const s of [1, -1]) for (const g of close ? [.5, .7, .32, .95] : [.42, .3, .6, .85]) { const D = (close ? 1.75 : solo ? 4.4 : 2.9) * k, t = me.turn + s * g, r = me.r - Math.sin(t) * D, a = me.a + Math.cos(t) * D, c = side(r) + block(r, a, me.r, me.a, me) * (close ? 1 : .5) + Math.abs(g - .5) + (1 - k) * 2; if (c < best) { best = c; br = r; ba = a; } }
      e = this.map(br, ba, z + (close ? .02 : -.05)); aim = this.map(me.r - Math.sin(me.turn) * .05, me.a + Math.cos(me.turn) * .05, close ? z - .13 : solo ? .92 : z - .36);
    }
    this.eye = e; return { eye: e, aim };
  }
  clear() { for (const q of this.list) q.f.dispose(); this.list = []; this.stares.clear(); this.key = ''; this.other = this.lastSpoke = null; }
  dispose() { this.clear(); for (const f of this.loose) f.dispose(); this.loose = []; for (const m of mats.values()) m.dispose(); mats.clear(); for (const g of boxes.values()) g.dispose(); boxes.clear(); if (this.bank) { for (const g of this.bank.geo.values()) g.dispose(); for (const t of this.bank.tex.values()) { t.map?.dispose(); t.normal?.dispose(); } } this.bank = null; bank = null; }
  /** For tests: triangles and draw calls of what stands in the scene. */
  count() { let tris = 0, calls = 0; for (const q of [...this.list.map(k => k.f), ...this.loose]) q.root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && m.visible) { calls++; tris += (m.geometry.index?.count ?? 0) / 3; } }); return { tris, calls, people: this.list.length + this.loose.length, night: this.night }; }
}
const LAMP = 1.1;
