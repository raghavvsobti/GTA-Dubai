/** Single drops of water that fly: over the jets of a fountain and out of a waterfall. Points on curves, one draw call for each place, the graphics chip moves them all. */
import * as THREE from 'three';
import { still } from '../../../core/heard';
import type { Tier } from '../../scene';

type U = Record<string, THREE.IUniform>;
const CHUNK = (body: string) => `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform float uNight,uSun;varying float vA,vThin;varying vec4 vC;
void main(){
 #include <logdepthbuf_fragment>
 vec2 q=(gl_PointCoord-.5)*vec2(2.*vThin,2.);float r=dot(q,q);if(r>1.)discard;float a=vA*(1.-r*.7);${body}
 #include <fog_fragment>
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
/** A point of `size` metres. Where it would be thinner than a pixel it stays one and grows pale instead. */
const SIZE = 'float px=size*uPix*projectionMatrix[1][1]/max(-mvPosition.z,.1);gl_PointSize=clamp(px,2.2,26.);vThin=mix(1.,2.3,smoothstep(4.,11.,px)) /* near the eye a drop is a short streak */;vA*=min(1.,px/2.2)*smoothstep(.4,1.5,-mvPosition.z);';
const rnd = () => { let a = 19; return () => (a = (a * 16807) % 2147483647) / 2147483647; };
/** Share for people who asked for less motion. */ const CALM = .35;
function points(name: string, g: THREE.BufferGeometry, n: number, m: THREE.ShaderMaterial, uPix: THREE.IUniform) {
  const o = new THREE.Points(g, m), v = new THREE.Vector2(); o.name = name; o.renderOrder = 5; g.setDrawRange(0, n);
  o.onBeforeRender = r => { g.setDrawRange(0, Math.round(n * (still.on ? CALM : 1))); uPix.value = (r.getRenderTarget()?.height ?? r.getDrawingBufferSize(v).y) / 2; }; return o;
}

/** Drops for each jet of a fountain. */
export const PER_JET: Record<Tier['name'], number> = { low: 5, medium: 10, high: 22, ultra: 36 };
/** jets: foot x, y (north), outwards x, y, phase, group. path: GLSL that turns the group and phase of a jet into its height H, lean and curve, see fountain() in downtown.ts. */
export function jetDrops(jets: number[][], path: string, u: U, tier: Tier['name']) {
  const per = PER_JET[tier], n = jets.length * per, pos = new Float32Array(n * 3), jet = new Float32Array(n * 4), kind = new Float32Array(n * 4), r = rnd(); let k = 0;
  // the first drops of the list belong to all jets, so a shorter list is still an even one
  for (let j = 0; j < per; j++) for (const [x, y, ox, oy, phase, group] of jets) { pos.set([x, r(), -y], k * 3); jet.set([ox, -oy, phase, r()], k * 4); kind.set([group, r(), r(), r()], k * 4); k++; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aJet', new THREE.BufferAttribute(jet, 4)); g.setAttribute('aKind2', new THREE.BufferAttribute(kind, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 60, 0), 240);
  const uPix = { value: 400 }, m = new THREE.ShaderMaterial({ uniforms: { ...u, uPix }, transparent: true, depthWrite: false, fog: true, vertexShader: /* glsl */`
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec4 aJet,aKind2;uniform float uPix;varying float vA,vThin;varying vec4 vC;${path}
void main(){float H;vec2 lean;jetPath(int(aKind2.x+.5),aJet,H,lean);
 // up and down again in even time is the curve of a thrown thing. A drop leaves the jet somewhere on its way and drifts off.
 float life=mix(3.,5.2,step(2.5,aKind2.x))*(.85+.3*aKind2.y),k=uT/life+position.y,q=2.*fract(k),n=floor(k);float y=H*q*(2.-q)*(.90+.12*aKind2.z);
 float a=6.2832*fract(aJet.w+n*.618),off=(.05+.10*aKind2.w)*(.25+q*q)*(.6+H*.045);vec2 d=lean*H*q*1.05+vec2(cos(a),sin(a))*off+vec2(.35,.15)*q*q;
 vec4 mvPosition=modelViewMatrix*vec4(position.x+d.x,.3+max(y,0.),position.z+d.y,1.);gl_Position=projectionMatrix*mvPosition;
 float size=.05+.13*aKind2.w*aKind2.w;vA=smoothstep(.25,.8,q)*(1.-smoothstep(1.8,2.,q))*smoothstep(1.5,5.,H)*.85;vC=vec4(y,H,q,aKind2.z);${SIZE}
 #include <logdepthbuf_vertex>
 #include <fog_vertex>
}`, fragmentShader: CHUNK('vec3 day=vec3(.92,.96,1.)*(.35+1.05*uSun),lamp=mix(vec3(1.,.78,.48),vec3(1.,.95,.88),smoothstep(.2,1.2,vC.z))*(1.5*exp(-vC.x*.045)+.22)*(.6+.8*vC.w);gl_FragColor=vec4(mix(day,lamp,uNight),a);') });
  return points('fountain-drops', g, n, m, uPix);
}
/** White rings and foam on the water where the jets come out and the drops come down, and at night the lamps below them. */
export function jetFoam(jets: number[][], path: string, u: U, noise: string) {
  const pos: number[] = [], jet: number[] = [], kind: number[] = [], ix: number[] = []; jets.forEach(([x, y, ox, oy, phase, group], i) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x, 0, -y); jet.push(ox, -oy, phase, 0); kind.push(group, a, b, (i * .37) % 1); } ix.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aJet', new THREE.Float32BufferAttribute(jet, 4)); g.setAttribute('aKind2', new THREE.Float32BufferAttribute(kind, 4)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 240);
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, vertexShader: /* glsl */`
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec4 aJet,aKind2;varying vec4 vQ;varying float vH;${path}
void main(){float H;vec2 lean;jetPath(int(aKind2.x+.5),aJet,H,lean);float r=(2.1+H*.055)*step(.5,H);vec2 fall=lean*H*1.6*smoothstep(.18,.55,length(lean));vQ=vec4(aKind2.yz*r,aKind2.w,r);vH=H;
 vec4 mvPosition=modelViewMatrix*vec4(position.x+vQ.x+fall.x*.5,.16,position.z+vQ.y+fall.y*.5,1.);gl_Position=projectionMatrix*mvPosition;
 #include <logdepthbuf_vertex>
 #include <fog_vertex>
}`, fragmentShader: /* glsl */`
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform float uT,uNight,uSun;varying vec4 vQ;varying float vH;${noise}
void main(){
 #include <logdepthbuf_fragment>
 float d=length(vQ.xy),e=d/max(vQ.w,.1);if(e>1.)discard;float n=vn(vQ.xy*2.3+vQ.z*40.+uT*.35)*.6+vn(vQ.xy*6.1-uT*.6)*.4,ring=0.;for(int i=0;i<2;i++){float t=fract(uT*.42+vQ.z+float(i)*.5);ring+=smoothstep(.10+.10*t,0.,abs(e-t+(n-.5)*.10))*(1.-t);}
 float foam=smoothstep(.62,.0,e+(n-.5)*.7)*.8,a=min(.9,(foam*n*1.7+ring*.55))*smoothstep(1.,5.,vH)*(1.-e*e);vec3 day=vec3(.86,.93,.96)*(.28+.9*uSun),lamp=vec3(1.,.80,.50)*(.30+1.5*exp(-e*4.5));
 a=max(a,uNight*.75*exp(-e*5.)*smoothstep(1.,5.,vH));if(a<.01)discard;gl_FragColor=vec4(mix(day,lamp,uNight),a);
 #include <fog_fragment>
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` }), o = new THREE.Mesh(g, m); o.name = 'fountain-foam'; o.renderOrder = 2; return o;
}

/** Drops and clouds of mist at a waterfall. */
export const AT_FALL: Record<Tier['name'], [drops: number, mist: number]> = { low: [600, 14], medium: [1600, 22], high: [4200, 36], ultra: [7000, 48] };
/** w wide, from top to the water at 0, out metres in front of the wall. u needs uT, uNight, uSun and those of the fog. light: GLSL that sets hue from x. */
export function fallDrops(w: number, top: number, out: number, u: U, light: string, tier: Tier['name']) {
  const n = AT_FALL[tier][0], r = rnd(), pos = new Float32Array(n * 3), seed = new Float32Array(n * 4); for (let i = 0; i < n; i++) { pos.set([(r() - .5) * w, r(), r()], i * 3); seed.set([r(), r(), r(), r()], i * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(seed, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, top / 2, 0), w * .6 + 6);
  const uPix = { value: 400 }, m = new THREE.ShaderMaterial({ uniforms: { ...u, uPix }, transparent: true, depthWrite: false, fog: true, vertexShader: /* glsl */`
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec4 aS;uniform float uPix,uT;varying float vA,vThin;varying vec4 vC;
void main(){const float G=9.81;float T=sqrt(2.*${top.toFixed(2)}/G),splash=step(.60,position.z);float life=mix(T,2.*(1.5+2.9*aS.x*aS.x)/G,splash),k=uT/life+position.y,f=fract(k),n=floor(k),h=fract(aS.w+n*.618);vec3 p=vec3(position.x+(h-.5)*1.4,0.,0.);float t=f*life;
 // from the lip down, faster and faster, and a little away from the sheet. At the foot others jump up and to the front.
 if(splash<.5){p.y=${top.toFixed(2)}-.5*G*t*t;p.z=${out.toFixed(2)}+t*(1.25+1.1*aS.y)+.10*aS.z;p.x+=(aS.x-.5)*t*.7;vA=smoothstep(.05,.45,f)*.85;}
 else{float v=.5*G*life;p.y=.1+v*t-.5*G*t*t;p.z=${(out + 1.7).toFixed(2)}+aS.y*.9+t*(.3+2.2*aS.z);p.x+=(aS.w-.5)*t*2.6;vA=(1.-f*f)*.8;}
 vec4 mvPosition=modelViewMatrix*vec4(p.x,p.y,-p.z,1.);gl_Position=projectionMatrix*mvPosition;float size=mix(.05+.11*aS.y*aS.y,.03+.05*aS.y,splash);vC=vec4(p.y,position.x,aS.x,splash);${SIZE}
 #include <logdepthbuf_vertex>
 #include <fog_vertex>
}`, fragmentShader: CHUNK(`vec2 vP=vec2(vC.y,0.);${light}gl_FragColor=vec4(mix(vec3(.90,.95,.98)*(.35+1.*uSun)*(.8+.4*vC.z),hue*(.45+1.5*exp(-vC.x*.33))*(.7+.6*vC.z),uNight),a);`).replace('uniform float uNight', 'uniform float uT,uNight') });
  return points('fall-drops', g, n, m, uPix);
}
/** Soft clouds that roll up from the foot of the fall and drift away over the water. */
export function fallMist(w: number, out: number, u: U, light: string, noise: string, tier: Tier['name']) {
  const n = AT_FALL[tier][1], r = rnd(), id = new Float32Array(n * 4); for (let i = 0; i < n; i++) id.set([((i + r()) / n - .5) * w, r(), r(), r()], i * 4);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aS', new THREE.InstancedBufferAttribute(id, 4)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), w * .6 + 8);
  const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, fog: true, vertexShader: /* glsl */`
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec4 aS;uniform float uT;varying vec3 vQ;varying vec2 vP;varying float vA;
void main(){float life=4.+3.*aS.y,k=uT/life+aS.z,f=fract(k),n=floor(k);float s=1.3+3.*f+aS.w;vec3 p=vec3(aS.x+(fract(aS.w+n*.618)-.5)*5.+f*1.6,.5+s*.35+f*1.5,-(${(out + 2.2).toFixed(2)}+f*4.2));vec4 mvPosition=modelViewMatrix*vec4(p,1.);mvPosition.xy+=position.xy*s*vec2(1.25,.8);gl_Position=projectionMatrix*mvPosition;
 vQ=vec3(position.xy,aS.w*37.+n);vP=vec2(p.x,p.y+position.y*s*.8);vA=smoothstep(0.,.2,f)*(1.-f)*(1.-f)*smoothstep(1.,5.,-mvPosition.z);
 #include <logdepthbuf_vertex>
 #include <fog_vertex>
}`, fragmentShader: /* glsl */`
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform float uT,uNight,uSun;varying vec3 vQ;varying vec2 vP;varying float vA;${noise}
void main(){
 #include <logdepthbuf_fragment>
 float n=vn(vQ.xy*1.9+vQ.z+vec2(0.,-uT*.3))*.62+vn(vQ.xy*4.7-vQ.z)*.38,a=smoothstep(1.,.1,length(vQ.xy)+(n-.5)*.8)*n*vA*.62*smoothstep(-.1,.7,vP.y);if(a<.005)discard;${light}gl_FragColor=vec4(mix(vec3(.90,.95,.98)*(.32+.85*uSun),hue*(.25+.9*exp(-max(vP.y,0.)*.5)),uNight),a);
 #include <fog_fragment>
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` })); o.name = 'fall-mist'; o.renderOrder = 5; return o;
}
