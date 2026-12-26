import * as THREE from 'three';
import type { Tile } from '../core/types';
import type { Scene3 } from './scene';
import { BIG_SHADOW } from './sun';
import { NIGHT_AIR, SKY_ORDER } from './sky';

/**
 * Open water, near and far: two wave layers from art/textures/make_water.py, the sky, the city and the lamps mirrored in them, colour from Sentinel-2, foam and wet sand at the shore.
 * Every wave size divides 100 m, so the pattern stays in place when the render origin moves.
 */
const AT = 4000, LINE = 512, one = (r: number, g: number, b: number, a: number) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };
export const waterU = {
  /** water colour of the emirate, its place on the map (x, y, w, h), and the map place of the render origin */
  uSea: { value: one(26, 32, 34, 190) as THREE.Texture }, uSeaBox: { value: new THREE.Vector4(-66000, -70000, 159000, 85000) }, uOrg: { value: new THREE.Vector2() },
  /** distance to the shore in metres (water is positive) and 1 where the shore is a beach, for 4 x 4 map squares around the camera */
  uShore: { value: one(255, 0, 0, 0) as THREE.Texture }, uShoreOn: { value: 0 },
  /** height and light of the city in every direction */
  uLine: { value: one(0, 0, 0, 0) as THREE.Texture },
  uMir: { value: one(0, 0, 0, 0) as THREE.Texture }, uMirM: { value: new THREE.Matrix4() }, uMirY: { value: 0 }, uMirOn: { value: 0 }, uMirP: { value: 500 },
  /** boats that make a wake: x and z in render space, heading from north, speed */
  uBoat: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uBoats: { value: 0 },
};

/** Distance to the shore for sand and water. x: metres, y: beach. Needs uShore, uShoreOn, uOrg. */
export const SHORE = 'uniform sampler2D uShore;uniform float uShoreOn;uniform vec2 uOrg;\n#define SHORE_AT(p) texture2D(uShore,((p)+vec2(uOrg.x,-uOrg.y))/4000.).xy\n';
export const WATER_LIB = /* glsl */`#define WAVE_B .953
${SHORE}uniform sampler2D uSea,uLine,uMir;uniform vec4 uSeaBox;uniform mat4 uMirM;uniform float uMirY,uMirOn,uMirP,uClear;uniform vec3 uZen,uHor,uSunC,uSunV,uGnd,uAir,uCSun,uCSky,uCLow;uniform sampler2D uPa,uPb;uniform float uPk,uPOn,uCHaze;uniform vec4 uBoat[6];uniform float uBoats;
vec2 wN=vec2(0.);float wS=0.,wF=0.,wW=1.;
vec2 wsl(vec4 v,float S){return vec2(v.x-.5,.5-v.y)*10.*S;}
// share of the slope that the mip levels swallow. e counts levels below 4096 px. It comes back as roughness
float wlost(float e,float a,float b){return 1.-exp(-b*max(e-a,0.));}
vec3 wlamps(vec3 r,float s){ if(uNight<.02) return vec3(0.); float y=max(r.y,0.),az=atan(r.x,-r.z)/6.2831853+.5; vec4 l=texture2D(uLine,vec2(az,.5)); float u=az*760.,i=floor(u),f=fract(u)-.5,g=az*190.,j=floor(g),q=fract(g)-.5,h=h21(vec2(i,5.)),m=h21(vec2(j,9.));
 vec3 a=(h<.66?vec3(1.,.62,.28):h<.92?vec3(1.,.86,.66):vec3(.45,.72,1.))*exp(-f*f*30.)*smoothstep(.55,1.,h21(vec2(i,2.)))*1.3+(m<.75?vec3(1.,.68,.34):vec3(.55,.75,1.))*exp(-q*q*14.)*smoothstep(.62,1.,h21(vec2(j,4.)))*.8;
 return a*uNight*(.10+l.g)*smoothstep(0.,.03,l.r)*exp(-y/(.03+l.r*.35+s*.8)); }
${NIGHT_AIR}
vec3 wsky(vec3 r,float s){ float y=max(r.y,0.),c=max(dot(r,uSunV),0.); vec3 k=mix(uZen*uAir.x,uHor*uAir.y,pow(1.-y,uAir.z))+nightAir(r,y,c)+uSunC*(.030*pow(c,5.)+.075*pow(c,mix(40.,14.,min(1.,s*6.)))+.10*pow(c,mix(420.,40.,min(1.,s*6.))))*(.35+.65*uClear);
 if(uPOn>.5){ vec2 q=vec2(fract(atan(r.x,r.z)*.15915494),pow(y,.58823529)); vec4 e=mix(textureLod(uPa,q,0.),textureLod(uPb,q,0.),uPk); vec3 cc=uCSun*e.r*e.r*2.*(1.+2.6*pow(c,9.)*(1.-.75*e.a))+mix(uCLow,uCSky,e.g); k=mix(k,mix(k,cc,exp(-uCHaze*1150./(y+.006))),e.a); }
 float az=atan(r.x,-r.z)/6.2831853+.5; vec4 l=texture2D(uLine,vec2(az,.5)); float w=.012+s*1.1,b=smoothstep(l.r+w,l.r-w,y)*smoothstep(0.,.02,l.r);
 vec3 wall=mix(uGnd*1.05,uHor*.62,.25+.6*l.b); k=mix(k,wall,b*.8);
 return k; }
`;
/** Slope of the water in wN, slope lost to distance in wS (as a deviation), foam in wF, and the colour of the water body. */
export const WATER = /* glsl */`{ vec2 p=vW.xz,X=dFdx(p),Y=dFdy(p),G=p+vec2(uOrg.x,-uOrg.y); float dist=length(vViewPosition),t=uTime,lx=length(X),ly=length(Y),foot=max(min(lx,ly),max(lx,ly)/8.);
 vec4 sea=texture2D(uSea,(vec2(G.x,-G.y)-uSeaBox.xy)/uSeaBox.zw); float op=clamp(sea.a*2.-1.,0.,1.); vec3 body=sea.rgb/3.;
 float wind=1.+uWet*.5+uDust*.7,gu=wn(p+t*vec2(1.6,1.2),.006),gust=smoothstep(.18,.80,gu*.7+wn(p+t*vec2(2.1,1.6),.022)*.3),d=64.,be=0.;
 float aS=mix(.085,.40,op)*wind*(.75+.5*gust),aB=mix(.040,.075,op)*wind*(.45+1.1*gust);
#if QUALITY>1
 if(uShoreOn>.5&&dist<1900.){ vec2 s=SHORE_AT(p); be=s.y; d=max(s.x-10.2*be,0.); }
#endif
 vec2 q=vec2(.8*p.x+.6*p.y,.8*p.y-.6*p.x),q2=vec2(.6*p.x-.8*p.y,.6*p.y+.8*p.x);
 vec4 a=texture2D(n_sea,vec2(p.x,-p.y)/100.-t*vec2(.026,-.013)),c=texture2D(n_water,vec2(p.x,-p.y)/12.5+t*vec2(.022,-.061)); float e=log2(max(foot*40.96,4096./float(textureSize(n_sea,0).x))),ew=log2(max(foot*327.7,4096./float(textureSize(n_water,0).x)));
 vec2 n=wsl(a,.2847)*aS+wsl(c,WAVE_B)*aB; float v=aS*aS*.081*wlost(e,.6,.45)+aB*aB*WAVE_B*WAVE_B*wlost(ew,1.7,.48),hh=(a.b-.5)*8.,cr=a.a;
#if QUALITY>1
 vec4 b=texture2D(n_sea,vec2(q.x,-q.y)/33.33333-t*vec2(.052,.021)),k=texture2D(n_water,vec2(q2.x,-q2.y)/5.+t*vec2(.09,.11)); vec2 s1=wsl(b,.2847)*aS*.62,s2=wsl(k,WAVE_B)*aB*.75;
 n+=vec2(.8*s1.x-.6*s1.y,.6*s1.x+.8*s1.y)+vec2(.6*s2.x+.8*s2.y,.6*s2.y-.8*s2.x); v+=aS*aS*.031*wlost(e+1.58,.6,.45)+aB*aB*WAVE_B*WAVE_B*.56*wlost(ew+1.32,1.7,.48); hh=hh*.8+(b.b-.5)*3.; cr=max(cr,b.a*.8);
#endif
 float fo=op*smoothstep(.62,.95,gust*wind*.8+cr*.45)*cr*.75, near=1.-smoothstep(.6,3.5,foot);
 body*=1.+.16*clamp(hh,-2.,2.5)*mix(.4,1.,op); body=mix(body,vec3(.13,.115,.085),uDust*.4);
#if QUALITY>1
 if(d<60.){ float sand=be*exp(-d/15.); body=mix(body,vec3(.190,.225,.165),sand*.78); body*=mix(1.,.72,(1.-be)*exp(-d/2.5)); 
  if(near>0.){ float la=c.b*.55+k.b*.45,lace=smoothstep(.44,.66,la*.62+texture2D(n_water,p/2.5+t*.01).b*.38+.16*(b.b-.5));
   if(be>.02&&d<42.){ vec2 o=vec2(2.5,0.),gd=vec2(SHORE_AT(p+o.xy).x-SHORE_AT(p-o.xy).x,SHORE_AT(p+o.yx).x-SHORE_AT(p-o.yx).x)/5.; float w=wn(p,.02),ph=d/11.5+t/6.8+w*1.6,id=floor(ph),f=ph-id,am=be*(1.-smoothstep(10.,38.,d))*smoothstep(1.2,5.,d)*smoothstep(.25,.62,wn(p+id*37.,.03)+.25*exp(-d/12.));
    n+=gd*am*near*(smoothstep(0.,.10,f)*(1.-smoothstep(.10,.34,f)))*-.42; body*=1.+am*.5*smoothstep(.02,.12,f)*(1.-smoothstep(.12,.3,f));
    float up=1.1+1.6*(.5+.5*sin(t*.92+w*21.)); fo=max(fo,near*max(am*smoothstep(.0,.05,f)*mix(1.-smoothstep(.05,.16,f),lace*(1.-smoothstep(.12,.62,f)),.62),be*smoothstep(up+.9,up-.5,d)*mix(.35,1.,lace)*.85)); }
   fo=max(fo,(1.-be)*near*.62*smoothstep(1.15,.12,d+.75*(1.-la)+.12*sin(t*1.7+p.x*1.3+p.y*.9))*smoothstep(.40,.60,la+.16)); } }
 for(int i=0;i<6;i++){ if(float(i)>=uBoats) break; vec4 o=uBoat[i]; vec2 r=p-o.xy,f=vec2(sin(o.z),-cos(o.z)); float al=-dot(r,f),ac=r.x*f.y-r.y*f.x,sp=min(1.,o.w/3.); if(al>-6.&&al<95.&&abs(ac)<40.&&sp>.05){ float arm=max(al+3.,0.)*.34,x=abs(ac)-arm,fd=sp*exp(-al/30.)*smoothstep(-4.,2.,al)*near;
  float cu=sin(x*2.6-al*.9)*exp(-x*x/(1.2+al*.10)); n+=vec2(f.y,-f.x)*sign(ac)*cu*fd*.30; n+=f*sin(al*2.1)*exp(-ac*ac/(2.+al*.25))*fd*.12;
  float la=c.b*.5+k.b*.5; fo=max(fo,fd*(exp(-x*x/.09)*exp(-al/9.)*.8+exp(-ac*ac/(.35+al*.03))*exp(-al/12.))*smoothstep(.42,.62,la+.10*fd)); } }
#endif
 wN=n; wS=sqrt(v); wF=clamp(fo,0.,1.); gB=vec3(-n.x,0.,-n.y); gRough=mix(sqrt(clamp(1.35*wS+.012,.012,1.)),.85,wF); diffuseColor.rgb=mix(body,vec3(.74,.77,.76),wF); }`;
/** Replaces the mirror light of the surroundings: Fresnel over rough water (Bruneton 2010), the picture of the nearest water level when there is one, else sky and skyline. */
export const WATER_LIGHT = /* glsl */`if(wW>.004){ vec3 V=normalize(cameraPosition-vW),N=normalize(vec3(-wN.x,1.,-wN.y)); float c=dot(V,N); if(c<.03){ N=normalize(N+V*(.03-c)); c=.03; }
 float s=wS,F=.02+.98*pow(1.-c,5.*exp(-2.69*s))/(1.+22.7*pow(s,1.5)); vec3 R=reflect(-V,N); R.y=sqrt(R.y*R.y+1.6*s*s+.00001); R=normalize(R); vec3 L=wsky(R,s);
#if QUALITY>1
 if(uMirOn>.01&&abs(vW.y-uMirY)<.35){ vec3 A=vec3(0.); float W=0.,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5,lod=clamp(log2(1.+s*uMirP*.34),0.,4.);
  for(int i=0;i<5;i++){ float o=(float(i)-1.6+j)*.62*s*2.; vec3 r=R; r.y=abs(r.y+o)+.0005; vec4 q=uMirM*vec4(vW+normalize(r)*45.,1.); vec2 u=q.xy/q.w,g=min(u,1.-u); float m=smoothstep(0.,.07,min(g.x,g.y))*step(0.,q.w),k=(i==1||i==2)?1.:.6; A+=k*mix(L,min(textureLod(uMir,u,lod).rgb,vec3(12.)),m); W+=k; }
  L=mix(L,A/W,uMirOn*(1.-smoothstep(500.,1100.,length(vViewPosition)))); }
#endif
 L+=wlamps(R,s)*.9; vec3 own=L*F*(1.-wF); reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,own,wW); reflectedLight.directSpecular*=mix(1.,.55*(1.-wF),wW); reflectedLight.directDiffuse*=mix(1.,1.-F*(1.-wF),wW); }`;

const boats = new Map<string, { x: number; z: number; a: number; speed: number; at: number }>(), PV = new THREE.Vector3(), DV = new THREE.Vector3();
/** A boat tells where it is every frame, in the space of its parent: place, turn round the upright axis (bow at +x), metres a second. The water draws the wake. False: this tier has none. */
export function wakeOf(key: string, parent: THREE.Object3D, x: number, z: number, yaw: number, speed: number) { if (!waterU.uShoreOn.value) return false; PV.set(x, 0, z).applyMatrix4(parent.matrixWorld); DV.set(Math.cos(yaw), 0, -Math.sin(yaw)).transformDirection(parent.matrixWorld); boats.set(key, { x: PV.x, z: PV.z, a: Math.atan2(DV.x, -DV.z), speed, at: performance.now() }); return true; }

type Seg = Float32Array; // x0, y0, x1, y1, beach
interface Coast { seg: Seg; wet: Uint8Array; sand: THREE.BufferGeometry | null }
const inTile = (r: Float32Array[], n: number, out: Uint8Array) => { // even-odd fill of one polygon, local metres, row 0 is the north edge
  const k = 1000 / n; let lo = 1e9, hi = -1e9; const a = r[0]; for (let i = 1; i < a.length; i += 2) { if (a[i] < lo) lo = a[i]; if (a[i] > hi) hi = a[i]; }
  for (let j = Math.max(0, Math.floor((1000 - hi) / k)); j < Math.min(n, Math.ceil((1000 - lo) / k)); j++) { const y = 1000 - (j + .5) * k, X: number[] = []; for (const q of r) for (let i = 0, l = q.length - 2; i < q.length; l = i, i += 2) if (q[i + 1] > y !== q[l + 1] > y) X.push(q[i] + (y - q[i + 1]) / (q[l + 1] - q[i + 1]) * (q[l] - q[i])); X.sort((x, z) => x - z); for (let i = 0; i + 1 < X.length; i += 2) out.fill(1, j * n + Math.max(0, Math.ceil(X[i] / k - .5)), j * n + Math.min(n, Math.ceil(X[i + 1] / k - .5))); }
};
const edge = (a: number, b: number) => a < .2 && b < .2 || a > 999.8 && b > 999.8;
/** Paved, homes, industry, airport, building site, rock, parking: a shore in front of these is built. */
const HARD = new Set([3, 4, 5, 6, 9, 10, 11]);
/** Shore lines of one tile. Lines with water on both sides are seams of the map data. A beach is a shore of the open sea, 320 m of water in front, with nothing built behind it: the sand itself is seldom drawn in the map. */
function coast(t: Tile, n: number, ground: (x: number, y: number) => number): Coast {
  const wet = new Uint8Array(n * n), hard = new Uint8Array(n * n), s: number[] = [], pos: number[] = [], nor: number[] = [], uv: number[] = [], ix: number[] = [], at = (m: Uint8Array, x: number, y: number) => { const i = Math.floor(x * n / 1000), j = Math.floor((1000 - y) * n / 1000); return i < 0 || j < 0 || i >= n || j >= n ? -1 : m[j * n + i]; };
  if (!t.water.length) return { seg: new Float32Array(0), wet, sand: null }; for (const w of t.water) inTile(w.rings, n, wet); for (const g of t.ground) if (HARD.has(g.k)) inTile(g.rings, n, hard);
  for (const w of t.water) for (const r of w.rings) { const N = r.length / 2, sea = new Float32Array(N * 2), beach = new Uint8Array(N); for (let i = 0; i < r.length; i += 2) {
    const c = (i + 2) % r.length, x0 = r[i], y0 = r[i + 1], x1 = r[c], y1 = r[c + 1]; if (edge(x0, x1) || edge(y0, y1)) continue; const l = Math.hypot(x1 - x0, y1 - y0); if (l < .05) continue;
    const nx = (y1 - y0) / l, ny = -(x1 - x0) / l, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, p = at(wet, mx + nx * 3, my + ny * 3), q = at(wet, mx - nx * 3, my - ny * 3); if (p === 1 && q === 1) continue; const k = p === 1 ? -1 : 1; let b = 1; for (const e of [4, 11, 20]) if (at(hard, mx + nx * e * k, my + ny * e * k) === 1) b = 0; for (const e of [40, 120, 220, 320]) if (at(wet, mx - nx * e * k, my - ny * e * k) === 0) b = 0;
    s.push(x0, y0, x1, y1, b); beach[i / 2] = b; sea[i] = -nx * k; sea[i + 1] = -ny * k;
  }
  // The sand of a beach goes on past the edge of the map and under the water: 10.2 m out it meets the level.
  const at2 = (i: number) => { const h = (i + N - 1) % N; let x = sea[i * 2], y = sea[i * 2 + 1]; if (sea[h * 2] || sea[h * 2 + 1]) { x += sea[h * 2]; y += sea[h * 2 + 1]; } const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  for (let i = 0; i < N; i++) { if (!beach[i]) continue; const c = (i + 1) % N, a = at2(i), e = beach[c] || sea[c * 2] || sea[c * 2 + 1] ? at2(c) : [sea[i * 2], sea[i * 2 + 1]], X = r[i * 2], Y = r[i * 2 + 1], U = r[c * 2] - X, V = r[c * 2 + 1] - Y, m = Math.max(1, Math.ceil(Math.hypot(U, V) / 14)); for (let j = 0; j <= m; j++) {
    const f = j / m, x = X + U * f, y = Y + V * f, nx = a[0] + (e[0] - a[0]) * f, ny = a[1] + (e[1] - a[1]) * f, g = ground(x, y), h = g - w.z, b = pos.length / 3; for (const [o, z, u] of [[-.8, g - .02, 0], [0, g + .02, .02], [3, w.z + h * .78, .10], [6.8, w.z + h * .34, .14], [10.2, w.z, .11], [17, w.z - .75, .1]]) { const q = x + nx * o, v = y + ny * o; pos.push(q, z, -v); nor.push(nx * u, Math.sqrt(1 - u * u), -ny * u); uv.push(q / 1000, v / 1000); } if (j) for (let k = 0; k < 5; k++) ix.push(b - 6 + k, b - 5 + k, b + k, b + k, b - 5 + k, b + 1 + k); } } }
  let sand: THREE.BufferGeometry | null = null; if (pos.length) { sand = new THREE.BufferGeometry(); sand.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sand.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); sand.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sand.setAttribute('aOpen', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3).fill(1), 1));
    for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3]; if ((pos[b] - pos[a]) * (pos[c + 2] - pos[a + 2]) - (pos[b + 2] - pos[a + 2]) * (pos[c] - pos[a]) > 0) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; } sand.setIndex(ix); }
  return { seg: Float32Array.from(s), wet, sand };
}
const F16 = THREE.DataUtils.toHalfFloat, FARSEA = F16(64);
/** Signed distance to the nearest shore line, from the lines of the tile and its neighbours. Two sweeps carry the nearest line from cell to cell. */
function* field(t: Tile, n: number, wet: Uint8Array, of: (dx: number, dy: number) => Seg | null): Generator<void, Uint16Array> {
  const out = new Uint16Array(n * n * 2), S: number[] = [], k = 1000 / n; for (let dx = -1; dx < 2; dx++) for (let dy = -1; dy < 2; dy++) { const g = of(dx, dy); yield; if (!g) continue; for (let i = 0; i < g.length; i += 5) { const a = g[i] + dx * 1000, b = g[i + 1] + dy * 1000, c = g[i + 2] + dx * 1000, d = g[i + 3] + dy * 1000; if (Math.max(a, c) < -60 || Math.min(a, c) > 1060 || Math.max(b, d) < -60 || Math.min(b, d) > 1060) continue; S.push(a, 1000 - b, c, 1000 - d, g[i + 4]); } } void t;
  if (!S.length) { for (let i = 0; i < n * n; i++) out[i * 2] = wet[i] ? FARSEA : F16(-64); return out; }
  const s = Float32Array.from(S), id = new Int32Array(n * n).fill(-1), D = new Float32Array(n * n).fill(1e9); let hit = 0;
  const q = (x: number, y: number, i: number) => { const a = s[i], b = s[i + 1], u = s[i + 2] - a, v = s[i + 3] - b, w = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v))), e = x - a - u * w, f = y - b - v * w; return e * e + f * f; };
  const tryAt = (i: number, j: number, g: number) => { const o = j * n + i, d = q((i + .5) * k, (j + .5) * k, g); if (d < D[o]) { D[o] = d; id[o] = g; } };
  for (let g = 0; g < s.length; g += 5) { const l = Math.hypot(s[g + 2] - s[g], s[g + 3] - s[g + 1]), m = Math.max(1, Math.ceil(l / k)); for (let e = 0; e <= m; e++) { const i0 = Math.floor((s[g] + (s[g + 2] - s[g]) * e / m) / k), j0 = Math.floor((s[g + 1] + (s[g + 3] - s[g + 1]) * e / m) / k); for (let j = Math.max(0, j0 - 1); j <= Math.min(n - 1, j0 + 1); j++) for (let i = Math.max(0, i0 - 1); i <= Math.min(n - 1, i0 + 1); i++) tryAt(i, j, g); } if (++hit % 400 === 0) yield; }
  // Lines of a neighbour lie outside the grid. Their nearest border cells carry them in.
  for (let g = 0; g < s.length; g += 5) { const x = (s[g] + s[g + 2]) / 2, y = (s[g + 1] + s[g + 3]) / 2; if (x >= 0 && x <= 1000 && y >= 0 && y <= 1000) continue; const c = Math.min(n - 1, Math.max(0, Math.floor(x / k))), r = Math.min(n - 1, Math.max(0, Math.floor(y / k))), w = Math.ceil(30 / k); for (let e = -w; e <= w; e++) { if (x < 0 || x > 1000) { const j = r + e; if (j >= 0 && j < n) tryAt(c, j, g); } if (y < 0 || y > 1000) { const i = c + e; if (i >= 0 && i < n) tryAt(i, r, g); } } } yield;
  for (let pass = 0; pass < 2; pass++) for (let a = 0; a < n; a++) { const j = pass ? n - 1 - a : a, up = pass ? j + 1 : j - 1; for (const back of [false, true]) for (let b = 0; b < n; b++) { const i = back ? n - 1 - b : b, h = back ? i + 1 : i - 1, o = j * n + i; let g; if (h >= 0 && h < n && (g = id[j * n + h]) >= 0 && g !== id[o]) tryAt(i, j, g); if (up < 0 || up >= n) continue; for (let c = Math.max(0, i - 1); c <= Math.min(n - 1, i + 1); c++) if ((g = id[up * n + c]) >= 0 && g !== id[o]) tryAt(i, j, g); } if (a % 24 === 0) yield; }
  for (let i = 0; i < n * n; i++) { const d = Math.min(64, Math.sqrt(D[i])); out[i * 2] = F16(wet[i] ? d : -d); out[i * 2 + 1] = id[i] >= 0 && s[id[i] + 4] > 0 ? 15360 : 0; } return out;
}

/** Fills waterU from the loaded map. Call step once a frame before the picture is drawn. */
export class WaterSystem {
  private lines = new Map<string, Coast>(); private sands = new Map<string, THREE.Mesh>(); private slot: (string | null)[] = Array(16).fill(null); private dirty = new Set<string>(); private job: { key: string; run: Generator<void, Uint16Array> } | null = null; private n = 0; private tick = 0; private last = 0;
  private lineAt = new THREE.Vector2(1e9, 0); private lineNew = true; private skyline = new Float32Array(LINE * 4); private rt: THREE.WebGLRenderTarget | null = null; private eye = new THREE.PerspectiveCamera(); private lit = -1; private near: { d: number; z: number } | null = null;
  constructor(private s: Scene3) {
    const h = new THREE.DataTexture(new Uint16Array(LINE * 4), LINE, 1, THREE.RGBAFormat, THREE.HalfFloatType); h.wrapS = THREE.RepeatWrapping; h.minFilter = h.magFilter = THREE.LinearFilter; h.needsUpdate = true; waterU.uLine.value = h;
    new THREE.TextureLoader().load(new URL(`${import.meta.env.BASE_URL}assets/far/water.webp`, document.baseURI).href, x => { x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; waterU.uSea.value = x; });
    const add = (key: string) => { const [x, y] = key.split('_').map(Number); this.lines.delete(key); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) this.dirty.add(`${x + a}_${y + b}`); this.lineNew = true; }; for (const k of s.world.tiles.keys()) add(k); s.onTile.push(u => add(u.key)); s.onDrop.push(k => { this.lines.delete(k); this.clear(k); const i = this.slot.indexOf(k); if (i >= 0) this.slot[i] = null; });
  }
  private coastOf(k: string) { const t = this.s.world.tiles.get(k); if (!t) return null; let l = this.lines.get(k); if (l) return l; l = coast(t, this.n, (x, y) => this.s.world.terrain(t.ox + x, t.oy + y) - .11); this.lines.set(k, l); this.clear(k);
    if (l.sand) { const g = this.s.root.children.find(o => Math.abs(o.position.x - t.ox + this.s.ox) < 1 && Math.abs(o.position.z + t.oy - this.s.oy) < 1), m = g?.children.find(o => ((o as THREE.Mesh).material as THREE.Material)?.name === 'ground') as THREE.Mesh | undefined; if (g && m) { const o = new THREE.Mesh(l.sand, m.material); o.receiveShadow = true; o.name = 'beach'; g.add(o); this.sands.set(k, o); } } return l; }
  private clear(k: string) { const o = this.sands.get(k); if (!o) return; o.removeFromParent(); o.geometry.dispose(); this.sands.delete(k); }
  private atlas(n: number) { const w = n * 4, d = new Uint16Array(w * w * 2); for (let i = 0; i < d.length; i += 2) d[i] = FARSEA; const t = new THREE.DataTexture(d, w, w, THREE.RGFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.s.renderer.initTexture(t); waterU.uShore.value.dispose(); waterU.uShore.value = t; }
  private shores(x: number, y: number) {
    const want = this.s.tier.name === 'low' ? 0 : this.s.tier.name === 'medium' ? 256 : 512; if (want !== this.n) { this.n = want; this.job = null; this.lines.clear(); for (const k of [...this.sands.keys()]) this.clear(k); this.slot.fill(null); if (want) this.atlas(want); waterU.uShoreOn.value = want ? 1 : 0; } if (!want) return;
    const now = performance.now(), end = now + Math.min(60, Math.max(2.5, (now - this.last) / 8)); this.last = now; do {
      if (!this.job) { let best = 1e9, key = ''; for (const [k, t] of this.s.world.tiles) { const d = Math.max(Math.abs(t.ox + 500 - x), Math.abs(t.oy + 500 - y)); if (d > 1950 || d >= best) continue; if (this.slot[this.place(t)] === k && !this.dirty.has(k)) continue; best = d; key = k; } if (!key) return; const l = this.coastOf(key)!, t = this.s.world.tiles.get(key)!; this.dirty.delete(key); this.job = { key, run: field(t, this.n, l.wet, (a, b) => this.coastOf(`${t.tx + a}_${t.ty + b}`)?.seg ?? null) }; }
      const r = this.job.run.next(); if (!r.done) continue; const t = this.s.world.tiles.get(this.job.key); if (t) { const p = this.place(t), d = new THREE.DataTexture(r.value, this.n, this.n, THREE.RGFormat, THREE.HalfFloatType); d.needsUpdate = true; this.s.renderer.copyTextureToTexture(d, waterU.uShore.value, null, new THREE.Vector2(p % 4 * this.n, (p >> 2) * this.n)); d.dispose(); this.slot[p] = this.job.key; } this.job = null;
    } while (performance.now() < end);
  }
  private place(t: Tile) { const m = (v: number) => (Math.round(v) % 4 + 4) % 4; return m(t.ox / 1000) + 4 * m(-(t.oy / 1000 + 1)); }
  /** Highest roof and the light of the city in 512 directions, seen from the water. */
  private city(x: number, y: number) {
    if (!this.lineNew && Math.hypot(x - this.lineAt.x, y - this.lineAt.y) < 40) return; this.lineNew = false; this.lineAt.set(x, y); const L = this.skyline.fill(0), dist = new Float32Array(LINE).fill(9e3);
    for (const t of this.s.world.tiles.values()) for (const b of t.buildings) { const w = b.maxx - b.minx, e = b.maxy - b.miny, dx = t.ox + (b.minx + b.maxx) / 2 - x, dy = t.oy + (b.miny + b.maxy) / 2 - y, d = Math.hypot(dx, dy); if (d < 25 || b.h < 5 || b.h / d < .012) continue; const h = b.h / d, r = (w + e) * .28 / d * LINE / 6.2832, a = (Math.atan2(dx, dy) / 6.2832 + .5) * LINE, g = Math.min(1, b.h / 60) * Math.min(1, 300 / d + .25);
      for (let i = Math.floor(a - r); i <= Math.ceil(a + r); i++) { const q = Math.min(1, Math.max(0, r + 1 - Math.abs(i + .5 - a))), o = (i % LINE + LINE) % LINE; if (!q) continue; if (h * q > L[o * 4]) { L[o * 4] = h * q; dist[o] = d; } L[o * 4 + 1] = Math.min(1.6, L[o * 4 + 1] + g * q * .22); } }
    const u = (waterU.uLine.value.image as { data: Uint16Array }).data; for (let i = 0; i < LINE; i++) { const p = (c: number) => (L[(i + LINE - 1) % LINE * 4 + c] + L[i * 4 + c] * 2 + L[(i + 1) % LINE * 4 + c]) / 4; u[i * 4] = F16(p(0)); u[i * 4 + 1] = F16(p(1)); u[i * 4 + 2] = F16(Math.min(1, dist[i] / 3500)); u[i * 4 + 3] = F16(1); } waterU.uLine.value.needsUpdate = true;
  }
  /** Water level that fills most of the view: the closest one, up to 600 m away. */
  private level(x: number, y: number) { let d = 600, z = 0; for (const t of this.s.world.tiles.values()) { if (Math.abs(t.ox + 500 - x) > 1100 || Math.abs(t.oy + 500 - y) > 1100) continue; for (const w of t.water) { const r = w.rings[0]; let odd = false, m = 1e9; for (let i = 0, l = r.length - 2; i < r.length; l = i, i += 2) { const ax = r[l] + t.ox - x, ay = r[l + 1] + t.oy - y, bx = r[i] + t.ox - x, by = r[i + 1] + t.oy - y; if (ay > 0 !== by > 0 && ax + (0 - ay) / (by - ay) * (bx - ax) > 0) odd = !odd; const u = bx - ax, v = by - ay, q = Math.max(0, Math.min(1, -(ax * u + ay * v) / (u * u + v * v || 1))); m = Math.min(m, Math.hypot(ax + u * q, ay + v * q)); } if (odd) m = 0; if (m < d) { d = m; z = w.z; } } } this.near = d < 600 ? { d, z } : null; }
  /** Half size picture of buildings, bridges and sky from below the water. */
  private mirror() {
    const s = this.s, cam = s.camera, on = s.tier.mirrors && this.near, h = on ? cam.position.y - this.near!.z : 0, k = on ? Math.min(1, Math.max(0, (600 - this.near!.d) / 200)) * Math.min(1, Math.max(0, (260 - h) / 80)) : 0; waterU.uMirOn.value = h > .15 ? k : 0;
    if (!waterU.uMirOn.value) { if (this.rt && !on) { this.rt.dispose(); this.rt = null; } return; } if (s.tier.name === 'high' && this.rt && this.tick % 2) return;
    const r = s.renderer, z = this.near!.z, size = r.getDrawingBufferSize(new THREE.Vector2()), w = Math.min(s.tier.name === 'ultra' ? 1600 : 1024, Math.round(size.x / 2)), q = Math.round(w * size.y / size.x), e = this.eye; if (!this.rt) this.rt = new THREE.WebGLRenderTarget(w, q, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); else if (this.rt.width !== w || this.rt.height !== q) this.rt.setSize(w, q);
    if (performance.now() - this.lit > 1500) { this.lit = performance.now(); s.scene.traverse(o => { if ((o as THREE.Light).isLight || o.renderOrder === SKY_ORDER || (o as THREE.Points).isPoints && o.parent === s.scene) o.layers.enable(BIG_SHADOW); }); }
    const dir = cam.getWorldDirection(new THREE.Vector3()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion())), at = cam.getWorldPosition(new THREE.Vector3()); e.position.set(at.x, 2 * z - at.y, at.z); e.up.set(up.x, -up.y, up.z); dir.y *= -1; e.lookAt(e.position.x + dir.x, e.position.y + dir.y, e.position.z + dir.z);
    const tan = Math.tan(cam.fov * Math.PI / 360) / cam.zoom * 1.22; e.fov = Math.atan(tan) * 360 / Math.PI; e.aspect = cam.aspect; e.near = .5; e.far = cam.far; e.layers.set(BIG_SHADOW); e.updateProjectionMatrix(); e.updateMatrixWorld();
    const old = r.getRenderTarget(), auto = r.shadowMap.autoUpdate, clear = r.autoClear, tone = r.toneMapping; r.shadowMap.autoUpdate = false; r.autoClear = true; r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(this.rt); r.render(s.scene, e); r.setRenderTarget(old); r.shadowMap.autoUpdate = auto; r.autoClear = clear; r.toneMapping = tone;
    waterU.uMir.value = this.rt.texture; waterU.uMirY.value = z; waterU.uMirP.value = q * .5 / tan; waterU.uMirM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(e.projectionMatrix).multiply(e.matrixWorldInverse);
  }
  step() {
    const s = this.s, x = s.camera.position.x + s.ox, y = s.oy - s.camera.position.z; waterU.uOrg.value.set(s.ox, s.oy); if (this.tick++ % 12 === 0) this.level(x, y); this.city(x, y); this.shores(x, y);
    const c = s.camera.position, now = performance.now(), B: [number, { x: number; z: number; a: number; speed: number }][] = []; for (const [k, b] of boats) { if (now - b.at > 1500) { boats.delete(k); continue; } const d = Math.hypot(b.x - c.x, b.z - c.z); if (d < 400 && b.speed > .1) B.push([d, b]); }
    B.sort((p, q) => p[0] - q[0]); const n = waterU.uBoats.value = Math.min(6, B.length); for (let i = 0; i < n; i++) { const b = B[i][1]; waterU.uBoat.value[i].set(b.x, b.z, b.a, b.speed); } this.mirror();
  }
}
