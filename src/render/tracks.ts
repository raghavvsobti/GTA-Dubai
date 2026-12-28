import * as THREE from 'three';
import { GROUND, GROUND_DROP, groundOf } from '../core/ground';
import type { Vehicle } from '../core/vehicle';
import { env } from './env';
import { SandTrail } from './lead';
import { Spray } from './outings/spray';
import type { Scene3 } from './scene';

/** Marks at most (the oldest go first), and pieces of flying sand. */
const MANY: Record<Scene3['tier']['name'], [number, number]> = { low: [260, 0], medium: [700, 500], high: [1500, 1000], ultra: [1500, 1400] };
const TREAD = .46, STRIDE = .74, X = new THREE.Vector3(), Y = new THREE.Vector3();

/**
 * What you leave in loose sand: two ruts behind your car and the prints of your shoes, on dunes, beaches and bare plots. One draw call for all marks, one more for the sand that flies from the rear wheels while you drive there.
 * The marks are light only: one side of a hollow lies in shade and the other catches the sun.
 */
export class Tracks {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; private at: THREE.InstancedBufferAttribute; private ax: THREE.InstancedBufferAttribute; private up: THREE.InstancedBufferAttribute; private n = 0; private next = 0; private cap: number; private o = { x: 0, y: 0 };
  private lastCar: { x: number; y: number } | null = null; private lastFoot: { x: number; y: number } | null = null; private left = false; private spray: Spray | null = null; private quiet = 9; private t = performance.now(); private sun = new THREE.Color(); private sky = new THREE.Color(); private lamp: THREE.DirectionalLight | undefined;
  constructor(private s: Scene3) {
    const [cap, bits] = MANY[s.tier.name]; this.cap = cap; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); const a = () => new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    // aAt: middle, and its number. aAx: direction of travel times half the length, half the width. aUp: normal of the ground, kind (0 tyre, 1 left shoe, -1 right shoe).
    g.setAttribute('aAt', this.at = a()); g.setAttribute('aAx', this.ax = a()); g.setAttribute('aUp', this.up = a()); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, uniforms: { uSunDir: env.uSunDir, uNight: env.uNight, uLast: { value: 0 }, uCap: { value: cap } },
      vertexShader: 'attribute vec4 aAt,aAx,aUp;uniform float uLast,uCap;varying vec2 q,vHalf;varying float vK,vA,vN;varying vec3 vS;uniform vec3 uSunDir;void main(){vec3 N=normalize(aUp.xyz),F=normalize(aAx.xyz),R=normalize(cross(F,N));float l=length(aAx.xyz);q=position.xz;vHalf=vec2(l,aAx.w);vK=aUp.w;vN=aAt.w;vS=vec3(dot(uSunDir,F),dot(uSunDir,R),dot(uSunDir,N));vec4 v=viewMatrix*modelMatrix*vec4(aAt.xyz+F*l*q.x+R*aAx.w*q.y+N*.035,1.);vA=(1.-smoothstep(45.,90.,-v.z))*smoothstep(uCap,uCap*.82,uLast-aAt.w);gl_Position=projectionMatrix*v;}',
      fragmentShader: `varying vec2 q,vHalf;varying float vK,vA,vN;varying vec3 vS;uniform float uNight;
void main(){ vec2 m=q*vHalf;float deep,side;vec2 g; /* deep: how far the sand is pressed. g: slope of the hollow, along and across */
 if(abs(vK)<.5){ float e=abs(q.y),w=fwidth(q.x*vHalf.x);deep=(1.-smoothstep(.62,.98,e))*smoothstep(1.,.86,abs(q.x));float lug=.5+.5*sin(6.2832*(m.x/.115+abs(q.y)*.9));lug=mix(lug,.5,smoothstep(.03,.08,w));g=vec2(0.,sign(q.y)*smoothstep(.30,.75,e)*(1.-smoothstep(.75,1.,e)));deep*=.62+.38*lug; }
 else { vec2 p=vec2(q.x,q.y*sign(vK));float waist=p.x>-.15?.80-.42*pow(max(0.,p.x-.42),2.)*2.2:.62-.10*p.x;waist-=.22*exp(-pow((p.x+.12)/.24,2.));p.y-=.10*p.x;float d=max(abs(p.y)/max(waist,.05),abs(p.x)*1.03);deep=1.-smoothstep(.72,1.,d);g=normalize(vec2(p.x,p.y*1.6)+1e-4)*smoothstep(.45,.80,d)*(1.-smoothstep(.88,1.,d));deep*=.8+.2*sin(m.x*230.); }
 /* the wall that looks to the sun is lit, the other one lies in shade */ float day=1.-uNight,k=-dot(g,vS.xy)*day,dark=clamp(.26*deep+.62*max(-k,0.),0.,.8),pale=clamp(.24*max(k,0.),0.,.2);
 float a=max(dark,pale)*vA;if(a<.004)discard;gl_FragColor=vec4(mix(vec3(.075,.045,.022),vec3(.85,.58,.33)*day,step(dark,pale)),a); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.name = 'tracks'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.visible = false; s.scene.add(this.mesh); if (bits) { this.spray = new Spray(bits); this.spray.mesh.visible = false; s.scene.add(this.spray.mesh); } s.onRebase.push(() => this.put()); now = this;
  }
  private put() { this.s.p(this.o.x, this.o.y, 0, this.mesh.position); this.spray?.mesh.position.copy(this.mesh.position); }
  private high(x: number, y: number) { return this.s.world.terrain(x, y) - GROUND_DROP; }
  private mark(x: number, y: number, h: number, half: number, wide: number, kind: number) {
    if (!this.n || Math.hypot(x - this.o.x, y - this.o.y) > 3000) { this.o.x = x; this.o.y = y; this.n = this.next = 0; this.put(); }
    const i = this.next % this.cap, z = this.high(x, y), e = .35; X.set(Math.cos(h), 0, -Math.sin(h)); Y.set((this.high(x - e, y) - this.high(x + e, y)) / (2 * e), 1, (this.high(x, y + e) - this.high(x, y - e)) / (2 * e)).normalize(); X.addScaledVector(Y, -X.dot(Y)).normalize().multiplyScalar(half);
    this.at.setXYZW(i, x - this.o.x, z, -(y - this.o.y), this.next); this.ax.setXYZW(i, X.x, X.y, X.z, wide); this.up.setXYZW(i, Y.x, Y.y, Y.z, kind); for (const q of [this.at, this.ax, this.up]) { q.addUpdateRange(i * 4, 4); q.needsUpdate = true; }
    this.next++; this.n = Math.min(this.cap, this.next); this.mesh.geometry.instanceCount = this.n; this.mesh.visible = true; this.mesh.material.uniforms.uLast.value = this.next;
  }
  /** Your car, once a picture. */
  car(c: Vehicle) {
    const t = performance.now(), dt = Math.min(.1, (t - this.t) / 1000); this.t = t; const on = c.onSand && !c.airborne && !SandTrail.live, S = this.spray; this.quiet = on && Math.abs(c.vx) > 1.2 ? 0 : this.quiet + dt;
    if (on) { const q = this.lastCar, d = q ? Math.hypot(c.x - q.x, c.y - q.y) : 0; if (!q || d > 5) this.lastCar = { x: c.x, y: c.y }; else if (d >= TREAD * 1.9) { const h = Math.atan2(c.y - q.y, c.x - q.x), b = c.spec.wheelbase / 2, w = c.spec.track / 2, ch = Math.cos(c.heading), sh = Math.sin(c.heading), mx = (c.x + q.x) / 2 - ch * b, my = (c.y + q.y) / 2 - sh * b; for (const e of [-w, w]) this.mark(mx - sh * e, my + ch * e, h, d / 2 * 1.06, .125 + Math.min(.05, Math.abs(c.vy) * .01), 0); this.lastCar = { x: c.x, y: c.y }; } } else this.lastCar = null;
    if (!S) return; const fly = this.quiet < 4; S.mesh.visible = fly && this.mesh.visible; if (!fly) return; const v = c.vx, a = Math.abs(v);
    if (on && a > 1.2 && this.n) { const slip = Math.min(1, Math.abs(c.vy) / 4 + Math.max(0, c.ax) / 9), ch = Math.cos(c.heading), sh = Math.sin(c.heading), n = dt * S.n * .06 * Math.min(1, a / 8) * (.45 + 2 * slip), b = c.spec.wheelbase / 2 + .3, w = c.spec.track / 2, dir = Math.sign(v); for (const e of [-w, w]) { const x = c.x - ch * b * dir - sh * e, y = c.y - sh * b * dir + ch * e; S.emit(x - this.o.x, this.high(x, y) + .08, -(y - this.o.y), -ch * v * .25, .9 + slip * 1.7, sh * v * .25, 1.1, n, .5); } }
    const L = this.lamp ??= this.s.scene.children.find(o => (o as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight | undefined, pale = (c: THREE.Color, k: number) => { const g = .2126 * c.r + .7152 * c.g + .0722 * c.b; return c.setRGB(c.r * .3 + g * .7, c.g * .3 + g * .7, c.b * .3 + g * .7).multiplyScalar(k); };
    if (L) S.step(dt, pale(this.sun.copy(L.color), L.intensity * .34), pale(this.sky.copy((this.s.scene.fog as THREE.FogExp2).color), 1.45));
  }
  /** You on foot, once a picture. h = heading, v = metres a second. */
  foot(x: number, y: number, h: number, v: number) {
    const q = this.lastFoot, d = q ? Math.hypot(x - q.x, y - q.y) : 0; if (q && d < (v > 2.5 ? STRIDE * 1.5 : STRIDE)) return; this.lastFoot = { x, y }; if (!q || d > 4) return; const w = this.s.world; if (groundOf(w.tiles, x, y) !== GROUND.sand || w.surface(x, y, w.terrain(x, y)).edge || Math.abs(w.surface(x, y, w.terrain(x, y)).z - w.terrain(x, y)) > .05) return;
    this.left = !this.left; const e = this.left ? .11 : -.11; this.mark(x - Math.sin(h) * e, y + Math.cos(h) * e, h, .165, .068, this.left ? 1 : -1);
  }
}
/** The marks of the scene of now. The car and the figure of the player write to it. */
export let now: Tracks | null = null;
