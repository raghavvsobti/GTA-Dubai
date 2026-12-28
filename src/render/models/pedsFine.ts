/** What the high and ultra settings add to the people of the streets (peds.ts): more figures, pictures of twice the size with the relief of the cloth, a level for close views, skin and hair that take light as such, gowns with folds that follow the step, heads that turn. Files: pipeline/blender/people_fine.py and people_fine.mjs. Low and medium load none of it. */
import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import table from '../walkersFine.json';

type Clip = [number, number, number];
/** rows = rows in the picture of bones, more = [head, body, kind of body] of the figures that only these settings have. Kind c is a child. */
export const FINE = table as unknown as { rows: number; clips: Record<string, Clip>; more: [string, string, 'a' | 'b' | 'c'][] };
/** Metres to the next simpler figure. */ export const REACH = [9, 24, 62] as const;
/** Several ways to do one thing, each person keeps to one. */
const SORTS: Record<string, readonly string[]> = { talk: ['talk', 'talk2', 'talk3'], listen: ['listen', 'listen2'], stand: ['stand', 'wait', 'around', 'rest'], look: ['look', 'around'] }, KID: Record<string, string> = { talk: 'listen', phone: 'look', text: 'look', sit: 'rest', wait: 'around', listen2: 'listen', talk2: 'listen', talk3: 'listen' };
/** The clip of this person. u = own number, 0 to 1. base = the clips that every setting has, first = first row of the own ones. */
export function clipOf(name: string, body: string, u: number, base: Record<string, Clip>, first: number): Clip {
  const l = SORTS[name], own = body === 'c' ? KID[name] ?? name : l ? l[Math.floor(u * l.length) % l.length] : name, c = FINE.clips[`${own}_${body}`]; return c ? [c[0] + first, c[1], c[2]] : base[`${name}_${body}`] ?? clipOf('stand', body, 0, base, first);
}

/** A reader of its own for a moment: pictures without gaps take the format with half the memory, which the shared reader does not choose. */
async function pictures(r: THREE.WebGLRenderer, folder: string, urls: string[]): Promise<THREE.Texture[]> {
  const k = new KTX2Loader().setTranscoderPath(folder).setWorkerLimit(2).detectSupport(r), c = (k as unknown as { workerConfig: { bptcSupported: boolean; dxtSupported: boolean } }).workerConfig; if (c.dxtSupported) c.bptcSupported = false;
  try { return await Promise.all(urls.map(u => k.loadAsync(u))); } finally { k.dispose(); }
}
export async function fineFiles(r: THREE.WebGLRenderer, url: (f: string) => string) {
  const [[pic, relief], steps] = await Promise.all([pictures(r, url('textures/basis/'), [url('models/walkers/fine_c.ktx2'), url('models/walkers/fine_n.ktx2')]), fetch(url('models/walkers/fine.bin')).then(a => { if (!a.ok) throw new Error('fine ' + a.status); return a.arrayBuffer(); })]);
  relief.colorSpace = THREE.NoColorSpace; relief.anisotropy = 4; pic.anisotropy = 8; return { pic, relief, steps: new Uint16Array(steps) };
}

// ---- heads ------------------------------------------------------------------------------------------------------
/** What a head knows about the moment. */
export interface Neck { yaw: number; pitch: number }
interface Look { x: number; y: number; z: number; h: number; clip?: string; waitT?: number; still?: number }
const part = (u: number) => u - Math.floor(u), clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Turns a head: most people look at you for a while when you are near, those at a kerb look for cars, the rest look about a little. at = you, eyes at that height, or no number for a car. u = own number of the person. */
export function gaze(n: Neck, p: Look, at: { x: number; y: number; z: number } | null, t: number, dt: number, u: number, /** walks with a phone at the ear or in front of the eyes */ call = false) {
  let yaw = .16 * Math.sin(t * .5 + u * 90) + .10 * Math.sin(t * .83 + u * 41), pitch = .03 * Math.sin(t * .6 + u * 60); const busy = call || p.clip === 'phone' || p.clip === 'text';
  if (busy) yaw *= .3; else if ((p.waitT ?? -1) > 0) yaw = .85 * Math.sin(t * .9 + u * 9);
  if (at) {
    const dx = at.x - p.x, dy = at.y - p.y, d = Math.hypot(dx, dy); if (d < 9 && d > .3) { let a = Math.atan2(dy, dx) - p.h; a -= Math.PI * 2 * Math.round(a / Math.PI / 2); if (Math.abs(a) < 1.5 && part(u * 17.3) < (busy ? 0 : at.z === at.z ? .8 : .4) && Math.sin(t * .42 + u * 70) > (d < 4 ? -.75 : -.1)) { yaw = clamp(a, -1.05, 1.05); if (at.z === at.z) pitch = clamp(Math.atan2(at.z - p.z - 1.55, d), -.35, .3); } }
  }
  const k = 1 - Math.exp(-dt * 4.5); n.yaw += (yaw - n.yaw) * k; n.pitch += (pitch - n.pitch) * k;
}
/** Height of the joint under the head, metres at rest. */ export const JOINT: Record<string, number> = { a: 1.545, b: 1.44, c: 1.25 };

// ---- shader -----------------------------------------------------------------------------------------------------
/** aTurn: yaw and pitch of the head, height of its joint, and the sum of 1 = wide cloth, 2 = lies or sits on the ground, 4 = a gown down to the feet, plus the part of the step (0 to 1). */
export const TURN = /* glsl */`attribute vec4 aTurn;
float headShare(){int i=int(aB.x)/8,j=int(aB.y)/8;float w=aB.z/255.;return(i==5?w:i==4?w*.35:0.)+(j==5?1.-w:j==4?(1.-w)*.35:0.);}
mat3 nod(float s){float a=aTurn.x*s,b=aTurn.y*s,c=cos(a),d=sin(a),e=cos(b),f=sin(b);return mat3(c*e,f,-d*e,-c*f,e,d*f,d,0.,c);}
vec3 neck(){int k=12;ivec2 r=ivec2(aRow.xy);mat3x4 m;for(int i=0;i<3;i++)m[i]=mix(texelFetch(uSteps,ivec2(k+i,r.x),0),texelFetch(uSteps,ivec2(k+i,r.y),0),aRow.z);return vec4(0.,aTurn.z,0.,1.)*m;}
/** Folds of a long gown: round the body, deeper towards the hem, and they move with the step. */
float folds(float a,float y,float f){float m=6.2832*f,d=smoothstep(1.28,.12,y);return d*(.55*sin(a*6.+1.7*sin(y*3.1)+.5*sin(m*2.))+.30*sin(a*11.+2.2*y+1.1*sin(m*2.+1.))+.15*sin(a*19.-3.*y));}
bool wide(){float pt=floor(aB.w/32.+.5);return mod(floor(aTurn.w),2.)>.5&&pt>.5&&pt<2.5&&position.y<1.1&&abs(position.x)<.42;}
mat3x4 bone(int b){ivec2 r=ivec2(aRow.xy);mat3x4 m;for(int k=0;k<3;k++)m[k]=mix(texelFetch(uSteps,ivec2(b*3+k,r.x),0),texelFetch(uSteps,ivec2(b*3+k,r.y),0),aRow.z);return m;}
/** The lower part of a gown is one sheet over both legs. With one bone or two for each point the halves would follow a leg each and tear between them. Left leg, right leg, share of the left one, share of the sheet. */
vec2 legs(out mat3x4 l,out mat3x4 r){float k=smoothstep(.60,.38,position.y);l=bone(14)*(1.-k)+bone(15)*k;r=bone(18)*(1.-k)+bone(19)*k;return vec2(smoothstep(-.15,.15,position.x),smoothstep(1.,.68,position.y));}`;
/** After the bones. */
export const TURNED = /* glsl */`{float hs=headShare();if(hs>.01&&abs(aTurn.x)+abs(aTurn.y)>.002){vec3 n0=neck();transformed=nod(hs)*(transformed-n0)+n0;}
float kind=floor(aTurn.w),st=fract(aTurn.w);if(wide()){if(kind>3.5){mat3x4 l,r;vec2 k=legs(l,r);vec3 a=vec4(position,1.)*l,b=vec4(position,1.)*r,c=mix(b,a,k.x);/* the leg in front carries the front, the other one the back */if(kind<5.5){float f=clamp(position.z*10.,-1.,1.);c.x=mix(c.x,f>0.?max(a.x,b.x):min(a.x,b.x),abs(f)*.45);}transformed=mix(transformed,c,k.y);}
float a=atan(position.x,position.z),dn=smoothstep(1.05,.1,position.y);transformed+=(vec4(position.x,0.,position.z,0.)*bo)/max(.08,length(position.xz))*dn*(.010+.014*folds(a,position.y,st));transformed.x-=dn*dn*.030*sin(12.566*st);}
if(mod(kind,4.)>1.5){float lo=.015+.012*fract(position.x*7.+position.z*5.);transformed.y=max(transformed.y,lo);}}`;
export const TURNED_N = /* glsl */`{float hs=headShare();if(hs>.01)objectNormal=nod(hs)*objectNormal;if(aTurn.w>=4.&&wide()){mat3x4 l,r;vec2 k=legs(l,r);objectNormal=normalize(mix(objectNormal,vec4(normal,0.)*(r*(1.-k.x)+l*k.x),k.y));}}`;
export const FINE_PARS = /* glsl */`uniform highp sampler2DArray uRelief;varying vec3 vRest;varying vec2 vGown;float hairHere,skinHere;vec3 wrapK;
float folds(float a,float y,float f){float m=6.2832*f,d=smoothstep(1.28,.12,y);return d*(.55*sin(a*6.+1.7*sin(y*3.1)+.5*sin(m*2.))+.30*sin(a*11.+2.2*y+1.1*sin(m*2.+1.))+.15*sin(a*19.-3.*y));}
vec3 relief(vec3 n,float side){vec2 uv=vAt.xy;vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 a=dFdx(uv),b=dFdy(uv);vec3 p=cross(q1,n),q=cross(n,q0),T=p*a.x+q*b.x,B=p*a.y+q*b.y;float e=max(dot(T,T),dot(B,B)),k=e==0.?0.:inversesqrt(e);vec4 t=texture(uRelief,vec3(uv,floor(vAt.z+.5)));vec2 m=(t.ra*2.-1.)*vec2(1.,-1.)*side;return normalize(T*k*m.x+B*k*m.y+n*sqrt(max(.05,1.-dot(m,m))));}
vec3 bumped(vec3 n,float h,float side){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1)*side;vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g);}`;
/** The inside of a head or of a gown is dark. Then the normal of the cloth: its relief, and the folds of a gown. */
export const FINE_NORMAL = /* glsl */`
if(!gl_FrontFacing&&hairHere<.5)diffuseColor.rgb*=skinHere>.5?.07:.5;
if(vAt.w<5.5||vAt.w>6.5&&vAt.w<7.5){if(vAt.x<.93||vAt.y<.62)normal=relief(normal,faceDirection);}
if(vGown.x>.5&&vAt.w>.5&&vAt.w<2.5){float fa=atan(vRest.z,vRest.x),near=smoothstep(.10,.02,fwidth(vRest.y)+fwidth(vRest.z)*2.)*smoothstep(.46,.34,abs(vRest.z));normal=bumped(normal,folds(fa,vRest.y,vGown.y)*.011*near,faceDirection);}`;
/** Light round the edge of a shadow: far on skin, a little on cloth. */
export const soft = (chunk: string) => chunk.replace(/(float dotNL = saturate\( dot\( geometryNormal, directLight\.direction \) \);\s*vec3 irradiance = dotNL \* directLight\.color;)/, '$1\nvec3 wrapped = saturate( ( dot( geometryNormal, directLight.direction ) + wrapK ) / ( 1. + wrapK ) ) * directLight.color;').replace(/(reflectedLight\.directDiffuse \+= )irradiance/, '$1wrapped');
/** After the lights: down of cloth against the light, bands of light on hair, light through ears. */
export const FINE_LIGHT = /* glsl */`{float nv=saturate(dot(normal,normalize(vViewPosition))),cl=(1.-skinHere)*(1.-hairHere),fz=pow(1.-nv,3.)*cl*.22;reflectedLight.indirectDiffuse*=1.+fz*2.;reflectedLight.directDiffuse*=1.+fz*1.5;float oc=vLight.y;reflectedLight.indirectDiffuse*=mix(.7,1.,oc);reflectedLight.indirectSpecular*=oc*mix(1.,.55,cl);
#if NUM_DIR_LIGHTS > 0
if(hairHere>.5){vec3 up=(viewMatrix*vec4(.1,1.,-.2,0.)).xyz,tg=normalize(up-normal*dot(up,normal)*.96),lv=directionalLights[0].direction;float nl=saturate(dot(normal,lv)*.8+.2),s1=dot(tg,normalize(lv+normalize(vViewPosition)))+.08+(dot(diffuseColor.rgb,vec3(.33))-.03)*2.,s2=s1-.22,sh=min(1.,dot(reflectedLight.directDiffuse,vec3(1.))/max(1e-4,dot(diffuseColor.rgb*directionalLights[0].color,vec3(1.))*max(nl,.05)*.318));reflectedLight.directSpecular=reflectedLight.directSpecular*.12+sh*nl*directionalLights[0].color*.2*(vec3(.055,.052,.05)*pow(max(0.,1.-s1*s1),60.)+diffuseColor.rgb*1.6*pow(max(0.,1.-s2*s2),14.));}
#endif
}`;
