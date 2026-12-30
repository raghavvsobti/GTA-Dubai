import * as THREE from 'three';

/**
 * The dark on the ground under a car or a person. The light of the sky does not get there, with or without sun: in the shade of a house, under clouds
 * and at night there is no sun shadow, and without this a car floats. It needs no light and no shadow map, so every tier has it.
 * One formula for the car of the player (rig.ts) and for traffic, parked cars and walkers (the class below).
 * p = metres from the middle, x along the car. hs = half the length and half the width of the body.
 */
export const UNDER_SHAPE = /* glsl */`
float underBody(vec2 p,vec2 hs){vec2 q=abs(p)-hs+.45;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.45;return 1.-.70*(1.-smoothstep(-.45,.50,d));}
float underTyre(vec2 p,vec2 at){vec2 w=(p-at)/vec2(.36,.20);return 1.-.80*exp(-dot(w,w));}
float underFeet(vec2 p,float r){return 1.-.62*(1.-smoothstep(r*.25,r*1.6,length(p)));}`;

/** How far the plane reaches past the body, and how high it lies over the height of the wheels: the drawn road is up to 3 cm above that. */
export const UNDER_EDGE = .8, UNDER_UP = .06;

/** Shoes: soft from the middle to the edge, no disc. By day the shadow of the sun does the work and this is only a breath of dark; at night it is all there is. The high settings paint into light, not into the colours of the screen. There the same share of dark looks much weaker, so it is brought to what the eye sees on low. */
const SHOES = /* glsl */`uniform float uNight;float underShoes(vec2 p,float r){float k=1.-mix(.30,.46,uNight)*exp(-dot(p,p)/(r*r*.42));return linearToOutputTexel(vec4(.5,.5,.5,1.)).g>.6?k:pow(k,2.);}`;

/* in pieces: see UNDER in rig.ts */ const QUAD = new THREE.PlaneGeometry(1, 1, 4, 3).rotateX(-Math.PI / 2), M = new THREE.Matrix4(), NONE = new THREE.Matrix4().makeScale(0, 0, 0), Q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3();

/**
 * Patches for many cars and people in one draw call. A slot holds a car (its matrix, length and width) or a person (a place and a radius).
 * A patch lies in the plane of its car, so it follows the slope. A kerb beside it is higher and hides it. It fades between 55 and 80 m from the eye.
 */
export class Under {
  /** 0 = day, 1 = night: how much of the dark under people is needed */ readonly night = { value: 0 };
  readonly mesh: THREE.InstancedMesh; private size: THREE.InstancedBufferAttribute; /** squads of 16 slots with something new */ private fresh: Uint8Array;
  constructor(readonly cap: number) {
    this.fresh = new Uint8Array(Math.ceil(cap / 16)).fill(1);
    const g = QUAD.clone(); this.size = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aSize', this.size);
    const m = new THREE.ShaderMaterial({
      uniforms: { uNight: this.night }, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      vertexShader: `attribute vec4 aSize;varying vec2 p;varying vec4 vS;varying float vF;void main(){vS=aSize;vec2 full=aSize.x>0.?aSize.xy+${UNDER_EDGE.toFixed(1)}:vec2(aSize.y*1.7);p=position.xz*2.*full;vec4 v=modelViewMatrix*instanceMatrix*vec4(p.x,${UNDER_UP.toFixed(2)},p.y,1.);vF=1.-smoothstep(55.,80.,-v.z);gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec2 p;varying vec4 vS;varying float vF;${UNDER_SHAPE}${SHOES}
void main(){float k=vS.x>0.?underBody(p,vS.xy)*underTyre(abs(p),vS.zw):vS.z>.5?underShoes(p,vS.y):underFeet(p,vS.y);gl_FragColor=vec4(0.,0.,0.,(1.-k)*vF);}`,
    });
    const o = this.mesh = new THREE.InstancedMesh(g, m, cap); o.frustumCulled = false; o.renderOrder = 1; o.name = 'under'; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < cap; i++) o.setMatrixAt(i, NONE);
  }
  /** A car: the matrix of its body (the origin on the road under its middle), length and width in metres. */
  car(i: number, m: THREE.Matrix4, len: number, wid: number) { if (i >= this.cap) return; this.fresh[i >> 4] = 1; this.mesh.setMatrixAt(i, m); this.size.setXYZW(i, len / 2, wid / 2, len * .31, wid / 2 - .12); }
  /** A person: where the feet are, in the space of the scene, and the radius. shoes = a person, not the foot of a plant. */
  feet(i: number, at: THREE.Vector3, r = .32, shoes = false) { if (i >= this.cap) return; this.fresh[i >> 4] = 1; this.mesh.setMatrixAt(i, M.compose(P.copy(at), Q.identity(), ONE)); this.size.setXYZW(i, 0, r, shoes ? 1 : 0, 0); }
  /** Empties the slots from a up to b. */
  clear(a: number, b: number) { for (let i = a; i < Math.min(b, this.cap); i++) { this.fresh[i >> 4] = 1; this.mesh.setMatrixAt(i, NONE); } }
  /** Sends the slots that were written since the last picture. Called more than once in a picture it adds up. */
  sent() {
    const f = this.fresh, m = this.mesh.instanceMatrix, s = this.size; let any = false; if (m.updateRanges.length > 40) { /* nobody drew it for a while */ m.clearUpdateRanges(); s.clearUpdateRanges(); f.fill(1); } for (let a = 0; a < f.length; a++) if (f[a]) { let b = a; while (b < f.length && f[b]) f[b++] = 0; const n = Math.min(b * 16, this.cap) - a * 16; m.addUpdateRange(a * 256, n * 16); s.addUpdateRange(a * 64, n * 4); any = true; a = b; }
    if (any) m.needsUpdate = s.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
