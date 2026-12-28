/** What the high and ultra settings add to the people of the streets (peds.ts): more figures, pictures of twice the size with the relief of the cloth, a level for close views, skin and hair that take light as such, gowns with folds that follow the step, heads that turn. Files: pipeline/blender/people_fine.py and people_fine.mjs. Low and medium load none of it. */
import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import table from '../walkersFine.json';

type Clip = [number, number, number];
/** rows = rows in the picture of bones, more = [head, body, kind of body] of the figures that only these settings have. Kind c is a child. */
export const FINE = table as unknown as { rows: number; clips: Record<string, Clip>; more: [string, string, 'a' | 'b' | 'c'][] };
/** Metres to the next simpler figure. */ export const REACH = [9, 24, 62] as const;
/** Several ways to do one thing, each person keeps to one. */
const SORTS: Record<string, readonly string[]> = { talk: ['talk', 'ask', 'talk2', 'talk3'], listen: ['folded', 'listen', 'hip', 'hold', 'listen2'], stand: ['relax', 'folded', 'idle', 'hold', 'around', 'hip'], look: ['around', 'idle', 'relax', 'hip'] }, KID: Record<string, string> = { talk: 'listen', phone: 'look', text: 'look', sit: 'relax', stand: 'relax' };
/** Folded arms or a hand on the hip push through cloth that hangs over them, and a bag needs its hand. */
const ROBE: Record<string, readonly string[]> = { talk: ['talk', 'talk2', 'talk3'], listen: ['listen', 'relax', 'listen2'], stand: ['relax', 'idle', 'around'], look: ['around', 'idle', 'relax'] }, KANDURA: Record<string, readonly string[]> = { ...ROBE, listen: ['behind', 'listen', 'hold'], stand: ['behind', 'relax', 'hold', 'idle'] };
/** The clip of this person. u = own number, 0 to 1. base = the clips that every setting has, first = first row of the own ones. */
export function clipOf(name: string, body: string, u: number, base: Record<string, Clip>, first: number, /** wears a long robe, or carries a bag */ robe = false): Clip {
  const l = (robe ? body === 'b' ? ROBE : KANDURA : SORTS)[name], own = body === 'c' ? KID[name] ?? name : l ? l[Math.floor(u * l.length) % l.length] : name, c = FINE.clips[`${own}_${body}`]; return c ? [c[0] + first, c[1], c[2]] : base[`${name}_${body}`] ?? clipOf('stand', body, 0, base, first);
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
/** aTurn: yaw and pitch of the head, height of its joint, and the sum of 1 = wide cloth, 2 = lies or sits on the ground, 4 = a gown down to the feet, 8 = embroidered, plus the part of the step (0 to 1). */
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
float kind=mod(floor(aTurn.w),8.),st=fract(aTurn.w);if(wide()){if(kind>3.5){mat3x4 l,r;vec2 k=legs(l,r);vec3 a=vec4(position,1.)*l,b=vec4(position,1.)*r,c=mix(b,a,k.x);/* the leg in front carries the front, the other one the back */if(kind<5.5){float f=clamp(position.z*10.,-1.,1.);c.x=mix(c.x,f>0.?max(a.x,b.x):min(a.x,b.x),abs(f)*.45);}transformed=mix(transformed,c,k.y);}
float a=atan(position.x,position.z),dn=smoothstep(1.05,.1,position.y);transformed+=(vec4(position.x,0.,position.z,0.)*bo)/max(.08,length(position.xz))*dn*(.010+.014*folds(a,position.y,st));transformed.x-=dn*dn*.030*sin(12.566*st);}
if(mod(kind,4.)>1.5){float lo=.015+.012*fract(position.x*7.+position.z*5.);transformed.y=max(transformed.y,lo);}}`;
/** Elbows and shoulders: bones that turn against each other are joined by a turn, not by the middle of two matrices. That kept no volume, and the arm bent like a hose. */
export const ROUND = /* glsl */`
vec4 turnOf(mat3x4 r){float t=r[0].x+r[1].y+r[2].z;vec4 q;if(t>0.)q=vec4(r[2].y-r[1].z,r[0].z-r[2].x,r[1].x-r[0].y,1.+t);else if(r[0].x>r[1].y&&r[0].x>r[2].z)q=vec4(1.+r[0].x-r[1].y-r[2].z,r[0].y+r[1].x,r[0].z+r[2].x,r[2].y-r[1].z);else if(r[1].y>r[2].z)q=vec4(r[0].y+r[1].x,1.-r[0].x+r[1].y-r[2].z,r[1].z+r[2].y,r[0].z-r[2].x);else q=vec4(r[0].z+r[2].x,r[1].z+r[2].y,1.-r[0].x-r[1].y+r[2].z,r[1].x-r[0].y);return normalize(q);}
vec4 moved(vec4 q,vec3 t){return .5*vec4(t*q.w+cross(t,q.xyz),-dot(t,q.xyz));}
mat3x4 bones(){int i=int(aB.x)/8,j=int(aB.y)/8;float w=aB.z/255.;if(aB.z>254.||i<7||j<7||i>13||j>13||i==10||j==10)return plain();
mat3x4 a=bone(i),b=bone(j);w=clamp((w-.5)*1.6+.5,0.,1.);vec4 p=turnOf(a),q=turnOf(b);if(dot(p,q)<0.)q=-q;vec4 r=mix(q,p,w),e=mix(moved(q,vec3(b[0].w,b[1].w,b[2].w)),moved(p,vec3(a[0].w,a[1].w,a[2].w)),w);float n=1./length(r);r*=n;e*=n;vec3 t=2.*(r.w*e.xyz-e.w*r.xyz+cross(r.xyz,e.xyz)),s=r.xyz*2.;float xx=r.x*s.x,yy=r.y*s.y,zz=r.z*s.z,xy=r.x*s.y,xz=r.x*s.z,yz=r.y*s.z,wx=r.w*s.x,wy=r.w*s.y,wz=r.w*s.z;
return mat3x4(vec4(1.-yy-zz,xy-wz,xz+wy,t.x),vec4(xy+wz,1.-xx-zz,yz-wx,t.y),vec4(xz-wy,yz+wx,1.-xx-yy,t.z));}`;
export const TURNED_N = /* glsl */`{float hs=headShare();if(hs>.01)objectNormal=nod(hs)*objectNormal;if(aTurn.w>=4.&&wide()){mat3x4 l,r;vec2 k=legs(l,r);objectNormal=normalize(mix(objectNormal,vec4(normal,0.)*(r*(1.-k.x)+l*k.x),k.y));}}`;
export const FINE_PARS = /* glsl */`uniform highp sampler2DArray uRelief;varying vec3 vRest;varying vec2 vGown;float hairHere,skinHere,painted,eyeHere;vec3 wrapK;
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
/** Short hair is paint on the skin of the head. It took the gloss of skin and ended in one hard line, like a helmet. Dark paint now counts as hair: dull, in strands, and towards its edge the scalp shows between them. `painted` = how much, measured against the cheek of the same person, so a dark face is not taken for hair. */
export const PAINTED = /* glsl */`eyeHere=vAt.w>4.5&&vAt.w<5.5&&vAt.x>.9375&&vAt.y>.625&&vAt.y<.75?1.:0.;painted=0.;if(vAt.w<.5&&abs(vRest.x)<.2){vec3 at=vec3(vAt.xy,floor(vAt.z+.5));vec2 g=vec2(atan(vRest.x,-vRest.z)*118.+sin(vRest.y*31.)*1.4,vRest.y*70.);float q=fwidth(g.x)+fwidth(g.y),wd=1.-smoothstep(.8,2.2,q),st=(sin(g.x+sin(g.y*.6)*.8)*.45+sin(g.x*2.17+g.y*.35)*.55)*wd,l=dot(textureLod(uPic,at,3.).rgb,vec3(.2126,.7152,.0722)),sk=max(.02,dot(textureLod(uPic,vec3(.739,.205,at.z),4.).rgb,vec3(.2126,.7152,.0722))),m=smoothstep(.36*sk,.12*sk,l),here=smoothstep(.42*sk,.12*sk,dot(tx.rgb,vec3(.2126,.7152,.0722))),e;/* the shade under a chin is no hair */float chin=1.-smoothstep(.29,.32,at.y)*step(abs(at.x-.75),.09);m*=chin;here*=chin;e=4.*m*(1.-m);painted=max(m,here);cw=mix(cw*(1.+st*.30*painted)+vec3(.008,.006,.0045)*painted,vSkin*sk*.62,here*e*.60*(.5-.5*st));wrapK=mix(wrapK,vec3(.06),painted);}`;
/** Skin that the picture and the sun of the evening would make orange keeps the colour of skin, and the white of the eyes shows at a distance. */
export const FINE_SKIN = /* glsl */`if(skinHere>.5){float sa=1.-min(cw.r,min(cw.g,cw.b))/max(max(cw.r,max(cw.g,cw.b)),.001);cw=mix(vec3(dot(cw,vec3(.2126,.7152,.0722))),cw,min(1.,.62/max(sa,.01)));}else if(vAt.w>4.5&&vAt.w<5.5&&vAt.x>.9375&&vAt.y>.625&&vAt.y<.75)cw*=1.35;else cw=cw*.965+(hairHere>.5?vec3(.021,.017,.015):vec3(.030));/* the blackest cloth and hair still give back a little light, so folds show */`;
/** Hair is cards that stand at all angles, and each caught the light on its own: from a few metres that was a dark lump with bright corners. Its light now comes from the round shape of the whole head of hair. aTurn.z = height of the joint under the head. */
export const HAIR_ROUND = /* glsl */`if(floor(aB.w/32.+.5)==6.){vec3 o=vec3(0.,aTurn.z+.10,-.005);objectNormal=normalize(mix(objectNormal,normalize(position-o),.72));}`;
/** The edge of hair ends in single strands. Further away than a strand is wide it is a plain edge again, so nothing flickers. */
export const HAIR_EDGE = /* glsl */`if(hairHere>.5){float a=texture(uRelief,vec3(vAt.xy,floor(vAt.z+.5))).a;vec2 g=vec2(vRest.x*1.3+vRest.z,vRest.x-vRest.z*1.3)*105.+sin(vRest.y*34.+vRest.x*21.)*.7;float q=fwidth(g.x)+fwidth(g.y),fine=1.-smoothstep(.7,1.8,q);strand=mix(0.,(sin(g.x*3.1+sin(g.y*1.7)*1.3)*.6+sin(g.y*4.3+g.x)*.4),fine);if(a<.42+strand*.24)discard;}`;
/** Strands lighter and darker than the hair around them, and never so dark that they are only a shape. */
export const HAIR_TONE = /* glsl */`if(hairHere>.5){float k=clamp(dot(tx.rgb,vec3(.2126,.7152,.0722))/vLight.x,.35,2.4);cw=cw*mix(1.,k,.45)*(1.12+strand*.30)+vec3(.010,.007,.005)*(1.+strand);cw*=mix(.42+.58*vLight.y,1.,.4)/(.42+.58*vLight.y);/* the shade between the locks is in the picture already */}`;
/** Embroidery on an abaya in its own tone: a lattice at the hem, at the cuffs and down the front. */
export const PATTERN = /* glsl */`if(vGown.x>1.5&&vAt.w>.5&&vAt.w<2.5){vec2 g=vec2(abs(vRest.x)>.40?vRest.z*20.:atan(vRest.x,vRest.z)*7.,vRest.y*24.),f=abs(fract(g)-.5);float q=fwidth(g.x)+fwidth(g.y),far=1.-smoothstep(.35,1.1,q),l=smoothstep(.09+q*.5,.03,abs(f.x+f.y-.5))+smoothstep(.12+q*.5,.06,length(f)),at=max(smoothstep(.36,.30,vRest.y),max(smoothstep(.47,.49,abs(vRest.x)),smoothstep(.055,.045,abs(vRest.x))*step(0.,vRest.z)*step(vRest.y,1.05)));cw=mix(cw,cw*1.7+vec3(.085,.072,.045),min(l,1.)*at*mix(.25,.8,far));}`;
/** Skin already has its shade in the picture, so the shade kept in the points counts half. Each person has a slightly warmer or cooler skin. */
export const FINE_TONE = /* glsl */`if(p==0.||p==7.){vLight.y=mix(vLight.y,1.,.5);vSkin*=mix(vec3(1.03,.99,.96),vec3(.98,1.,1.04),fract(aLow.w*13.7));}else if(p==5.&&!cap&&!bag)vLight.y=max(vLight.y,.9);`;
/** After the lights: down of cloth against the light, bands of light on hair, light through ears. */
export const FINE_LIGHT = /* glsl */`{float nv=saturate(dot(normal,normalize(vViewPosition))),cl=(1.-skinHere)*(1.-hairHere),fz=pow(1.-nv,3.)*cl*.22;reflectedLight.indirectDiffuse*=1.+fz*2.;reflectedLight.directDiffuse*=1.+fz*1.5;float oc=vLight.y;reflectedLight.indirectDiffuse*=mix(.7,1.,oc)*(1.+.3*skinHere);reflectedLight.indirectSpecular*=oc*mix(1.,.55,cl);reflectedLight.directSpecular*=1.-.88*painted;reflectedLight.indirectSpecular*=1.-.80*max(painted,hairHere);if(eyeHere>.5){/* the sky in the eye: a small bright point, as bright as the light of the place */vec3 v=normalize(vViewPosition);float d=dot(normal,normalize(v+(viewMatrix*vec4(0.,.34,0.,0.)).xyz+vec3(.16,0.,0.)));reflectedLight.indirectSpecular+=reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.02))*1.25*smoothstep(.984,.995,d)*(1.-smoothstep(6.,11.,length(vViewPosition)));}
#if NUM_DIR_LIGHTS > 0
if(hairHere>.5){vec3 up=(viewMatrix*vec4(.1,1.,-.2,0.)).xyz,tg=normalize(up-normal*dot(up,normal)*.96),lv=directionalLights[0].direction;float nl=saturate(dot(normal,lv)*.8+.2),s1=dot(tg,normalize(lv+normalize(vViewPosition)))+.08+(dot(diffuseColor.rgb,vec3(.33))-.03)*2.,s2=s1-.22,sh=min(1.,dot(reflectedLight.directDiffuse,vec3(1.))/max(1e-4,dot(diffuseColor.rgb*directionalLights[0].color,vec3(1.))*max(nl,.05)*.318));reflectedLight.directSpecular=reflectedLight.directSpecular*.06+sh*nl*directionalLights[0].color*.2*(vec3(.032,.030,.029)*pow(max(0.,1.-s1*s1),60.)+diffuseColor.rgb*1.6*pow(max(0.,1.-s2*s2),14.));}
#endif
}`;
