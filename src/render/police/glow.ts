/** The shine round lamps, the beam of the search light and the disc of the rotor: soft shapes in one draw call. They only add light, the rotor alone takes a little away. */
import * as THREE from 'three';
import { sent } from '../send';

const CAP = 72, V = new THREE.Vector3();
/** aA: place, half size in metres. aB: 0 a round shine that faces the eye, w the least part of the picture's height it covers. 1 a beam: xyz its far end, w half the width there. 2 a flat disc. aC: colour, and which of the three. */
const VS = /* glsl */`attribute vec4 aA,aB,aC;varying vec2 vU;varying vec4 vC;varying float vN;
void main(){vU=position.xy*2.;vC=aC;vec4 c=viewMatrix*vec4(aA.xyz,1.);vN=1.;
if(aC.w<.5){float s=max(aA.w,aB.w*-c.z);c.xyz+=normalize(-c.xyz)*min(.55,-c.z*.3);c.xy+=vU*s;vN=smoothstep(.6,2.5,-c.z);}
else if(aC.w<1.5){vec4 e=viewMatrix*vec4(aB.xyz,1.);vec3 d=e.xyz-c.xyz,o=normalize(cross(d,-c.xyz-d*.5));float t=vU.y*.5+.5;vN=1.-abs(dot(normalize(d),normalize(c.xyz+d*.5)));c.xyz+=d*t+o*vU.x*mix(aA.w,aB.w,t);}
else c=viewMatrix*vec4(aA.xyz+vec3(vU.x,0.,vU.y)*aA.w,1.);
gl_Position=projectionMatrix*c;}`;
const FS = /* glsl */`varying vec2 vU;varying vec4 vC;varying float vN;
void main(){float a=0.,k;
if(vC.w<.5){float r=length(vU);if(r>1.)discard;k=1.-r;k=(k*k*.32+pow(k,9.)*1.5+.55*pow(k,2.)*exp(-60.*vU.y*vU.y))*vN;}
else if(vC.w<1.5){float t=vU.y*.5+.5,x=1.-vU.x*vU.x;k=x*x*(.18+.82*(1.-t)*(1.-t))*smoothstep(0.,.02,t)*(1.-smoothstep(.82,1.,t))*(.35+.65*vN);}
else{float r=length(vU);if(r>1.||r<.1)discard;a=vC.r*(.6+.4*smoothstep(.5,1.,r))*(1.-smoothstep(.985,1.,r));k=0.;}
gl_FragColor=vec4(vC.rgb*k*step(vC.w,1.5),a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export class Glow {
  readonly mesh: THREE.InstancedMesh; private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute; private c: THREE.InstancedBufferAttribute; private n = 0;
  constructor() {
    const g = new THREE.PlaneGeometry(1, 1), at = () => new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; g.setAttribute('aA', this.a = at()); g.setAttribute('aB', this.b = at()); g.setAttribute('aC', this.c = at());
    const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide });
    const o = this.mesh = new THREE.InstancedMesh(g, m, CAP); o.count = 0; o.frustumCulled = false; o.renderOrder = 7; o.name = 'police-glow';
  }
  begin() { this.n = 0; }
  private put(p: THREE.Vector3, size: number, x: number, y: number, z: number, w: number, r: number, g: number, b: number, kind: number) { const n = this.n; if (n >= CAP) return; this.n++; this.a.setXYZW(n, p.x, p.y, p.z, size); this.b.setXYZW(n, x, y, z, w); this.c.setXYZW(n, r, g, b, kind); }
  /** A lamp, size = metres of its shine. least: it never gets smaller than this part of the picture. */
  lamp(p: THREE.Vector3, size: number, r: number, g: number, b: number, least = .004) { this.put(p, size, 0, 0, 0, least, r, g, b, 0); }
  beam(from: THREE.Vector3, to: THREE.Vector3, w0: number, w1: number, r: number, g: number, b: number) { this.put(from, w0, to.x, to.y, to.z, w1, r, g, b, 1); }
  /** dark = how much of what lies behind it goes away */ disc(p: THREE.Vector3, r: number, dark: number) { this.put(p, r, 0, 0, 0, 0, dark, 0, 0, 2); }
  end() { const o = this.mesh; o.count = this.n; o.visible = this.n > 0; if (!this.n) return; sent(this.a, this.n); sent(this.b, this.n); sent(this.c, this.n); }
  /** one invisible point, so that the card has everything before it is needed */ warm() { this.begin(); this.lamp(V.set(0, -500, 0), .01, 0, 0, 0, 0); this.end(); }
}
