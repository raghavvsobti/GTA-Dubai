/** Skin, hair, eyes and cloth of the people in src/render/cast.ts, and the store of their pictures: small ones come with the model file, large ones follow for who stands near. */
import * as THREE from 'three';
import { STRAND } from './castStrands';
import { EYE_CLEAR, EYE_LIGHT, EYE_WHITE, FUZZ, HASH, PORE_BUMP, PORES, rich, SKIN_LIGHT } from './castFine';

/** Threads that show when the camera is close. */
export type Weave = 'poplin' | 'jersey' | 'denim' | 'twill' | 'grain';
const PER: Record<Weave, number> = { poplin: .42, jersey: .36, denim: .30, twill: .36, grain: .30 };

// ---- pictures ---------------------------------------------------------------------------------------------------
interface Loader { loadAsync(url: string): Promise<THREE.Texture>; dispose(): void }
type Use = (t: THREE.Texture) => void;
interface Pic { small?: THREE.Texture; big?: THREE.Texture; size: number; asked: number; users: Set<Use>; holds: number }
const blank = (r: number, g: number, b: number, a: number) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; }, FLAT = blank(128, 128, 128, 128), PLAIN = blank(255, 255, 255, 255);
/** Pictures by name. A material gets the small one at once. hold() asks for a large one, and all users change to it when it has come. */
export class Pictures {
  private all = new Map<string, Pic>(); private gone = false; /** files on their way */ busy = 0;
  constructor(private loader: Loader | null = null, private url: (name: string, size: number) => string = () => '', private aniso = 4) {}
  private of(n: string) { let p = this.all.get(n); if (!p) this.all.set(n, p = { size: 0, asked: 0, users: new Set(), holds: 0 }); return p; }
  private now(n: string) { const p = this.of(n); return p.big ?? p.small ?? (n.endsWith('_c') ? PLAIN : FLAT); }
  private dress(t: THREE.Texture, n: string) { t.anisotropy = this.aniso; t.name = n; if (n.startsWith('weave')) t.wrapS = t.wrapT = THREE.RepeatWrapping; else if (n.endsWith('_c')) t.colorSpace = THREE.SRGBColorSpace; return t; }
  add(n: string, t: THREE.Texture) { const p = this.of(n); if (p.small) { if (p.small !== t) t.dispose(); return; } p.small = this.dress(t, n); if (!p.big) for (const f of p.users) f(t); }
  use(n: string, f: Use) { this.of(n).users.add(f); f(this.now(n)); const end = () => { this.all.get(n)?.users.delete(f); }; making?.push(end); return end; }
  /** The file that brought the picture is gone, and nobody shows it. */
  drop(n: string) { const p = this.all.get(n); if (!p || p.holds || p.users.size) return; p.asked = 0; p.small?.dispose(); p.big?.dispose(); this.all.delete(n); } /** pictures in the memory */ get count() { let c = 0; for (const p of this.all.values()) c += +!!p.small + +!!p.big; return c; }
  /** Somebody near wears this. Call the result when the person leaves. */
  hold(n: string, size: number) {
    const p = this.of(n); p.holds++; if (this.loader && size > p.asked) { p.asked = size; this.busy++; this.loader.loadAsync(this.url(n, size)).then(t => { if (this.gone || p.asked !== size) return t.dispose(); const old = p.big; p.big = this.dress(t, n); p.size = size; for (const f of p.users) f(t); old?.dispose(); }).catch(() => console.warn('[cast] no large picture', n, size)).finally(() => this.busy--); }
    let done = false; return () => { if (!done) { done = true; p.holds--; } };
  }
  /** Large pictures that nobody near wears any more leave the memory. */
  sweep() { for (const p of this.all.values()) if (!p.holds && p.asked) { p.asked = p.size = 0; const b = p.big; p.big = undefined; if (b) { for (const f of p.users) f(p.small ?? PLAIN); b.dispose(); } } }
  dispose() { this.gone = true; for (const p of this.all.values()) { p.small?.dispose(); p.big?.dispose(); } this.all.clear(); this.loader?.dispose(); }
}

// ---- patches ----------------------------------------------------------------------------------------------------
/** Light of a street lamp near the scene, so that faces stay readable at night. */
export const lamp = { uKey: { value: new THREE.Color(0, 0, 0) }, uKeyDir: { value: new THREE.Vector3(0, 1, 0) }, /** light on the outline, so that dark clothes stand out from dark walls */ uRim: { value: new THREE.Color(0, 0, 0) } };
const mats = new Map<string, THREE.Material>();
/** What a new material uses, to let go of it. */ let making: (() => void)[] | null = null; const ends = new WeakMap<THREE.Material, (() => void)[]>();
interface Patch { vert?: string; frag?: string; map?: string; light?: string; rough?: string; detail?: string; /** how far light reaches round the edge of the shadow */ wrap?: string; ao?: string; /** light of the sun that reaches a covered place */ shade?: number; /** strands take the light of the round head, not that of each flat strip */ round?: number; u?: Record<string, { value: unknown }> }
function patch<M extends THREE.MeshStandardMaterial>(m: M, key: string, p: Patch): M {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, lamp, p.u); const put = (from: string, to: string) => { s.fragmentShader = s.fragmentShader.replace(from, to); };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 _x;varying vec4 vX;varying vec3 vRest;${p.vert?.split('@')[0] ?? ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvX=_x;vRest=position;${p.vert?.split('@')[1] ?? ''}`);
    if (p.round) { s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n{vec3 hr=position-vec3(0.,uEyes+.012,-.004);hr.y=max(hr.y,0.);hr=normalize(hr+vec3(0.,.004,0.));if(dot(objectNormal,hr)<0.)objectNormal=-objectNormal;objectNormal=normalize(mix(objectNormal,hr,${p.round.toFixed(2)}));}`).replace('#include <common>', '#include <common>\nuniform float uEyes;'); put('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }
    put('#include <common>', `#include <common>\n${p.wrap ? 'vec3 vSoftN;' : ''}uniform vec3 uKey,uKeyDir,uRim;varying vec4 vX;varying vec3 vRest;const vec3 LUM=vec3(.2126,.7152,.0722);\n${p.frag ?? ''}`);
    if (p.map) put('#include <map_fragment>', p.map); if (p.rough) put('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + p.rough);
    put('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', `vec4 nq=texture2D(normalMap,vNormalMapUv);vec3 mapN=vec3(nq.r,nq.a,0.)*2.-1.;${p.detail ?? ''}mapN.z=sqrt(max(0.,1.-dot(mapN.xy,mapN.xy)));`));
    if (p.wrap) put('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(/(float dotNL = saturate\( dot\( geometryNormal, directLight\.direction \) \);\s*vec3 irradiance = dotNL \* directLight\.color;)/, `$1\nvec3 wrapped = saturate( ( dot( normalize(mix(geometryNormal,vSoftN,.45)), directLight.direction ) + wrapK ) / ( 1. + wrapK ) ) * directLight.color;`).replace(/(reflectedLight\.directDiffuse \+= )irradiance/, '$1wrapped'));
    put('#include <lights_fragment_begin>', `${p.wrap ? `vSoftN=nonPerturbedNormal;wrapK=${p.wrap};\n` : ''}#include <lights_fragment_begin>\n{IncidentLight kl;kl.color=uKey;kl.direction=normalize((viewMatrix*vec4(uKeyDir,0.)).xyz);kl.visible=true;RE_Direct(kl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}`);
    if (p.wrap) put('vec3 vSoftN;', 'vec3 vSoftN,wrapK;');
    put('#include <aomap_fragment>', `float ao=${p.ao ?? 'vX.x'};reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular*=ao*ao;reflectedLight.directDiffuse*=mix(${p.shade ?? .6},1.,ao);{vec3 rn=normalize(normal);float rk=pow(1.-saturate(dot(rn,normalize(vViewPosition))),2.6);reflectedLight.directSpecular+=uRim*rk*(.3+.7*saturate(dot(rn,(viewMatrix*vec4(0.,1.,0.,0.)).xyz)*.6+.5))*(.15+.85*ao);}${p.light ?? ''}`);
  };
  m.customProgramCacheKey = () => 'cast-' + key; return m;
}
const col = (h: number) => new THREE.Color(h);
export function cached<M extends THREE.Material>(key: string, make: () => M): M { let m = mats.get(key) as M | undefined; if (!m) { const was = making, l: (() => void)[] = making = []; try { m = make(); } finally { making = was; } ends.set(m, l); m.name = 'cast ' + key; mats.set(key, m); } else if (own(key)) { mats.delete(key); mats.set(key, m); } return m; }
/** the material of one head, one hair or one kind of clothes, not of all people */ const own = (key: string) => /^(head|hair|body) /.test(key);
/** People who wear a material. */ const worn = new Map<THREE.Material, number>();
export function wearing(m: THREE.Material): () => void { worn.set(m, (worn.get(m) ?? 0) + 1); let done = false; return () => { if (done) return; done = true; const n = worn.get(m)! - 1; if (n) worn.set(m, n); else worn.delete(m); }; }
/** Materials that nobody wears leave the memory, but for the last ones. mats is in the order of the last use. */
export function sweepMaterials(keep: number) { const l = [...mats].filter(([k, m]) => own(k) && !worn.has(m)); for (const [k, m] of l.slice(0, Math.max(0, l.length - keep))) { mats.delete(k); m.dispose(); for (const f of ends.get(m) ?? []) f(); } }
export const materialCount = () => mats.size;
export const dropMaterials = () => { for (const m of mats.values()) m.dispose(); mats.clear(); };
export type RGB = readonly number[];
const share = (to: THREE.Color, own: RGB) => new THREE.Vector3(to.r / Math.max(own[0], .01), to.g / Math.max(own[1], .01), to.b / Math.max(own[2], .01));

// ---- skin -------------------------------------------------------------------------------------------------------
/** Light scatters in skin: it reaches round the edge of the shadow, red most. */
const SCATTER = 'vec3(.21,.12,.09)';
/** Light from behind shines through ears and nose. */
const THROUGH = '\n#if NUM_DIR_LIGHTS > 0\nfloat bt=saturate(dot(-normal,directionalLights[0].direction)*.8+.2)*vX.z;reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*vec3(.34,.06,.03)*bt*.35;\n#endif\n';
/** Hair in the light: a white band across the strands and a wider one in the colour of the hair. k = share of hair. */
const SHEEN = (k: string, open: string, rel: string, white = .06) => `
#if NUM_DIR_LIGHTS > 0
{vec3 hU=(viewMatrix*vec4(.12,1.,-.35,0.)).xyz,dT=normalize(hU-normal*dot(hU,normal)*.96),vD=normalize(vViewPosition),dc=diffuseColor.rgb;float hl=dot(dc,LUM),jit=(hl-.03)*2.2,hk=${k},ho=smoothstep(.05,.6,${open});for(int i=0;i<2;i++){vec3 lc=i==0?directionalLights[0].color:uKey*2.,lv=i==0?directionalLights[0].direction:normalize((viewMatrix*vec4(uKeyDir,0.)).xyz);float nl=saturate(dot(normal,lv)*.8+.2),s1=dot(dT,normalize(lv+vD))+.08+jit,s2=s1-.22;reflectedLight.directSpecular+=hk*ho*nl*lc*(i==0?min(1.,dot(reflectedLight.directDiffuse,LUM)/max(1e-4,dot(dc*lc,LUM)*max(nl,.05)*.318)):1.)*.318*min(${rel},2.6)*.62*(vec3(${white.toFixed(3)})*vec3(1.,.95,.90)*pow(max(0.,1.-s1*s1),60.)+dc*1.6*pow(max(0.,1.-s2*s2),14.));}}
#endif
`;
/** Edges by the share of the pixel that they cover. */
const COVER = { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;
/** Colour of a head. The picture has everything, alpha is the roughness. skin and hair change the tone: hair is what is much darker than the cheeks. _x: open sky, hair may be here, thin parts, inside of the mouth. */
export function headMat(b: Pictures, tex: string, own: { tone: RGB; /** a photo that has its own hair and beard: nothing is painted over it */ real?: boolean; hair: number; neck?: RGB; /** height of the eyes at rest, metres */ eyes: number }, skin: number | null, hair: number | null, beard = 0, bare = 0, /** single hairs that stand on this head, see castStrands.ts */ tufts = false) {
  return cached(`head ${tex} ${skin} ${hair} ${beard} ${bare} ${tufts}`, () => {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, map: PLAIN, normalMap: FLAT, normalScale: new THREE.Vector2(1, -1), ...(tufts ? { side: THREE.DoubleSide, ...COVER } : {}) }), h = hair === null ? null : col(hair), t = own.tone, tB = { value: PLAIN as THREE.Texture }; if (beard) b.use('beard_c', q => { tB.value = q; }); b.use(tex + '_c', q => { m.map = q; }); b.use(tex + '_n', q => { m.normalMap = q; });
    return patch(m, 'head' + (beard ? 'b' : '') + (rich.on ? 'r' : '') + (tufts ? 't' : '') + (own.real ? 'o' : ''), { ...(tufts ? { round: .82, vert: 'attribute vec4 aS;varying vec4 vS;@vS=aS;' } : {}), detail: rich.on && !tufts ? PORE_BUMP : undefined, wrap: SCATTER, ao: 'mix(vX.x,.42,vX.w)', shade: .42, u: { uTone: { value: skin === null ? new THREE.Vector3(1, 1, 1) : share(col(skin), t) }, uLum: { value: new THREE.Vector2(t[0] * .2126 + t[1] * .7152 + t[2] * .0722, Math.max(own.hair, .004)) }, uHair: { value: h ? new THREE.Vector4(h.r, h.g, h.b, 1) : new THREE.Vector4(0, 0, 0, 0) }, uEyes: { value: own.eyes / 2 }, uNeck: { value: share(new THREE.Color(...own.tone), own.neck ?? own.tone).clampScalar(.6, 1.9) }, uBare: { value: bare }, uOwn: { value: new THREE.Vector3(...own.tone) }, uBeard: { value: beard }, tB, ...(tufts ? { uSoft: SOFT } : {}) }, frag: (tufts ? 'uniform float uSoft;varying vec4 vS;' : '') + 'uniform float uEyes,uBare;uniform vec3 uOwn;uniform vec3 uTone,uNeck;uniform vec2 uLum;uniform vec4 uHair;uniform float uBeard;uniform sampler2D tB;' + (rich.on ? 'float poreK=0.,hs=0.;' + PORES : ''),
      map: 'vec4 tx=texture2D(map,vMapUv);{vec2 ep=vec2(abs(vRest.x)-.0157,vRest.y-uEyes);float ez=uBare*smoothstep(1.,.45,length(ep/vec2(.0165,.0125)))*smoothstep(.0022,.0042,abs(ep.y+.0004))*smoothstep(.75,.35,dot(tx.rgb,LUM)/dot(uOwn,LUM));tx.rgb=mix(tx.rgb,uOwn*.62,ez*.65);}float lm=dot(tx.rgb,LUM)' + (rich.on ? ';hs=' : ',hs=') + 'smoothstep(.44,.10,lm/uLum.x)*vX.y;' + (own.real ? '' : '{float th=(uEyes>.8?1.:0.)*smoothstep(-.056,-.063,vRest.y-uEyes)*smoothstep(-.004,.010,vRest.z);hs*=1.-th;tx.rgb=mix(tx.rgb,uOwn*mix(.72,1.,smoothstep(0.,.8,lm/uLum.x)),th*smoothstep(.85,.45,lm/uLum.x));lm=dot(tx.rgb,LUM);}') + 'vec3 q=tx.rgb*mix(vec3(1.),uNeck,smoothstep(uEyes>.8?-.064:-.050,uEyes>.8?-.086:-.070,vRest.y-uEyes)*(1.-hs))*mix(uTone,vec3(1.),max(hs,vX.w));q=mix(vec3(dot(q,LUM)),q,mix(.80,.95,hs));q=mix(q,mix(tx.rgb' + (own.real ? '' : '*mix(.45,clamp(min(.021/uLum.y,.040/max(lm,.001)),1.,4.),max(smoothstep(-.030,-.012,vRest.y-uEyes),smoothstep(-.058,-.064,vRest.y-uEyes)))') + ',uHair.rgb*vec3(1.2,1.1,1.)*pow(min(lm/uLum.y,3.2),.85),uHair.a),hs);' + (beard ? 'vec4 bd=texture2D(tB,vMapUv);float bk=bd.a*uBeard*(1.-vX.w);bk*=mix(.55+.9*bd.r,1.,uBeard);q=mix(q,mix(q*.42,max(uHair.rgb,vec3(.012,.010,.009))*2.2*bd.r,uBeard),saturate(bk));hs=max(hs,saturate(bk));' : '') + 'diffuseColor.rgb=q;' + (tufts ? STRAND : ''), rough: 'roughnessFactor=mix(tx.a*.62+.27,.74,hs);roughnessFactor=mix(roughnessFactor,.32,vX.w);', light: (own.real ? THROUGH.replace('*bt*.35;', '*bt*.10;') : THROUGH) + (rich.on ? SKIN_LIGHT : '') + 'reflectedLight.directDiffuse*=1.-.45*vX.w;reflectedLight.directSpecular*=mix(1.,.35,hs);reflectedLight.indirectSpecular*=mix(1.,.4,hs);' + SHEEN('hs*(1.-vX.w)', 'vX.x', 'lm/uLum.y', .05) });
  });
}

// ---- clothes ----------------------------------------------------------------------------------------------------
/** What the parts of a body look like. null = as in the picture. */
export interface Dress { skin: THREE.Color | null; top?: number | null; bottom?: number | null; shoes?: number | null; inner?: number | null; weave?: [Weave, Weave]; /** smooth cloth with a soft shine */ satin?: boolean }
/** Clothes and hands in one picture. _x: open sky, number of the part (skin, top, bottom, shoes, inner shirt, fixed) in eighths. mean = own linear colour of each part, cm = centimetres that one unit of uv covers. */
export function bodyMat(b: Pictures, tex: string, own: { mean: RGB[]; /** skin at the neckline, on its own or painted beside the cloth */ chest?: RGB; cm: number; eyes: number }, d: Dress) {
  const [w0, w1] = d.weave ?? ['poplin', 'twill'], part = [d.skin?.getHex() ?? null, d.top, d.bottom, d.shoes, d.inner, null]; return cached(`body ${tex} ${part.map(v => v ?? '-').join()} ${w0} ${w1} ${d.satin}`, () => {
    const lum = (c: RGB) => c[0] * .2126 + c[1] * .7152 + c[2] * .0722, tint = part.map((v, i) => { if (v === null || v === undefined) return new THREE.Vector4(1, 1, 1, 0); const c = i ? col(v) : d.skin!, s = i ? null : share(c, own.mean[0]); return s ? new THREE.Vector4(s.x, s.y, s.z, 2) : new THREE.Vector4(c.r, c.g, c.b, 1); });
    const sk = d.skin ?? new THREE.Color(...own.mean[0]), grey = lum([sk.r, sk.g, sk.b]) * .2, u = { uSkin: { value: new THREE.Vector3(sk.r * .8 + grey, sk.g * .8 + grey, sk.b * .8 + grey).divideScalar(Math.max(lum(own.chest ?? own.mean[0]), .02)) }, uChest: { value: share(new THREE.Color(...own.mean[0]), own.chest ?? own.mean[0]).clampScalar(.5, 2) }, uEyes: { value: own.eyes / 2 }, uTint: { value: tint }, uMean: { value: own.mean.map(q => Math.max(lum(q), .008)) }, uWeave: { value: new THREE.Vector2(PER[w0] * own.cm, PER[w1] * own.cm) }, tW0: { value: PLAIN as THREE.Texture }, tN0: { value: FLAT as THREE.Texture }, tW1: { value: PLAIN as THREE.Texture }, tN1: { value: FLAT as THREE.Texture } }, m = new THREE.MeshStandardMaterial({ roughness: 1, map: PLAIN, normalMap: FLAT, normalScale: new THREE.Vector2(1, -1), side: THREE.DoubleSide });
    b.use(tex + '_c', q => { m.map = q; }); b.use(tex + '_n', q => { m.normalMap = q; }); b.use(`weave_${w0}_c`, q => { u.tW0.value = q; }); b.use(`weave_${w0}_n`, q => { u.tN0.value = q; }); b.use(`weave_${w1}_c`, q => { u.tW1.value = q; }); b.use(`weave_${w1}_n`, q => { u.tN1.value = q; });
    return patch(m, 'body' + (d.satin ? 's' : '') + (rich.on ? 'r' : ''), { wrap: `mix(vec3(.05),${SCATTER},isSkin)`, u, frag: 'uniform vec4 uTint[6];uniform float uEyes;uniform vec3 uSkin,uChest;uniform float uMean[6];uniform vec2 uWeave;uniform sampler2D tW0,tN0,tW1,tN1;float isSkin,isCloth,isLow;' + (rich.on ? HASH : ''),
      map: 'vec4 tx=texture2D(map,vMapUv);int rg=int(vX.y*8.+.5);isSkin=rg==0?1.:0.;isLow=rg==2?1.:0.;isCloth=rg==0||rg==3||rg==5?0.:1.;if(rg==0)tx.rgb*=mix(vec3(1.),uChest,smoothstep(-.19,-.14,vRest.y-uEyes)*smoothstep(.10,.07,abs(vRest.x)));vec4 tt=uTint[rg];float lm=dot(tx.rgb,LUM);vec3 q=tt.a>1.5?mix(vec3(dot(tx.rgb*tt.rgb,LUM)),tx.rgb*tt.rgb,.80):mix(tx.rgb,mix(tt.rgb*pow(min(lm/uMean[rg],2.6),mix(1.,.62,smoothstep(.10,.55,dot(tt.rgb,LUM)))),tx.rgb,smoothstep(4.,7.,lm/uMean[rg])),tt.a);if(rg==1)q=mix(q,uSkin*lm*(uEyes>.8?.74:1.),smoothstep(1.2,1.4,tx.r/(tx.g+.001))*smoothstep(3.5,5.5,lm/uMean[1]));vec2 wu=vMapUv*mix(uWeave.x,uWeave.y,isLow);float wv=isLow>.5?texture2D(tW1,wu).r:texture2D(tW0,wu).r;q*=mix(1.,.62+wv,isCloth*.55);diffuseColor.rgb=q;',
      rough: 'roughnessFactor=mix(clamp(tx.a,.25,1.),clamp(tx.a*.5+.42,.6,.95),isCloth);roughnessFactor=mix(roughnessFactor,.5,isSkin);' + (d.satin ? 'roughnessFactor=mix(roughnessFactor,.7,isCloth);' : ''), detail: 'vec4 wq=isLow>.5?texture2D(tN1,wu):texture2D(tN0,wu);mapN.xy+=(vec2(wq.r,wq.a)*2.-1.)*.7*isCloth;mapN.xy*=min(1.,.95/max(length(mapN.xy),.001));',
      light: rich.on ? FUZZ : 'float nv=saturate(dot(normal,normalize(vViewPosition))),fz=pow(1.-nv,3.)*isCloth*.14;reflectedLight.indirectDiffuse*=1.+fz*2.;reflectedLight.directDiffuse*=1.+fz*1.5;' });
  });
}

// ---- hair -------------------------------------------------------------------------------------------------------
/** 1 while the target has several samples per pixel. Without them hair needs a hard edge. */
const SOFT = { value: 1 }; export const soften = (r: THREE.WebGLRenderer) => { const t = r.getRenderTarget(); SOFT.value = t ? +(t.samples > 0) : +!!r.getContextAttributes()?.antialias; };
/** Two passes for one mesh: the core writes depth and is cut by coverage, the fringe blends the fine ends over what is behind. */
export function hairMat(b: Pictures, tex: string, own: number, eyes: number, hair: number | null, fringe = false) {
  return cached(`hair ${tex} ${hair} ${fringe}`, () => {
    const h = hair === null ? null : col(hair), m = new THREE.MeshStandardMaterial({ roughness: tex === 'o_hero' ? .74 : tex === 'o_hero2' ? .62 : .5, side: THREE.DoubleSide, map: PLAIN, normalMap: FLAT, normalScale: new THREE.Vector2(.8, -.8), ...(fringe ? { transparent: true, depthWrite: false } : COVER) }); b.use(tex + '_c', q => { m.map = q; }); b.use(tex + '_n', q => { m.normalMap = q; });
    const thin = tex === 'o_hero2'; return patch(m, 'hair' + fringe + (thin ? 'o' : ''), { u: { uHair: { value: h ? new THREE.Vector4(h.r, h.g, h.b, 1) : new THREE.Vector4(0, 0, 0, 0) }, uOwn: { value: Math.max(own, .004) }, uSoft: SOFT, uEyes: { value: eyes / 2 } }, round: thin ? .45 : .82, frag: 'uniform vec4 uHair;uniform float uOwn,uSoft;',
      map: 'vec4 tx=texture2D(map,vMapUv);vec2 ts=vMapUv*2048.;float lv=max(0.,.5*log2(max(max(dot(dFdx(ts),dFdx(ts)),dot(dFdy(ts),dFdy(ts))),1.))),ca=saturate(tx.a*(1.+lv*.22));' + (fringe ? 'if(ca>.92||ca<.03)discard;diffuseColor.a=ca;' : 'ca=mix(step(.5,ca),saturate((ca-.45)/max(fwidth(ca),.0001)+.5),uSoft);if(ca<.02)discard;diffuseColor.a=ca;') + 'diffuseColor.rgb=mix(tx.rgb*clamp(.030/uOwn,1.,4.),uHair.rgb*1.5*(.12+pow(min(dot(tx.rgb,LUM)/uOwn,3.2),.95)),uHair.a)*mix(.45,1.,vX.x);',
      light: 'reflectedLight.directSpecular*=.3;' + SHEEN('1.', 'vX.x', 'dot(tx.rgb,LUM)/uOwn') + 'reflectedLight.indirectSpecular*=1.3*vX.x;' });
  });
}

// ---- the rest ---------------------------------------------------------------------------------------------------
/** The upper lid keeps the light off the ball, the cornea gives a sharp highlight. */
export const eyeMat = (b: Pictures, /** clearer: white, iris and a point of light on every tier */ clear = false) => cached('eye' + clear, () => { const m = new THREE.MeshPhysicalMaterial({ roughness: .95, specularIntensity: .15, envMapIntensity: .22, map: PLAIN, clearcoat: .7, clearcoatRoughness: .03 }); b.use('iris_c', t => { m.map = t; }); return patch(m, 'eye' + (rich.on ? 'r' : '') + (clear ? 'c' : ''), { ao: '1.', map: 'vec4 tx=texture2D(map,(vMapUv-.5)*1.08+.5);float wh=smoothstep(.16,.19,length(vMapUv-.5)*1.08);diffuseColor.rgb=mix(tx.rgb*vec3(.66,.56,.50),tx.rgb*vec3(.60,.585,.56),wh);' + (clear ? 'diffuseColor.rgb*=mix(vec3(.80,.58,.44),vec3(1.2),wh);' : '') + (rich.on ? EYE_WHITE : ''), light: 'float lid=mix(' + (clear ? '.26,1.,smoothstep(.0085,-.002,vRest.y))' : '.10,1.,smoothstep(.0105,-.006,vRest.y))') + '*mix(.30,1.,smoothstep(.028,.008,abs(vRest.x)));reflectedLight.indirectDiffuse*=lid;reflectedLight.directDiffuse*=lid;reflectedLight.indirectSpecular*=lid*lid;reflectedLight.directSpecular*=lid;' + (clear ? EYE_CLEAR : rich.on ? EYE_LIGHT : '') }); });
export const plain = (c: number, rough = .5, metal = 0, glow = 0) => cached(`plain ${c} ${rough} ${metal} ${glow}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, emissive: glow ? c : 0, emissiveIntensity: glow }));
export const lens = () => cached('lens', () => new THREE.MeshStandardMaterial({ color: 0x9fb4b8, roughness: .04, transparent: true, opacity: .14, depthWrite: false }));
