/** Skin, hair, eyes and cloth of the people in src/render/cast.ts, and the store of their pictures: small ones come with the model file, large ones follow for the pieces that somebody wears. */
import * as THREE from 'three';

export type Fabric = 'cotton' | 'knit' | 'denim' | 'wool' | 'silk' | 'leather' | 'rubber' | 'vest';
interface Cloth { rough: number; /** light at the edges */ fuzz: number; /** picture of the threads */ weave?: 'poplin' | 'jersey' | 'denim' | 'twill' | 'grain'; /** repeats per cm */ per: number; /** strength of the threads */ deep: number }
const FABRIC: Record<Fabric, Cloth> = { cotton: { rough: .86, fuzz: .10, weave: 'poplin', per: .42, deep: .8 }, knit: { rough: .94, fuzz: .20, weave: 'jersey', per: .36, deep: .9 }, denim: { rough: .88, fuzz: .08, weave: 'denim', per: .30, deep: 1 }, wool: { rough: .92, fuzz: .22, weave: 'twill', per: .36, deep: .8 }, silk: { rough: .52, fuzz: .16, weave: 'poplin', per: .8, deep: .35 }, leather: { rough: .42, fuzz: 0, weave: 'grain', per: .30, deep: .8 }, rubber: { rough: .5, fuzz: 0, per: 1, deep: 0 }, vest: { rough: .7, fuzz: .1, weave: 'jersey', per: .22, deep: 1 } };

// ---- pictures ---------------------------------------------------------------------------------------------------
interface Loader { loadAsync(url: string): Promise<THREE.Texture>; dispose(): void }
type Use = (t: THREE.Texture) => void;
const blank = (r: number, g: number, b: number, a: number) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; }, FLAT = blank(128, 128, 128, 128), PLAIN = blank(255, 255, 255, 255);
/** Pictures by name. use() sets what is there at once and calls again when the large one has come. */
export class Pictures {
  private have = new Map<string, THREE.Texture>(); private users = new Map<string, Use[]>(); private asked = new Set<string>(); private gone = false; /** files on their way */ busy = 0;
  constructor(small: Map<string, THREE.Texture>, readonly size = 0, private loader: Loader | null = null, private url: (name: string, size: number) => string = () => '', private aniso = 4) { for (const [n, t] of small) this.have.set(n, this.dress(t, n)); }
  private dress(t: THREE.Texture, n: string) { t.anisotropy = this.aniso; t.name = n; if (n.startsWith('weave')) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (/_c$/.test(n) && !n.startsWith('weave')) t.colorSpace = /^(face|iris)/.test(n) ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t; }
  use(name: string, f: Use) {
    f(this.have.get(name) ?? (name.endsWith('_c') ? PLAIN : FLAT)); const u = this.users.get(name); if (u) u.push(f); else this.users.set(name, [f]); if (!this.loader || !this.size || this.asked.has(name)) return; this.asked.add(name); this.busy++;
    this.loader.loadAsync(this.url(name, this.size)).then(t => { if (this.gone) return t.dispose(); const old = this.have.get(name); this.have.set(name, this.dress(t, name)); for (const g of this.users.get(name) ?? []) g(t); old?.dispose(); }).catch(() => console.warn('[cast] no large picture', name)).finally(() => this.busy--);
  }
  dispose() { this.gone = true; for (const t of this.have.values()) t.dispose(); this.have.clear(); this.users.clear(); this.loader?.dispose(); }
}

// ---- patches ----------------------------------------------------------------------------------------------------
/** Light of a street lamp near the scene, so that faces stay readable at night. */
export const lamp = { uKey: { value: new THREE.Color(0, 0, 0) }, uKeyDir: { value: new THREE.Vector3(0, 1, 0) } };
const mats = new Map<string, THREE.Material>();
interface Patch { vert?: string; frag?: string; map?: string; light?: string; normal?: string; rough?: string; detail?: string; wrap?: string; u?: Record<string, { value: unknown }> }
function patch<M extends THREE.MeshStandardMaterial>(m: M, key: string, p: Patch): M {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, lamp, p.u); const put = (from: string, to: string) => { s.fragmentShader = s.fragmentShader.replace(from, to); };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 _x;varying vec4 vX;varying vec3 vRest;${p.vert?.split('@')[0] ?? ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvX=_x;vRest=position;${p.vert?.split('@')[1] ?? ''}`);
    put('#include <common>', `#include <common>\nuniform vec3 uKey,uKeyDir;varying vec4 vX;varying vec3 vRest;\n${p.frag ?? ''}`);
    if (p.map) put('#include <map_fragment>', p.map); if (p.rough) put('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + p.rough); if (p.normal) put('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n' + p.normal);
    put('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', `vec4 nq=texture2D(normalMap,vNormalMapUv);vec3 mapN=vec3(nq.r,nq.a,0.)*2.-1.;${p.detail ?? ''}mapN.z=sqrt(max(0.,1.-dot(mapN.xy,mapN.xy)));`));
    if (p.wrap) put('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(/(float dotNL = saturate\( dot\( geometryNormal, directLight\.direction \) \);\s*vec3 irradiance = dotNL \* directLight\.color;)/, `$1\nvec3 wrapped = saturate( ( dot( normalize(mix(geometryNormal,vSoftN,.45)), directLight.direction ) + ${p.wrap} ) / ( 1. + ${p.wrap} ) ) * directLight.color;`).replace(/(reflectedLight\.directDiffuse \+= )irradiance/, '$1wrapped'));
    put('#include <lights_fragment_begin>', `${p.wrap ? 'vSoftN=nonPerturbedNormal;\n' : ''}#include <lights_fragment_begin>\n{IncidentLight kl;kl.color=uKey;kl.direction=normalize((viewMatrix*vec4(uKeyDir,0.)).xyz);kl.visible=true;RE_Direct(kl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}`);
    if (p.wrap) put('uniform vec3 uKey', 'vec3 vSoftN;uniform vec3 uKey');
    put('#include <aomap_fragment>', `float ao=vX.x;reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular*=ao*ao;reflectedLight.directDiffuse*=mix(.72,1.,ao);${p.light ?? ''}`);
  };
  m.customProgramCacheKey = () => 'cast-' + key; return m;
}
const col = (h: number) => ({ value: new THREE.Color(h) });
function cached<M extends THREE.Material>(key: string, make: () => M): M { let m = mats.get(key) as M | undefined; if (!m) { m = make(); m.name = 'cast ' + key; mats.set(key, m); } return m; }
export const dropMaterials = () => { for (const m of mats.values()) m.dispose(); mats.clear(); };

// ---- skin -------------------------------------------------------------------------------------------------------
/** Light scatters in skin: it reaches round the edge of the shadow, red most. */
const SCATTER = 'vec3(.34,.13,.07)';
/** The picture holds the colour as a share of the skin tone and, in alpha, single hairs of brows, beard and scalp. _x: open sky, beard zone (nails on hands), shine, scalp zone. */
export function skinMat(b: Pictures, tex: string, tone: number, hair: number, brow: number, stubble: number, scalp = 1) {
  const face = tex !== 'arm'; return cached(`skin ${tex} ${tone} ${hair} ${brow} ${stubble.toFixed(2)} ${scalp}`, () => {
    const m = new THREE.MeshStandardMaterial({ color: tone, roughness: .5, map: PLAIN, normalMap: FLAT, normalScale: new THREE.Vector2(1, -1) }); b.use(tex + '_c', t => { m.map = t; }); b.use(tex + '_n', t => { m.normalMap = t; });
    return patch(m, face ? 'face' : 'hand', { wrap: SCATTER, u: { uHair: col(hair), uBrow: col(brow), uStub: { value: new THREE.Vector2(stubble, scalp) } }, frag: 'uniform vec3 uHair,uBrow;uniform vec2 uStub;',
      map: 'vec4 tx=texture2D(map,vMapUv);diffuseColor.rgb*=tx.rgb*1.4;' + (face ? `float by=vX.y,sc=vX.w,own=saturate(1.-(by+sc)*4.),sb=by*uStub.x,hs=saturate(tx.a*(by*smoothstep(0.,.35,uStub.x)*(.5+.75*uStub.x)+sc*uStub.y*1.15+own));vec3 q=diffuseColor.rgb;q=mix(q,q*vec3(.62,.64,.70),sb*.62);q=mix(q,uHair*1.15,sc*uStub.y*.66);diffuseColor.rgb=mix(q,mix(uHair,uBrow,own),hs*.93);` : 'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.12,.94,.9)+vec3(.05,.03,.03),vX.y*.7);'),
      rough: face ? 'roughnessFactor=mix(.56,.40,vX.z);roughnessFactor=mix(roughnessFactor,.36,smoothstep(.10,.26,tx.r-tx.g)*.7);roughnessFactor+=.10*sb+.2*hs+.2*sc*uStub.y;' : 'roughnessFactor=mix(.54,.28,vX.y);' });
  });
}

// ---- cloth ------------------------------------------------------------------------------------------------------
/** Folds and seams come from the picture of the garment, threads from a small picture that repeats. cm = centimetres that one unit of uv covers. */
export function clothMat(b: Pictures, tex: string | null, colour: number, f: Fabric, cm: number) {
  return cached(`cloth ${tex} ${colour} ${f}`, () => {
    const F = FABRIC[f], u = { uCol: col(colour), uFab: { value: new THREE.Vector3(F.fuzz, F.deep, F.per * cm) }, tWc: { value: PLAIN as THREE.Texture }, tWn: { value: FLAT as THREE.Texture } }, m = new THREE.MeshStandardMaterial({ roughness: F.rough, map: PLAIN, normalMap: FLAT, normalScale: new THREE.Vector2(1, -1), side: THREE.DoubleSide });
    if (tex) { b.use(tex + '_c', t => { m.map = t; }); b.use(tex + '_n', t => { m.normalMap = t; }); } if (F.weave) { b.use(`weave_${F.weave}_c`, t => { u.tWc.value = t; }); b.use(`weave_${F.weave}_n`, t => { u.tWn.value = t; }); }
    return patch(m, 'cloth' + (f === 'vest' ? 'vest' : f === 'denim' ? 'denim' : ''), { u, vert: 'attribute vec4 color;varying vec4 vC;varying vec2 vU;@vC=color;vU=uv;', frag: 'uniform vec3 uCol,uFab;uniform sampler2D tWc,tWn;varying vec4 vC;varying vec2 vU;',
      map: `vec4 sh=texture2D(map,vMapUv);vec2 wu=vU*uFab.z;vec4 wc=texture2D(tWc,wu);vec3 cb=mix(vC.rgb,uCol*vC.rgb,vC.a);cb*=sh.r;float wa=mix(1.,wc.r*1.9,uFab.y*vC.a*.6);`
        + (f === 'denim' ? 'float worn=smoothstep(.52,.95,sh.g)*vC.a;cb=mix(cb,vec3(.55,.60,.66),saturate(wc.a*.30+worn*.34*(.4+wc.r)))*mix(1.,wa,.8);' : 'cb*=wa;')
        + (f === 'vest' ? 'float by=vRest.y*2.,bd=max(step(abs(by-1.02),.026),step(abs(by-1.17),.026));bd=max(bd,step(abs(abs(vRest.x*2.)-.115),.024)*step(1.17,by));cb=mix(cb,vec3(.62,.64,.66),bd);' : '') + 'diffuseColor.rgb=cb;',
      detail: 'vec4 wq=texture2D(tWn,vU*uFab.z);mapN.xy+=(vec2(wq.r,wq.a)*2.-1.)*uFab.y*vC.a;mapN.xy*=min(1.,.95/max(length(mapN.xy),.001));',
      light: 'float nv=saturate(dot(normal,normalize(vViewPosition)));reflectedLight.indirectDiffuse*=1.+uFab.x*2.*pow(1.-nv,3.);reflectedLight.directDiffuse*=1.+uFab.x*1.5*pow(1.-nv,3.);' });
  });
}

// ---- hair -------------------------------------------------------------------------------------------------------
/** 1 while the target has several samples per pixel. Without them hair needs a hard edge. */
const SOFT = { value: 1 }; export const soften = (r: THREE.WebGLRenderer) => { const t = r.getRenderTarget(); SOFT.value = t ? +(t.samples > 0) : +!!r.getContextAttributes()?.antialias; };
/** Two passes for one mesh: the core writes depth and is cut by coverage, the fringe blends the fine ends over what is behind. */
export function hairMat(b: Pictures, colour: number, fringe = false) {
  return cached(`hair ${colour} ${fringe}`, () => {
    const m = new THREE.MeshStandardMaterial({ roughness: .5, side: THREE.DoubleSide, map: PLAIN, normalMap: FLAT, normalScale: new THREE.Vector2(.8, -.8), alphaTest: fringe ? .03 : .3, ...(fringe ? { transparent: true, depthWrite: false } : { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }) }); b.use('strands_c', t => { m.map = t; }); b.use('strands_n', t => { m.normalMap = t; });
    return patch(m, 'hair' + fringe, { u: { uCol: col(colour), uSoft: SOFT }, frag: 'uniform vec3 uCol;uniform float uSoft;',
      map: 'vec4 tx=texture2D(map,vMapUv);vec2 ts=vMapUv*4096.;float lv=max(0.,.5*log2(max(max(dot(dFdx(ts),dFdx(ts)),dot(dFdy(ts),dFdy(ts))),1.))),ca=saturate(tx.a*(1.+lv*.22));' + (fringe ? 'if(ca>.92)discard;diffuseColor.a=ca;' : 'ca=mix(step(.5,ca),saturate((ca-.45)/max(fwidth(ca),.0001)+.5),uSoft);if(ca<.02)discard;diffuseColor.a=ca;') + 'diffuseColor.rgb=uCol*(.25+tx.r*1.9)*mix(.30,1.,vX.x);',
      light: 'vec3 dT=normalize(dFdx(vViewPosition)*dFdy(vMapUv.x)-dFdy(vViewPosition)*dFdx(vMapUv.x)+1e-6),vD=normalize(vViewPosition);\n#if NUM_DIR_LIGHTS > 0\nvec3 hL=normalize(directionalLights[0].direction+vD);float th=dot(dT,hL)+(tx.r-.4)*.35;reflectedLight.directSpecular*=.25;reflectedLight.directSpecular+=reflectedLight.directDiffuse*(pow(max(0.,1.-th*th),60.)*1.5+pow(max(0.,1.-(th+.14)*(th+.14)),14.)*.55)*smoothstep(.05,.6,vX.x);\n#endif\nreflectedLight.indirectSpecular*=.45*vX.x;' });
  });
}

// ---- the rest ---------------------------------------------------------------------------------------------------
/** The upper lid keeps the light off the ball, the cornea gives a sharp highlight. */
export const eyeMat = (b: Pictures) => cached('eye', () => { const m = new THREE.MeshPhysicalMaterial({ roughness: .32, map: PLAIN, clearcoat: 1, clearcoatRoughness: .03 }); b.use('iris_c', t => { m.map = t; }); return patch(m, 'eye', { light: 'float lid=mix(.26,1.,smoothstep(.0150,-.001,vRest.y))*mix(.45,1.,smoothstep(.0235,.012,abs(vRest.x)));reflectedLight.indirectDiffuse*=lid;reflectedLight.directDiffuse*=lid;reflectedLight.indirectSpecular*=lid;' }); });
export const teethMat = () => cached('teeth', () => patch(new THREE.MeshStandardMaterial({ color: 0xe6ddcb, roughness: .3 }), 'teeth', { light: 'reflectedLight.directDiffuse*=ao*.6;reflectedLight.directSpecular*=.4;' }));
export const plain = (c: number, rough = .5, metal = 0, glow = 0) => cached(`plain ${c} ${rough} ${metal} ${glow}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, emissive: glow ? c : 0, emissiveIntensity: glow }));
export const lens = () => cached('lens', () => new THREE.MeshStandardMaterial({ color: 0x9fb4b8, roughness: .04, transparent: true, opacity: .14, depthWrite: false }));
