import * as THREE from 'three';
import { env } from './materials';
import { maps, SETS } from './textures';
import { CITY, STREET, gloss } from './models/finish';
import { WEAR_COLOUR, WEAR_HEAD } from './models/wear';
import { plateSheet } from './plates';

/** Materials for things that stand still: plants, tree pictures, street furniture, parked cars and painted bays. All follow the shared uniforms in `env`. */
const flat = (r: number, g: number, b: number, a: number, srgb: boolean) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return { value: t as THREE.Texture }; };
/** From pipeline/blender/build.sh: colour with alpha, then normal x, normal y, light through the leaf, occlusion. */
export const plantMaps = { leafC: flat(90, 110, 60, 0, true), leafD: flat(128, 128, 0, 255, false), treeC: flat(90, 110, 60, 0, true), treeD: flat(128, 128, 0, 255, false) };
/** Side length in metres of the square picture of each tree, in the order of TREES in pipeline/blender/plants.py. */
const PICTURE = [9.6, 9.0, 8.4, 8.0, 8.4, 9.2, 8.6, 5.4];
/** Desert leaves are grey green: what tone() leaves is multiplied by this, near and far. */ export const GREY = [1.28, 1.15, 1.58] as const;
/** The place the near lists were made for, in render space. Tree pictures closer than uCut hide, because the real tree stands there. */
export const near = { uCentre: { value: new THREE.Vector2() }, uCut: { value: 110 } };

const HEAD = 'uniform float uNight,uWet,uTime,uDust;uniform vec3 uSunDir,uFogSun,uFogC;varying vec3 vW;\n';
const FOG = /* glsl */`
#ifdef USE_FOG
{float q=fogDensity*vFogDepth;vec3 f=1.-exp(-q*q-q*exp(-q)*(1.-uNight)*vec3(.20,.36,.58));vec3 vd=normalize(vW-cameraPosition);float s=max(dot(vd,uSunDir),0.);outgoingLight=mix(min(outgoingLight,vec3(14.)),uFogC+uFogSun*(s*s*s*.35+pow(s,24.)*.65),f);}
#endif
`;
const NOISE = 'float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}\n';
type Part = Record<string, string>;
/** Adds code after the chunks of a standard material. A key that starts with = replaces the chunk. */
function build(m: THREE.MeshStandardMaterial, key: string, headV: string, headF: string, v: Part, f: Part, uniforms: Record<string, { value: unknown }> = {}) {
  const put = (src: string, p: Part) => { for (const k in p) { const c = `#include <${k.replace('=', '')}>`; if (!src.includes(c)) throw new Error(`${key}: no ${c}`); src = src.replace(c, () => k[0] === '=' ? p[k] : `${c}\n${p[k]}`); } return src; };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, env, uniforms);
    s.vertexShader = HEAD + headV + put(s.vertexShader, { project_vertex: '#if defined(USE_BATCHING)\nvW=(modelMatrix*batchingMatrix*vec4(transformed,1.)).xyz;\n#elif defined(USE_INSTANCING)\nvW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvW=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif', ...v });
    s.fragmentShader = HEAD + NOISE + TONE + headF + put(s.fragmentShader, { ...f, '=opaque_fragment': `${FOG}#include <opaque_fragment>`, '=fog_fragment': '' });
  };
  m.customProgramCacheKey = () => key + (m.alphaToCoverage ? 1 : 0); return m;
}
/** Seed and colour of an object in a batch. */
const INST = 'vI=getBatchingColor(getIndirectIndex(gl_DrawID));';
/** The whole plant leans in slow gusts, leaves flutter. Leaf cards carry their share of movement in aLeaf.r. */
const WIND = /* glsl */`{float t=uTime,s=vI.a*40.,g=.55+.45*sin(t*.31+s*.1)*sin(t*.17+1.),h=max(0.,position.y);
transformed.xz+=vec2(sin(t*.83+s),cos(t*.71+s*1.3))*h*h*.0011*g;
transformed+=aLeaf.r*vec3(sin(t*2.3+position.x*1.3+s),sin(t*2.9+position.z*1.9+s*1.7)*.8,sin(t*2.1+position.y*1.7+s*.7))*.042*g;}`;
/** Smaller copies of a leaf picture lose thin leaflets, so alpha grows with distance. */
const CUT = (tex: string, size: string) => /* glsl */`vec4 L=texture2D(${tex},vL);{vec2 a=dFdx(vL)*${size},b=dFdy(vL)*${size};float mip=max(0.,.5*log2(max(max(dot(a,a),dot(b,b)),1e-6)));L.a*=1.+mip*mix(.18,.28,smoothstep(1.,3.,mip));}`;
/** Leaves in Dubai carry dust: their green is pale and a little warm. Flowers and dry leaves keep their colour. */
const TONE = '\n#ifdef SOFT_EDGE\n#define PALE 1.\n#else\n#define PALE .70 /* the low tier has no shadows, its leaves would look bleached */\n#endif\nvec3 tone(vec3 c){float l=dot(c,vec3(.3,.6,.1)),g=smoothstep(-.02,.12,(c.g-c.r*.82)/(c.g+c.r+.001));return mix(c*.8,mix(c,l*vec3(1.16,1.08,.62),.30)*clamp(1.04-l*1.6,.64,.92)*PALE,g);}\n';
/** Real tree and picture change places over some metres, grain by grain, so none of them jumps. b is 0 near the eye and 1 where only the picture stands. */
const BLEND = 'float grain(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}\n', BAND = 'smoothstep(uCut-23.,uCut-9.,';
const EDGE = /* glsl */`
#ifdef SOFT_EDGE
 L.a=clamp((L.a-.45)/max(fwidth(L.a),.001)+.5,0.,1.);if(L.a<.03)discard;
#else
 if(L.a<.45)discard;L.a=1.;
#endif
`;
/** Fine leaves of the ghaf and dry blades: from some metres away the small copies of their picture melt into one solid card. There gaps of two to three pixels keep dry blades thin, and give the crown of a ghaf a fine grain. The two cells of the leaf picture are those of kit.py. */
const AIRY = /* glsl */`{vec2 k=vL*2048.;if(k.y>512.&&k.y<1024.&&k.x>768.&&k.x<1280.||k.x>1792.&&k.y>1536.){float m=.5*log2(max(max(dot(dFdx(k),dFdx(k)),dot(dFdy(k),dFdy(k))),1e-6)),f=smoothstep(.6,2.2,m);if(f>0.){float e=floor(m),q=mix(gapAt(k/exp2(e+1.2)),gapAt(k/exp2(e+2.2)),m-e);L.a=min(L.a,1.)*mix(1.,mix(min(1.,.12+1.30*q),.10+.78*q,step(1792.,k.x)),f);}}}`;
const GAPS = 'float gapH(vec2 c){return fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453);}float gapAt(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gapH(i),gapH(i+vec2(1.,0.)),f.x),mix(gapH(i+vec2(0.,1.)),gapH(i+1.),f.x),f.y);}\n';
/** Sunlight that shines through thin leaves towards the eye, shadows included. */
const THROUGH = /* glsl */`{float b=max(0.,dot(normal,-directLight.direction)),e=pow(max(0.,dot(geometryViewDir,-directLight.direction)),3.);reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(1.12,1.1,.55)*gThin*(b*.42+.07+e*.6)*RECIPROCAL_PI*THIN;}`;
// Thin foliage receives more bounced sky light in deep shade. Keep bark and sunlit tips unchanged.
const SHADE = 'reflectedLight.indirectDiffuse*=mix(.44+.20*smoothstep(.02,.25,gThin),1.34,gOcc);reflectedLight.indirectSpecular*=gOcc*gOcc;reflectedLight.directDiffuse*=mix(.42,1.08,gOcc);reflectedLight.directSpecular=min(reflectedLight.directSpecular*.35*gOcc,vec3(.35));' /* a card seen from the edge must not flash white */;
/** Street lamps do not light single objects, so plants and cars get a little warm light at night, as the pavement does. */
const LAMPS = 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.82,.62)*.12*uNight;';
const TINT = 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.28,.19)*(.4+dot(diffuseColor.rgb,vec3(.6))),uDust*.35);diffuseColor.rgb*=1.-.28*uWet;';

export function plantMaterial(soft: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, roughness: .62, alphaToCoverage: soft }); if (soft) m.defines = { ...m.defines, SOFT_EDGE: 1 };
  return build(m, 'dd-plant', 'attribute vec3 aLeaf;varying vec3 vA;varying vec2 vL;varying vec4 vI;varying float vB;uniform float uCut;\n', 'varying vec3 vA;varying vec2 vL;varying vec4 vI;varying float vB;uniform sampler2D leafC,leafD;float gThin,gOcc;\n#define THIN 1.7\n' + GAPS + BLEND, { begin_vertex: `vA=aLeaf;vL=uv;${INST}/* a seed above 1 marks a tree, which has a picture for later */vB=vI.a>=1.?${BAND}distance(cameraPosition.xz,(modelMatrix*batchingMatrix[3]).xz)):0.;${WIND}`, '=color_vertex': '' }, {
    '=color_fragment': '', map_fragment: `if(vB>0.&&grain(gl_FragCoord.xy)<vB)discard;${CUT('leafC', '2048.')}${AIRY}${EDGE}vec4 D=texture2D(leafD,vL);gThin=D.z*vA.b;gOcc=vA.g*mix(.55,1.,D.w);diffuseColor=vec4(tone(L.rgb)*mix(vec3(1.),vI.rgb,step(.2,vA.b)),L.a);${TINT}`,
    roughnessmap_fragment: 'roughnessFactor=mix(mix(.9,.58,step(.6,vA.b)),.32,uWet*.7);',
    // Card normals point out of the crown on both sides, so the back is not turned around.
    '=normal_fragment_begin': 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;',
    '=normal_fragment_maps': /* glsl */`{vec3 p1=dFdx(-vViewPosition),p2=dFdy(-vViewPosition);vec2 u1=dFdx(vL),u2=dFdy(vL);vec3 c2=cross(p2,normal),c1=cross(normal,p1),T=c2*u1.x+c1*u2.x,B=c2*u1.y+c1*u2.y;float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));vec2 n=D.xy*2.-1.;normal=normalize(normal+(T*n.x-B*n.y)*k*.75);}`,
    lights_fragment_begin: THROUGH, aomap_fragment: SHADE, emissivemap_fragment: LAMPS,
  }, { leafC: plantMaps.leafC, leafD: plantMaps.leafD, uCut: near.uCut });
}
/** Shadows of leaf cards need the same wind and the same holes. */
export function plantDepth(): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uTime: env.uTime, leafC: plantMaps.leafC }); s.vertexShader = `uniform float uTime;attribute vec3 aLeaf;varying vec2 vL;\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvec4 vI;vL=uv;${INST}${WIND}`); s.fragmentShader = 'uniform sampler2D leafC;varying vec2 vL;\n' + s.fragmentShader.replace('#include <map_fragment>', `${CUT('leafC', '2048.')}if(L.a<.4)discard;`); };
  m.customProgramCacheKey = () => 'dd-plant-depth'; return m;
}

/** Trees far away: a picture that turns to the camera. Attributes: iP place and scale, iQ kind, seed. */
export function pictureMaterial(soft: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .7, alphaToCoverage: soft }); if (soft) m.defines = { ...m.defines, SOFT_EDGE: 1 };
  return build(m, 'dd-tree-far', `const float SIDE[8]=float[8](${PICTURE.map(v => v.toFixed(1)).join()});attribute vec4 iP;attribute vec2 iQ;uniform vec2 uCentre;uniform float uCut;varying vec2 vL;varying vec3 vR,vF,vT;varying float vB;\n`, 'varying vec2 vL;varying vec3 vR,vF,vT;varying float vB;uniform sampler2D treeC,treeD;float gThin,gOcc;\n#define THIN 1.5\n' + BLEND, {
    begin_vertex: /* glsl */`{vec3 c=iP.xyz;vec2 e=cameraPosition.xz-c.xz;e/=max(length(e),.01);vF=vec3(e.x,0.,e.y);vR=vec3(vF.z,0.,-vF.x);float q=SIDE[int(iQ.x+.5)]*iP.w;
transformed=c+vR*position.x*q+vec3(0.,position.y*q-.12*iP.w,0.);/* the colours of leaf() in street.ts */float u=fract(iQ.y*7.3);vT=vec3(.94+u*.14,1.,.9+u*.1)*(.88+iQ.y*.24);if(iQ.x==2.||iQ.x==4.||iQ.x==5.)vT*=vec3(${GREY});
vB=distance(c.xz,uCentre)<uCut?${BAND}distance(cameraPosition.xz,c.xz)):1.;if(vB<=0.)transformed=vec3(0.,-9999.,0.);
vL=vec2((iQ.x+.004+(position.x+.5)*.992)*.125,(floor(fract(iQ.y*7.)*2.)+.996-position.y*.992)*.5);}`,
  }, {
    map_fragment: `if(vB<1.&&grain(gl_FragCoord.xy)>=vB)discard;${CUT('treeC', 'vec2(4096.,1024.)')}${EDGE}vec4 D=texture2D(treeD,vL);gThin=D.z;gOcc=D.w;diffuseColor=vec4(tone(L.rgb)*mix(vec3(1.),vT,smoothstep(.02,.08,D.z)),L.a);${TINT}`, '=normal_fragment_begin': 'float faceDirection=1.;vec3 normal,nonPerturbedNormal;{vec2 n=D.xy*2.-1.;normal=normalize((viewMatrix*vec4(vR*n.x+vec3(0.,n.y,0.)+vF*sqrt(max(0.,1.-dot(n,n))),0.)).xyz);nonPerturbedNormal=normal;}', '=normal_fragment_maps': '',
    lights_fragment_begin: THROUGH, aomap_fragment: SHADE, emissivemap_fragment: LAMPS,
  }, { treeC: plantMaps.treeC, treeD: plantMaps.treeD, ...near });
}

/** Street furniture. Part 1 glows at night, part 5 takes the colour of the instance. */
export function thingMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide });
  return build(m, 'dd-thing3', 'attribute vec3 aORM;attribute float aGlow;varying vec3 vO;varying float vG;varying vec4 vI,vWear;\n', WEAR_HEAD.replace('varying vec4 vWear;', '') + 'varying vec3 vO;varying float vG;varying vec4 vI,vWear;\n', { begin_vertex: 'vWear=vec4(position,1.-step(.5,aGlow)*step(aGlow,4.5));', '=color_vertex': `${INST}vO=aORM;vG=aGlow;vColor=vec4(color.rgb*(aGlow>4.5?vI.rgb:vec3(1.)),1.);` }, {
    color_fragment: `if(vI.a>1.5&&vG>4.5){
      // Stripes run across the local width and disappear before they alias.
      float bands=vWear.z*2.6;
      float stripe=smoothstep(-.15,.15,cos(bands*6.2831853))*(1.-smoothstep(.12,.45,fwidth(bands)));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.59,.45),stripe*.62);
    }
    {float up=smoothstep(.3,.9,inverseTransformDirection(normalize(vNormal),viewMatrix).y),d=n1(vW.xz*2.+vW.y)*.5+.5;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.29,.2),(.10+.14*up+uDust*.3)*d);}diffuseColor.rgb*=1.-.22*uWet;` + WEAR_COLOUR,
    roughnessmap_fragment: 'roughnessFactor=mix(mix(vO.y,.85,gWear),min(vO.y,.3),uWet*.6);', metalnessmap_fragment: 'metalnessFactor=vO.z*(1.-gWear);', aomap_fragment: 'reflectedLight.indirectSpecular*=vO.x*vO.x;', emissivemap_fragment: `${LAMPS}if(vG>.5&&vG<1.5)totalEmissiveRadiance+=vec3(1.,.8,.52)*uNight*mix(.5,4.,smoothstep(.2,.9,diffuseColor.g));`,
  });
}

/** Painted bars of a hatched area. They lie on the road, so they win against it at any distance. */
export function barMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .65, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  return build(m, 'dd-bars', '', '', {}, { color_fragment: '{float w=n1(vW.xz*3.)*.5+n1(vW.xz*11.)*.5;diffuseColor.rgb=diffuse*vColor.rgb*vec3(.60,.595,.565)*mix(.62,1.,smoothstep(.2,.55,w))*(1.-.4*uWet);}', emissivemap_fragment: LAMPS });
}
/** The boards of building sites: three pictures of 4.8 by 2.4 m beside each other, in three colours. The developer is invented. */
function printed() {
  const W = 512, H = 256, c = document.createElement('canvas'); c.width = W * 3; c.height = H * 3; const g = c.getContext('2d')!, tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const draw = () => {
    const say = (s: string, x: number, y: number, px: number, w: number, max: number) => { do g.font = `${w} ${px--}px "Readex Pro Variable", "Noto Naskh Arabic", Arial, sans-serif`; while (g.measureText(s).width > max && px > 10); g.fillText(s, x, y); };
    [['#12555a', '#e9dcc0', '#1d7177'], ['#8d3f22', '#f3e4cc', '#a9552f'], ['#1b2c50', '#e4d3a4', '#2b4374']].forEach(([a, b, m], r) => {
      const y = r * H; g.fillStyle = a; g.fillRect(0, y, W * 3, H); g.textAlign = 'center'; g.textBaseline = 'middle';
      // The name with a shell and a leaf as its mark.
      g.strokeStyle = b; g.lineWidth = 5; for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(92, y + 152); g.quadraticCurveTo(92 + k * 9, y + 112, 92 + k * 15, y + 92 + Math.abs(k) * 5); g.stroke(); }
      g.fillStyle = b; say('نجم الجسر للمساكن', 318, y + 92, 48, 600, 330); say('NAJM AL JISR HOMES', 318, y + 150, 36, 600, 340); g.fillRect(150, y + 184, 336, 4);
      // Towers and palms as a silhouette.
      g.fillStyle = m; for (let k = 0, x = W + 14; x < W * 2 - 40; k++) { const w = 26 + k * 37 % 34, h = 60 + k * 71 % 118; g.fillRect(x, y + H - h, w, h); g.fillStyle = a; for (let q = y + H - h + 10; q < y + H - 8; q += 13) for (let z = x + 5; z < x + w - 6; z += 9) g.fillRect(z, q, 5, 7); g.fillStyle = m; x += w + 7; } g.fillStyle = b; g.fillRect(W, y + H - 12, W, 12);
      for (const x of [W + 70, W + 250, W + 420]) { g.fillRect(x - 2, y + H - 62, 5, 52); g.lineWidth = 4; for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(x, y + H - 60); g.quadraticCurveTo(x + k * 7, y + H - 82 + Math.abs(k) * 3, x + k * 10, y + H - 66 + Math.abs(k) * 7); g.stroke(); } }
      g.fillStyle = b; say('منازل جديدة', W * 2.5, y + 88, 62, 600, 420); say('NEW HOMES', W * 2.5, y + 156, 54, 500, 420); g.fillStyle = m; g.fillRect(W * 2 + 20, y + 18, 8, H - 36); g.fillRect(W * 3 - 28, y + 18, 8, H - 36);
    }); tex.needsUpdate = true;
  };
  draw(); void Promise.all([500, 600].map(w => document.fonts?.load(`${w} 40px "Readex Pro Variable"`, 'Aأ5'))).then(draw, () => {}); return tex;
}
/** Hoarding round a building site: ribbed sheet metal in the colour of the instance, dust at the foot, galvanised posts and concrete feet. */
export function hoardingMaterial(): THREE.MeshStandardMaterial {
  const uPrint = { value: printed() };
  return build(new THREE.MeshStandardMaterial({ roughness: .55, metalness: .1 }), 'dd-hoarding', 'attribute float aKind;varying float vK;varying vec3 vP,vN;\n', 'varying float vK;varying vec3 vP,vN;uniform sampler2D uPrint;\n', { begin_vertex: 'vK=aKind;vP=position;vN=normal;' }, {
    color_fragment: '{float w=n1(vec2(vP.x+vW.x*.3,vP.y)*1.7),f=fwidth(vP.x),r=mix(1.,.86+.14*sin(vP.x*41.9),smoothstep(.09,.03,f));if(vK<.5&&diffuseColor.r<-.5){float n=floor(-diffuseColor.r-.5);vec2 q=vec2(.5-vP.x/4.84,vP.y/2.4),k=vec2(mod(n,3.),floor(n/3.));diffuseColor.rgb=(vN.z<-.5?textureGrad(uPrint,(vec2(k.x,2.-k.y)+clamp(q,.004,.996))/3.,dFdx(vP.xy)*vec2(.0689,.1389),dFdy(vP.xy)*vec2(.0689,.1389)).rgb:vec3(.62,.61,.58)*r)*(.90+.14*w)*mix(1.,r,.35);}else if(vK<.5)diffuseColor.rgb*=r*(.86+.2*w);else if(vK<1.5)diffuseColor.rgb=vec3(.36,.37,.37);else diffuseColor.rgb=vec3(.42,.40,.36)*(.8+.3*w);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.33,.22),clamp((1.-smoothstep(0.,.9,vP.y+w*.4))*.55+uDust*.25,0.,.8));diffuseColor.rgb*=1.-.22*uWet;}',
    normal_fragment_maps: 'if(vK<.5){float f=fwidth(vP.x),a=cos(vP.x*41.9)*.45*smoothstep(.09,.03,f);normal=normalize(normal+a*normalize(dFdx(-vViewPosition)*sign(dFdx(vP.x))+dFdy(-vViewPosition)*sign(dFdy(vP.x))*.001));}', emissivemap_fragment: LAMPS }, { uPrint });
}
/** Two ruts pressed into sand, darker in the middle, with small ridges of loose sand beside them. They fade at both ends. The colour of the instance is their strength. */
export function rutMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  return build(m, 'dd-ruts', 'varying vec2 vM;\n', 'varying vec2 vM;\n', { begin_vertex: 'vM=position.xz;' }, { color_fragment: '{float g=diffuseColor.r,n=n1(vW.xz*2.3),n2=n1(vW.xz*9.),d=abs(abs(vM.y)-.76)+(n-.5)*.07,rut=1.-smoothstep(.10,.20,d),rim=smoothstep(.13,.21,d)*(1.-smoothstep(.22,.42,d)),end=smoothstep(2.65,2.25,abs(vM.x)),f=fwidth(vM.x),tread=mix(1.,.8+.2*sin(vM.x*39.),smoothstep(.08,.03,f)*rut);diffuseColor.rgb=mix(vec3(.60,.49,.35),vec3(.33,.255,.17)*tread,rut)*(1.-.4*uWet);diffuseColor.a=g*end*(rut*(.42+.3*n2)+rim*.24*n);if(diffuseColor.a<.01)discard;}', emissivemap_fragment: LAMPS });
}
/** Welded wire mesh, 5 by 20 cm, as one sheet. A wire is thinner than a pixel from a few metres on, so the shader works out how much of the pixel it covers. Nothing flickers. */
export function wireMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x8e9290, roughness: .55, metalness: .4, side: THREE.DoubleSide, transparent: true, depthWrite: false });
  return build(m, 'dd-wire', 'varying vec2 vM;\n', 'varying vec2 vM;\nfloat wire(float x,float p,float w){float f=max(fwidth(x),1e-5),d=abs(fract(x/p+.5)-.5)*p;return f>p?w/p:clamp((w+f)*.5-d,0.,min(w,f))/f;}\n', { begin_vertex: 'vM=vec2(length(instanceMatrix[0].xyz)*uv.x,uv.y*length(instanceMatrix[1].xyz));' }, { color_fragment: '{float a=wire(vM.x,.05,.005),b=wire(vM.y,.2,.005);diffuseColor.a=1.-(1.-a)*(1.-b);if(diffuseColor.a<.004)discard;}', emissivemap_fragment: LAMPS });
}

/** Parked cars use the traffic models with lamps off. The seed decides how dusty a car is: some have stood for weeks. */
/** A dent from a crash: the fourth number of the state says where (eighths of a circle from the nose towards the right) and how deep. */
const DENT = '{int k=int(getIndirectIndex(gl_DrawID));float code=texelFetch(tState,ivec2(k%64,k/64),0).w,st=floor(code/8.),dn=code-st*8.;if(dn>0.&&vP!=7.){float an=floor(dn)*.785398;vec2 d=vec2(cos(an),sin(an)),q=position.xz/vec2(2.2,.92);float w=smoothstep(.5,1.,dot(normalize(q),d))*smoothstep(.55,.95,length(q))*step(.2,position.y)*step(position.y,1.5),j=fract(sin(dot(floor(position.xz*7.+position.y*5.),vec2(12.9,78.2)))*437.5);transformed.xz-=d*fract(dn)*w*(.3+.35*j);if(vP==1.)vColor.rgb*=1.-w*fract(dn)*(.5+j);if(w>.4&&(vP==3.||vP==4.))vColor.rgb*=.08;}if(st>=2.){float h=smoothstep(.7,.95,position.y)*smoothstep(.9,1.25,position.x)*(1.-smoothstep(1.9,2.3,position.x))*(1.-smoothstep(.6,.85,abs(position.z)));transformed.y+=h*(.2+.05*sin(position.z*13.));}if(st>=3.){float n=fract(sin(dot(floor(position.xz*5.),vec2(12.9,78.2)))*437.5),f=st>3.5?1.:smoothstep(-.2,1.4,position.x);vColor.rgb=mix(vColor.rgb,vec3(.018,.015,.013)+vec3(.05,.025,.01)*step(.8,n),f*(st>3.5?.96:.75));}}';
/** Lacquer of cars in traffic and at the kerb: the mirrored street of finish.ts in the one reflection these cars have. A smooth fixed colour is lacquer too: taxis, buses and police cars have no paint of their own. */
/** Light livery colours (taxi, bus, police) get a stronger mirror than paint: on cream by day nothing else shows. */
const LACQUER = '(vP==1.||(vP<.5&&vO.y<.315&&vO.z<.12))';
const COAT: Part = {
  lights_physical_fragment: `if(${LACQUER}){material.specularColor=vec3(uGloss.x*(vP<.5?1.7:.8)*(1.-dirt*.8));material.specularColorBlended=mix(material.specularColor,diffuseColor.rgb,metalnessFactor);}`,
  lights_fragment_maps: `if(${LACQUER}){vec3 cR=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix);radiance=radiance*.7*ddStreet(cR)+ddCity(cR)*.7;}`,
};
/**
 * Every vehicle, moving or parked. aPart: 0 fixed colour, 1 paint, 2 glass, 3 headlamp, 4 rear lamp, 5 and 6 left and right indicator, 7 wheel (turns about aHub), 8 beacon, 9 lit face, 10 driver.
 * One texel of state per instance: bits (brake 1, left 2, right 4, siren 8, or -1 for a parked car), light 0 to 1, metres driven.
 */
export function fleetMaterial(state: THREE.DataTexture): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1.5, shadowSide: THREE.DoubleSide /* bodies are open below: with one side only, the sun drew stripes into the shadow under a car */ }), V = 'attribute vec3 aORM;attribute float aPart;attribute vec2 aHub;uniform sampler2D tState;varying vec3 vO,vL;varying vec4 vI;varying vec2 vU;flat varying vec3 vS;flat varying float vP;\n';
  return build(m, 'dd-fleet10', V, 'uniform vec2 uBeacon;uniform sampler2D tPlates;varying vec3 vO,vL;varying vec4 vI;varying vec2 vU;flat varying vec3 vS;flat varying float vP;\n'+STREET+CITY+'float bit(float n){return mod(floor(vS.x/n),2.);}\n', {
    '=color_vertex': `${INST}vO=aORM;vP=floor(aPart+.5);{int k=int(getIndirectIndex(gl_DrawID));vS=texelFetch(tState,ivec2(k%64,k/64),0).xyz;}vColor=vec4(color.rgb*(vP==1.?vI.rgb:vec3(1.)),1.);`,
    beginnormal_vertex: 'float wA=0.;if(vP==7.&&vS.x>=0.){wA=-vS.z/max(aHub.y,.1);objectNormal.xy=mat2(cos(wA),sin(wA),-sin(wA),cos(wA))*objectNormal.xy;}',
    begin_vertex: 'if(vP==7.&&vS.x>=0.)transformed.xy=aHub+mat2(cos(wA),sin(wA),-sin(wA),cos(wA))*(transformed.xy-aHub);if(vP==10.&&vS.x<0.)transformed=vec3(0.,.4,0.);vL=position;vU=vec2(-1.);if(vP==9.&&aHub.x>.5){float k=floor(fract(vI.a*917.31+vI.r*7.7)*128.);vU=(vec2(mod(k,8.),15.-floor(k/8.))+clamp(aHub-1.,0.,1.))/vec2(8.,16.);}'+DENT,
  }, {
    color_fragment: `if(vU.x>=0.)diffuseColor.rgb=texture2D(tPlates,vU).rgb*.86;float dirt;{vec3 w=inverseTransformDirection(normalize(vNormal),viewMatrix);dirt=clamp(vI.a*vI.a*vI.a*vI.a*(.12+.45*smoothstep(.2,.95,w.y))+uDust*.4,0.,.75)*(.6+.4*n1(vW.xz*3.+vW.y*2.))*(1.-.7*uWet);if(vS.x>=0.)dirt*=.5;if(${LACQUER}){dirt=max(dirt,smoothstep(.62,.25,vL.y)*(.15+.3*n1(vL.xy*6.))*(1.-.7*uWet));float sl=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));diffuseColor.rgb*=1.-.22*sl*sl;}diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.32,.22),dirt*.62);}`,
    roughnessmap_fragment: `roughnessFactor=mix(${LACQUER}?.17:min(vO.y,max(.2,vO.y*.75)),.7,dirt*.8);`, metalnessmap_fragment: 'metalnessFactor=vO.z*(1.-dirt)*(vP==7.?.4:1.);', aomap_fragment: 'reflectedLight.indirectDiffuse*=vO.x;reflectedLight.indirectSpecular*=vO.x*vO.x;',
    emissivemap_fragment: /* glsl */`${LAMPS.replace('.13', '.055')}if(vP==9.)totalEmissiveRadiance+=vU.x>=0.?diffuseColor.rgb*(vS.x>=0.?.5*vS.y:0.)*uNight:vColor.rgb*(.15+1.6*uNight)*(vO.y>.6?.25+.85*pow(.5+.5*dot(inverseTransformDirection(normalize(vNormal),viewMatrix),vec3(.45,.75,.48)),1.5):1.);
if(vS.x>=0.&&vP>2.5&&vP<8.5){float e=vS.y;if(vP==3.)totalEmissiveRadiance+=(vColor.r-vColor.b>.3?vColor.rgb:vColor.rgb*vec3(1.,.95,.86))*(.08+e*3.5);
else if(vP==4.)totalEmissiveRadiance+=vec3(1.,mix(.012,.05,uNight),mix(.008,.03,uNight))*(.25+vColor.r)*(.08+e*1.+bit(1.)*5.)+vec3(.9)*uNight*bit(1.)*vColor.r;
else if(vP==5.)totalEmissiveRadiance+=vec3(1.,.42,.03)*bit(2.)*3.5;else if(vP==6.)totalEmissiveRadiance+=vec3(1.,.42,.03)*bit(4.)*3.5;
else if(vP==8.)totalEmissiveRadiance+=pow(vColor.rgb,vec3(.8))*(.15+bit(8.)*7.*(vColor.r>vColor.b?uBeacon.x:uBeacon.y));}`,
    ...COAT,
  }, { ...gloss, uLive: { value: 0 }, tState: { value: state }, tPlates: { value: plateSheet() } });
}
/** Panes of the near vehicles. The windscreen is clear, the other panes are tinted, as most cars here have them. */
export function fleetGlass(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x06080a, roughness: .04, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 1.7 });
  return build(m, 'dd-fleet-glass', 'attribute float aPart;flat varying float vP;varying float vC;\n', 'flat varying float vP;varying float vC;\n', { beginnormal_vertex: 'vC=smoothstep(.2,.35,objectNormal.x);vP=floor(aPart+.5);' }, { color_fragment: 'diffuseColor.a=mix(.62,.2,vC);if(vP==3.)diffuseColor.a=.04;else if(vP==4.)diffuseColor=vec4(.16,.004,.005,.5);{float f=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),4.);diffuseColor.a=mix(diffuseColor.a,.92,f*.8);}' });
}

/** Painted and dusty things in a batch with aORM and aPart. */
export function parkedMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1.6 });
  return build(m, 'dd-parked7', 'attribute vec3 aORM;attribute float aPart;varying vec3 vO;varying vec4 vI;flat varying float vP;\n', 'varying vec3 vO;varying vec4 vI;flat varying float vP;\n' + STREET + CITY, { '=color_vertex': `${INST}vO=aORM;vP=floor(aPart+.5);vColor=vec4(color.rgb*(abs(aPart-1.)<.5?vI.rgb:vec3(1.)),1.);` }, {
    color_fragment: `float dirt;{vec3 w=inverseTransformDirection(normalize(vNormal),viewMatrix);dirt=clamp(vI.a*vI.a*vI.a*vI.a*(.12+.45*smoothstep(.2,.95,w.y))+uDust*.4,0.,.75)*(.6+.4*n1(vW.xz*3.+vW.y*2.))*(1.-.7*uWet);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.32,.22),dirt*.62);}`,
    roughnessmap_fragment: 'roughnessFactor=mix(min(vO.y,max(.2,vO.y*.75)),.7,dirt*.8);', metalnessmap_fragment: 'metalnessFactor=vO.z*(1.-dirt)*(vP==7.?.4:1.);', aomap_fragment: 'reflectedLight.indirectDiffuse*=vO.x;reflectedLight.indirectSpecular*=vO.x*vO.x;', emissivemap_fragment: LAMPS.replace('.13', '.055'), ...COAT,
  }, { ...gloss, uLive: { value: 0 } });
}

/** Marked parking bays. aSize: width and length in metres, seed. aKind 1 is the concrete wheel stop, 2 the sandy shoulder. */
export function bayMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  return build(m, 'dd-bay', 'attribute vec3 aSize;attribute float aKind;varying vec3 vP,vZ;varying float vK;\n', 'varying vec3 vP,vZ;varying float vK;uniform sampler2D t_asphalt,n_asphalt;float gR;\n', { begin_vertex: 'vP=vec3(position.x*aSize.y,position.y,position.z*aSize.x);vZ=aSize;vK=aKind;' }, {
    map_fragment: /* glsl */`{vec2 p=vW.xz;vec3 a=texture2D(t_asphalt,p/4.).rgb/vec3(${SETS.asphalt.mean.join(',')});vec4 q=texture2D(n_asphalt,p/4.);gR=q.z;float big=n1(p*.21),mid=n1(p*1.7),e=fwidth(vP.z)+.004,ex=fwidth(vP.x)+.004;
vec3 c=vec3(.118,.112,.104)*a*(.82+.36*big);c=mix(c,vec3(.30,.245,.17),smoothstep(.5,.95,mid)*.35);
/* oil under the engine */ float oil=smoothstep(.55,.1,length((vP.xz-vec2(vZ.y*.24,0.))*vec2(.8,1.1)+(mid-.5)*.35))*step(.45,fract(vZ.z*17.));c*=1.-.5*oil;gR=mix(gR,.5,oil*.6);
float side=1.-smoothstep(.055-e,.055+e,vZ.x*.5-abs(vP.z)),back=1.-smoothstep(.10-ex,.10+ex,vZ.y*.5-vP.x),wear=smoothstep(.12,.46,n1(p*9.)*.55+n1(p*2.3)*.45+.12*fract(vZ.z*31.)),w=max(side,back)*step(-vZ.y*.5+.25,vP.x)*wear;
c=mix(c,vec3(.60,.59,.55)*(.8+.3*mid),w*.9);if(vK>1.5){float q=clamp(-vP.y/.3,0.,1.);c=mix(c,vec3(.36,.30,.22)*(.75+.3*mid)*mix(vec3(1.),a,.5),smoothstep(0.,.35,q+(mid-.5)*.3));}else if(vK>.5)c=vec3(.46,.43,.38)*(.75+.4*mid);
diffuseColor.rgb=mix(c,vec3(.42,.33,.22),uDust*.4*mid)*(1.-.45*uWet);}`,
    roughnessmap_fragment: 'roughnessFactor=mix(gR,.34,uWet*smoothstep(.42,.74,n1(vW.xz*.6)));', emissivemap_fragment: LAMPS,
  }, { t_asphalt: maps.t_asphalt, n_asphalt: maps.n_asphalt });
}

/** Street names on the blue boards. aCell picks the row and column in the shared picture. */
export function nameMaterial(map: THREE.Texture): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map, roughness: .35 }); return build(m, 'dd-name', 'attribute vec2 aCell;\n', '', { uv_vertex: 'vMapUv=vec2((uv.x+aCell.x)*.5,1.-(1.-uv.y+aCell.y)*.15625);' }, { emissivemap_fragment: 'totalEmissiveRadiance+=diffuseColor.rgb*.25*uNight;' });
}

/** Light that falls out of the shops onto the ground at night: one flat piece in front of each shop. It makes the floor brighter and keeps its picture, so it needs to know nothing about the floor. It is drawn before the dark patches under cars and people. */
export function shopLight(n: number): THREE.InstancedMesh {
  const g = new THREE.PlaneGeometry(1, 1, 6, 1).rotateX(-Math.PI / 2).translate(.5, 0, 0).scale(13, 1, 7.6); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide, uniforms: { uNight: env.uNight },
    // The piece comes 4.5 % closer to the eye along the line of sight. So kerbs and small slopes do not cut it, and on the screen it stays where it is.
    vertexShader: 'attribute vec2 aSeed;varying vec4 vL;void main(){vL=vec4(position.x,position.z,aSeed);vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);p.xyz*=.955;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform float uNight;varying vec4 vL;void main(){float d=vL.x,a=1./(1.+d*d*.05)*(1.-smoothstep(3.,13.,d))*smoothstep(3.8,1.6-min(d*.12,1.),abs(vL.y))*smoothstep(-.05,.25,d);vec3 c=mix(vec3(1.,.80,.56),vec3(.88,.96,1.),step(1.-vL.w,fract(vL.z*7.3)));gl_FragColor=vec4(c*a*uNight*(3.2+1.8*fract(vL.z*31.7)),1.);}' });
  const o = new THREE.InstancedMesh(g, m, n); o.count = 0; o.frustumCulled = false; o.renderOrder = .5; return o;
}
