/** What is in the hand, built from a few simple bodies, and the light of a shot: flash, path and glow. All of it is there from the loading picture on. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ArmId } from '../../game/gang/arms';

const paint = (g: THREE.BufferGeometry, colour: number) => { const c = new THREE.Color(colour), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
/** forward is +x, up is +y, the hand is at 0. Length, height, width, then the middle. */
const box = (l: number, h: number, w: number, x: number, y: number, z: number, c: number, turn = 0) => paint(new THREE.BoxGeometry(l, h, w).rotateZ(turn).translate(x, y, z), c);
const rod = (r: number, l: number, x: number, y: number, z: number, c: number, r2 = r) => paint(new THREE.CylinderGeometry(r2, r, l, 10).rotateZ(-Math.PI / 2).translate(x, y, z), c);
const DARK = 0x23262b, STEEL = 0x5b6068, WOOD = 0x7a4a26, SAND = 0xb59a6a, TEAL = 0x1f7f7a, BRASS = 0xc89b3c;
const MADE: Partial<Record<ArmId, () => THREE.BufferGeometry[]>> = {
  bat: () => [rod(.014, .26, .02, 0, 0, 0x2b2b30), box(.5, .035, .1, .4, 0, 0, 0xd8b57c), box(.5, .02, .05, .4, .026, 0, 0xc79f62), box(.12, .037, .102, .32, 0, 0, TEAL)],
  karak: () => [box(.19, .032, .026, .055, .05, 0, STEEL), box(.17, .02, .024, .05, .026, 0, DARK), box(.045, .1, .026, -.012, -.022, 0, WOOD, -.24), box(.05, .008, .02, .042, .002, 0, DARK), rod(.007, .03, .16, .052, 0, DARK), box(.012, .01, .006, .13, .07, 0, BRASS)],
  samoom: () => [box(.3, .06, .042, .09, .045, 0, DARK), rod(.012, .14, .3, .052, 0, STEEL), box(.045, .1, .03, -.012, -.025, 0, TEAL, -.2), box(.032, .17, .026, .12, -.06, 0, STEEL, .12), box(.17, .02, .02, -.14, .055, 0, STEEL), box(.02, .1, .03, -.225, .03, 0, DARK), box(.12, .016, .018, .07, .083, 0, SAND)],
  haboob: () => [rod(.015, .56, .36, .055, 0, STEEL), rod(.015, .44, .3, .026, 0, DARK), box(.17, .042, .046, .3, .022, 0, WOOD), box(.18, .062, .04, .02, .035, 0, DARK), box(.27, .055, .036, -.17, -.005, 0, WOOD, .22), box(.02, .085, .038, -.3, -.035, 0, DARK, .22)],
  halwa: () => [box(.12, .05, .085, .05, .02, 0, 0xd99a3a), box(.122, .02, .087, .05, .02, 0, 0x8c2f2f), rod(.008, .012, .05, .052, 0, 0xff3b28), box(.03, .012, .03, .08, .05, 0, DARK)],
  shamal: () => [paint(new THREE.CylinderGeometry(.034, .036, .15, 10).translate(.02, .02, 0), 0x3f7d4a), paint(new THREE.CylinderGeometry(.013, .024, .07, 10).translate(.02, .13, 0), 0x3f7d4a), paint(new THREE.BoxGeometry(.03, .07, .012).rotateZ(.3).translate(.03, .19, 0), 0xe8dcc4)],
};
const F = new THREE.Vector3(), U = new THREE.Vector3(), S = new THREE.Vector3(), M = new THREE.Matrix4();
export class Weapons {
  private at: Partial<Record<ArmId, THREE.Mesh>> = {}; private shown: ArmId | null = null; readonly muzzle = new THREE.Vector3();
  constructor(group: THREE.Object3D) { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .48, metalness: .35 }); for (const k of Object.keys(MADE) as ArmId[]) { const o = new THREE.Mesh(mergeGeometries(MADE[k]!())!, m); o.matrixAutoUpdate = false; o.frustumCulled = false; o.visible = false; o.castShadow = false; o.name = 'arm-' + k; group.add(o); this.at[k] = o; } }
  /** the shape of one of them, for what lies on the ground */ shape(k: ArmId) { return this.at[k]!.geometry; }
  /** hand = middle of the fist, along = where it points, up = its upper side. */
  show(k: ArmId | null, hand: THREE.Vector3, along: THREE.Vector3, up: THREE.Vector3) {
    if (k !== this.shown) { if (this.shown && this.at[this.shown]) this.at[this.shown]!.visible = false; this.shown = k; } const o = k && this.at[k]; if (!o) return; o.visible = true; F.copy(along).normalize(); S.crossVectors(F, up).normalize(); U.crossVectors(S, F); M.makeBasis(F, U, S); M.setPosition(hand); o.matrix.copy(M); o.matrixWorldNeedsUpdate = true; const l = k === 'haboob' ? .64 : k === 'samoom' ? .37 : .18; this.muzzle.copy(hand).addScaledVector(F, l).addScaledVector(U, .05);
  }
}

const N = 36, LINE = 0, FLASH = 1, GLOW = 2;
/** Paths, flashes and the glow around them: one mesh of quads. */
export class Lights {
  private a = new Float32Array(N * 4); private b = new Float32Array(N * 4); private t = new Float32Array(N).fill(-1); private long = new Float32Array(N); private i = 0; private mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  constructor(group: THREE.Object3D) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aA', new THREE.InstancedBufferAttribute(this.a, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(this.b, 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = N;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: `attribute vec4 aA,aB;varying vec2 vQ;varying float vA,vK,vS;void main(){ vQ=position.xy;float k=floor(aB.w);vK=k;vS=aA.x*7.+aA.z*3.;float u=aA.w;vA=1.-u; if(u<0.||u>=1.){gl_Position=vec4(2.,2.,2.,1.);return;} vec4 A=viewMatrix*vec4(aA.xyz,1.); if(k<.5){ vec4 B=viewMatrix*vec4(aB.xyz,1.); if(B.z>-.2){B=mix(A,B,(-.2-A.z)/(B.z-A.z));} float a=clamp(u*1.4,0.,1.); vec4 P=mix(A,B,a*.55),Q=mix(A,B,min(1.,a+.5)); vec2 n=normalize(vec2(-(Q.y-P.y),Q.x-P.x)+1e-5); vec4 v=mix(P,Q,position.y*.5+.5); v.xy+=n*position.x*(.006+.0011*-v.z); gl_Position=projectionMatrix*v; return; } float s=fract(aB.w)*10.; A.xy+=position.xy*s*(k<1.5?(.7+.5*u):1.); A.z+=.12; gl_Position=projectionMatrix*A; }`,
      fragmentShader: `varying vec2 vQ;varying float vA,vK,vS;void main(){ float d=length(vQ);vec3 c;float a; if(vK<.5){a=vA*(1.-abs(vQ.x))*.8;c=vec3(1.,.8,.45);} else if(vK<1.5){ float w=atan(vQ.y,vQ.x),r=.45+.4*pow(abs(sin(w*2.5+vS)),3.); a=smoothstep(r,r*.15,d)*vA; c=mix(vec3(1.,.5,.12),vec3(1.,.95,.75),smoothstep(.5,0.,d))*2.2; } else { a=pow(max(0.,1.-d),2.)*vA*.35;c=vec3(1.,.62,.25);} if(a<.004)discard; gl_FragColor=vec4(c*a,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12; this.mesh.name = 'shots'; group.add(this.mesh);
  }
  private put(kind: number, a: THREE.Vector3, b: THREE.Vector3 | null, size: number, long: number) { const i = this.i = (this.i + 1) % N; this.a[i * 4] = a.x; this.a[i * 4 + 1] = a.y; this.a[i * 4 + 2] = a.z; this.b[i * 4] = b?.x ?? 0; this.b[i * 4 + 1] = b?.y ?? 0; this.b[i * 4 + 2] = b?.z ?? 0; this.b[i * 4 + 3] = kind + Math.min(.99, size / 10); this.t[i] = 0; this.long[i] = long; this.mesh.visible = true; }
  flash(at: THREE.Vector3, size: number) { this.put(FLASH, at, null, size, .055); this.put(GLOW, at, null, size * 5, .09); }
  line(a: THREE.Vector3, b: THREE.Vector3) { this.put(LINE, a, b, 0, .09); }
  update(dt: number) { if (!this.mesh.visible) return; let any = false; for (let i = 0; i < N; i++) { if (this.t[i] < 0) { this.a[i * 4 + 3] = -1; continue; } this.a[i * 4 + 3] = this.t[i] / this.long[i]; if (this.t[i] >= this.long[i]) this.t[i] = -1; else { any = true; this.t[i] += dt || 1e-4; } } this.mesh.geometry.attributes.aA.needsUpdate = this.mesh.geometry.attributes.aB.needsUpdate = true; this.mesh.visible = any; }
  /** Behind the loading picture. */ warm() { this.mesh.visible = true; }
  moved(dx: number, dy: number) { for (let i = 0; i < N; i++) for (const k of [this.a, this.b]) { k[i * 4] -= dx; k[i * 4 + 2] += dy; } }
}

