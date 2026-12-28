import * as THREE from 'three';
import type { WayAhead } from '../game/wayAhead';
import type { Scene3 } from './scene';

/** How far the arrows on the road reach, in metres. */
export const WAY_REACH = 190; const N = 72;
/** The way to the goal, painted on the road: arrows in the colour of the route on the map. */
export class WayLine {
  private pos = new Float32Array(N * 9); private at = new Float32Array(N * 6); private g = new THREE.BufferGeometry(); private o = { x: 0, y: 0 }; private clock = 0;
  private m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, toneMapped: false,
    uniforms: { uCar: { value: 0 }, uT: { value: 0 }, uLight: { value: 1 }, uShow: { value: 0 }, uReach: { value: WAY_REACH } },
    vertexShader: 'attribute vec2 at;varying vec2 v;void main(){v=at;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float uCar,uT,uLight,uShow,uReach;varying vec2 v;void main(){
float d=v.x-uCar,a=abs(v.y),p=(v.x+(1.-a)*-1.15-uT)/6.,w=max(fwidth(p),.0005),f=fract(p),bar=smoothstep(0.,w*1.5,f)*(1.-smoothstep(.27-w,.27+w,f));
bar=mix(bar,.27,smoothstep(.18,.5,w)); float edge=1.-smoothstep(1.-fwidth(a)*1.5-.02,1.,a),near=smoothstep(4.,11.,d),far=1.-smoothstep(uReach*.62,uReach*.97,d);
gl_FragColor=vec4(vec3(1.,.7,.12)*uLight,(bar*.86+.13)*edge*near*far*uShow);}` });
  private mesh = new THREE.Mesh(this.g, this.m); private show = 0; private put = () => { this.s.p(this.o.x, this.o.y, 0, this.mesh.position); };
  constructor(private s: Scene3) {
    const ix: number[] = []; for (let i = 0; i < N - 1; i++) { const a = i * 3; ix.push(a, a + 1, a + 3, a + 3, a + 1, a + 4, a + 1, a + 2, a + 4, a + 4, a + 2, a + 5); } this.g.setIndex(ix);
    this.g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); this.g.setAttribute('at', new THREE.BufferAttribute(this.at, 2).setUsage(THREE.DynamicDrawUsage)); this.g.setDrawRange(0, 0);
    this.mesh.name = 'way-line'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; s.scene.add(this.mesh); s.onRebase.push(this.put);
  }
  /** A new course, a few times a second. */
  set(w: WayAhead) {
    const n = Math.min(N, w.x.length); if (n < 3) { this.g.setDrawRange(0, 0); return; } this.o.x = w.x[0]; this.o.y = w.y[0]; this.put();
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = w.x[b] - w.x[a], dy = w.y[b] - w.y[a], l = Math.hypot(dx, dy) || 1; for (const k of [0, 1, 2]) { const side = (k - 1) * .82; this.pos.set([w.x[i] + dy / l * side - this.o.x, w.z[i] + .045, -(w.y[i] - dx / l * side - this.o.y)], (i * 3 + k) * 3); this.at.set([w.s[i], k - 1], (i * 3 + k) * 2); } }
    this.g.setDrawRange(0, (n - 1) * 12); this.g.attributes.position.needsUpdate = this.g.attributes.at.needsUpdate = true;
  }
  /** Every picture. on = the way is to be seen, progress = metres driven of the route, night 0 to 1, still = no motion in the arrows. */
  step(dt: number, on: boolean, progress: number, night: number, still: boolean) {
    this.show += Math.sign((on ? 1 : 0) - this.show) * Math.min(Math.abs((on ? 1 : 0) - this.show), dt * 2.5); this.mesh.visible = this.show > .01; if (!still) this.clock = (this.clock + dt * 2.2) % 6; const u = this.m.uniforms; u.uCar.value = progress; u.uT.value = this.clock; u.uShow.value = this.show; u.uLight.value = 1 - .45 * night;
  }
  dispose() { const l = this.s.onRebase, i = l.indexOf(this.put); if (i >= 0) l.splice(i, 1); this.s.scene.remove(this.mesh); this.g.dispose(); this.m.dispose(); }
}
