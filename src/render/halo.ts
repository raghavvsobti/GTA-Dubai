import * as THREE from 'three';
import { env } from './env';
import type { Scene3 } from './scene';

/** What lights the air at night: the nearest street lamps, and the head lamps of cars. */
const LAMPS = 44, CARS = 14, MOST = LAMPS + CARS + 1, FAR = 170;
interface Car { x: number; y: number; z: number; h: number; len?: number; kind: string; v?: number }
/**
 * Light that hangs in damp air under a lamp and in front of a car: one draw call of flat cones that turn round their axis to the camera and add to what is behind them.
 * They are pictures, not lights, so three.js builds no shader again. Only where the picture ends in Post with its film curve: high and ultra.
 */
export class Halo {
  private o: THREE.InstancedMesh | null = null; private a = new Float32Array(MOST * 4); private d = new Float32Array(MOST * 4); private c = new Float32Array(MOST * 4); private near: [number, number, number, number, number, number][] = []; private own: THREE.Object3D | null = null; private power = { value: 0 };
  constructor(private s: Scene3) {
    if (s.tier.name !== 'high' && s.tier.name !== 'ultra') return; const g = new THREE.PlaneGeometry(1, 1), at = (n: string, v: Float32Array) => { const b = new THREE.InstancedBufferAttribute(v, 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); }; at('aAt', this.a); at('aAxis', this.d); at('aLight', this.c);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, uniforms: { uPower: this.power },
      vertexShader: `attribute vec4 aAt,aAxis,aLight;uniform float uPower;varying vec3 vC;varying vec3 vQ;
void main(){vec3 A=normalize(aAxis.xyz),E=cameraPosition-aAt.xyz;float v=uv.y,d=length(E);vec3 X=cross(A,E/d);float s=length(X);X/=max(s,.001);vec3 p=aAt.xyz+A*aAxis.w*v+X*(uv.x-.5)*2.*(.12+aAt.w*v);
vC=aLight.rgb*uPower*smoothstep(.06,.45,s)*smoothstep(${FAR}.,60.,d)*smoothstep(1.5,7.,d);/* a cone is no rectangle: the way from the middle and the half width go to the pixel apart, or the light slides to one edge along the seam of the two triangles */ float w=.12+aAt.w*v;vQ=vec3((uv.x*2.-1.)*w,v,w);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: 'varying vec3 vC;varying vec3 vQ;void main(){float q=vQ.x/vQ.z,u=min(1.,q*q),v=vQ.y,e=1.-v;gl_FragColor=vec4(vC*(exp(-u*2.6)*(1.-u)*(1.-u)*e*e*.62/(.3+v)),1.);}' });
    const o = this.o = new THREE.InstancedMesh(g, m, MOST); o.name = 'halo'; o.userData.gain = 1; o.frustumCulled = false; o.renderOrder = 7; o.count = 1; this.put(0, 0, -400, 0, 1, 0, -1, 0, 1, 0, 0, 0); s.scene.add(o);
  }
  private put(i: number, x: number, y: number, z: number, wide: number, dx: number, dy: number, dz: number, long: number, r: number, g: number, b: number) { this.a.set([x, y, z, wide], i * 4); this.d.set([dx, dy, dz, long], i * 4); this.c.set([r, g, b, 0], i * 4); }
  update(cars: readonly Car[] | undefined) {
    const o = this.o; if (!o) return; const night = env.uNight.value, s = this.s, e = s.camera.position; let n = 0; this.power.value = o.userData.gain * night * (.24 + .40 * env.uRain.value + .5 * env.uDust.value); 
    if (night > .3) {
      const l = this.near; l.length = 0; for (const q of s.lampField.posts) { const x = q[0] - s.ox, z = s.oy - q[1], d = Math.hypot(x - e.x, z - e.z); if (d < FAR) l.push([d, x, q[2], z, q[3], q[4]]); } l.sort((a, b) => a[0] - b[0]);
      for (const [, x, y, z, h, white] of l) { if (n >= LAMPS) break; this.put(n++, x, y + h, z, h * .85, 0, -1, 0, h * .97, 1, white ? .92 : .80, white ? .80 : .54); }
      const lamp = (x: number, y: number, z: number, h: number, w: number) => { /* short and faint: a long one lies on the road like a white mirror */ this.put(n++, x, y, z, .8, Math.cos(h), -.02, -Math.sin(h), 5, .20 * w, .19 * w, .165 * w); };
      const own = this.own ??= s.scene.getObjectByName('headlights') ?? null; if (own && (own.children[0] as THREE.SpotLight | undefined)?.intensity) { const r = own.rotation.y; lamp(own.position.x + Math.cos(r) * 2.2, own.position.y + .7, own.position.z - Math.sin(r) * 2.2, r, .8); }
      if (cars) for (const c of cars) { if (n >= MOST) break; if (c.kind === 'cyclist') continue; const L = (c.len ?? 4.6) / 2, x = c.x + Math.cos(c.h) * L - s.ox, z = s.oy - c.y - Math.sin(c.h) * L; if (Math.hypot(x - e.x, z - e.z) > 95) continue; lamp(x, c.z + .7, z, c.h, .7); }
    }
    if (!n) { if (o.count === 1 && this.a[1] === -400) return; this.put(0, 0, -400, 0, 1, 0, -1, 0, 1, 0, 0, 0); n = 1; } o.count = n; for (const k of ['aAt', 'aAxis', 'aLight']) { const b = o.geometry.attributes[k] as THREE.InstancedBufferAttribute; b.clearUpdateRanges(); b.addUpdateRange(0, n * 4); b.needsUpdate = true; }
  }
  dispose() { const o = this.o; if (o) { o.removeFromParent(); o.geometry.dispose(); (o.material as THREE.Material).dispose(); o.dispose(); } }
}
