import * as THREE from 'three';
import { RoomStage } from '../../game/story/director';
import type { LiveId, RoomId, Who } from '../../game/story/types';
import { Room, type RoomShot } from '../rooms';
import type { LiveOptions, LiveStage } from './live';

const deg = Math.PI / 180;
/** Slow circle of the boat in the wide basin of the Marina. All of it is water, tests/outings.test.ts checks it. */
export const DHOW = { x: -16655, y: -18965, a: 112, b: 78, turn: 48 * deg, speed: 1.7 };
/** Middle of the deck on the map. h = heading of the x axis of the model, up = metres over the ground. */
export const TERRACES = { dhow: { x: DHOW.x, y: DHOW.y, h: 0, up: 0 }, skydeck: { x: -2660, y: -5326, h: 120 * deg, up: 330 }, beachclub: { x: -10722, y: -10800, h: 129.7 * deg, up: 1.1 } } as const;
export type TerraceId = keyof typeof TERRACES;
/** Place and heading of the boat after t seconds. */
export function course(t: number) {
  const { a, b, turn } = DHOW, u = -t * DHOW.speed / Math.sqrt((a * a + b * b) / 2), c = Math.cos(turn), s = Math.sin(turn), px = a * Math.cos(u), py = b * Math.sin(u), vx = a * Math.sin(u), vy = -b * Math.cos(u);
  return { x: DHOW.x + px * c - py * s, y: DHOW.y + px * s + py * c, h: Math.atan2(vx * s + vy * c, vx * c - vy * s) };
}
/** Water of the Marina over the zero of the map, and the upper deck over the water. */
const WATER = .6, DECK = 3.35;

/** A deck with baked light in front of the living city: boat, view deck, beach. The model is a room (docs/ROOMS.md), the city is drawn first with the same eyes. */
export class Terrace extends RoomStage implements LiveStage {
  readonly flow = false; readonly inside = null; readonly focus = { x: 0, y: 0 }; readonly back: { scene: THREE.Scene; camera: THREE.PerspectiveCamera }; private clock = 0; private n = 0; private at = { x: 0, y: 0, z: 0, h: 0 }; private foam: THREE.Mesh | null = null; private wides: RoomShot[];
  static async open(id: TerraceId, o: LiveOptions, tier: Room['tier']) {
    const h = id === 'dhow' ? course(0).h : TERRACES[id].h, room = await Room.open(id as unknown as RoomId, o.s, tier, o.hour, { map: o.s.scene.environment, turn: h }); room.scene.background = null; return new Terrace(id, room, o);
  }
  private constructor(readonly id: TerraceId, room: Room, private o: LiveOptions) {
    super(o.s, room, o.cast, o.members, o.look); this.back = { scene: o.s.scene, camera: o.s.camera.clone() }; this.wides = ['a', 'd', 'e'].flatMap(k => room.shots.get(k) ?? []); this.where(0); o.s.fine = id === 'dhow' ? .55 : id === 'skydeck' ? -1 : .4; if (id === 'dhow') this.wake();
  }
  view() {}
  /** Wide pictures change: over the deck, along the rail, from outside. */
  override speak(who: Who | null) { if (who && this.wides.length) this.room.shots.set('a', this.wides[(this.n++ >> 2) % this.wides.length]); super.speak(who); }
  private where(t: number) {
    const id = this.id, a = this.at; if (id === 'dhow') Object.assign(a, course(t), { z: WATER + DECK }); else { const T = TERRACES[id]; a.x = T.x; a.y = T.y; a.h = T.h; a.z = this.o.s.world.terrain(T.x, T.y) + T.up; } this.focus.x = a.x; this.focus.y = a.y;
  }
  override step(dt: number, night: number, still: boolean) {
    this.clock += dt; super.step(dt, night, still); this.where(this.clock); const s = this.o.s, c = s.camera, a = this.at, t = this.clock, k = this.id === 'dhow' && !still ? 1 : 0;
    // The same eyes in the city, turned and moved with the deck. The city loads and hides its tiles for this camera.
    P.copy(c.position); Q.copy(c.quaternion); M.setFromEuler(E.set(k * (Math.sin(t * .62) * .0075 + Math.sin(t * 1.03 + 1) * .003), a.h, k * Math.sin(t * .47 + 2) * .003, 'YXZ')); O.copy(P).applyQuaternion(M);
    const set = () => { s.p(a.x, a.y, a.z, c.position); c.position.add(O); c.quaternion.copy(M).multiply(Q); c.updateMatrixWorld(); }; set(); s.update(a.x, a.y, Math.cos(a.h) * k * 40, Math.sin(a.h) * k * 40, dt); set();
    const b = this.back.camera; b.copy(c, false); b.updateMatrixWorld(true); c.position.copy(P); c.quaternion.copy(Q); c.updateMatrixWorld(); if (this.foam) (this.foam.material as THREE.ShaderMaterial).uniforms.uT.value = t;
  }
  /** Foam along the hull and the light of the boat on the water. */
  private wake() {
    const g = new THREE.PlaneGeometry(64, 26).rotateX(-Math.PI / 2).translate(-12, .02 - DECK, 0), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 } }, vertexShader: 'varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float uT;varying vec2 vP;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float x=vP.x,z=abs(vP.y),w=2.9*sqrt(max(0.,1.-pow(max(0.,(x-1.)/10.8),2.4)))*smoothstep(-11.6,-7.,x)+.02;vec2 q=vec2(x+uT*1.7,vP.y);float t=n(q*1.3)*.5+n(q*3.1+7.)*.3+n(q*7.7)*.2;
float side=exp(-max(0.,z-w)*2.6)*smoothstep(12.2,8.,x)*step(-10.5,x),arm=exp(-pow((z-(w*.4+max(0.,8.-x)*.24+1.))*1.5,2.))*smoothstep(-42.,-4.,x)*smoothstep(11.,5.,x),tail=smoothstep(-44.,-11.,x)*(1.-smoothstep(-11.,-9.,x))*exp(-z*z*.13);
float f=smoothstep(.42,.80,t+side*.34+tail*.12-.05)*(side*.9+arm*.35+tail*.55),r=length(vec2(max(0.,abs(x)-9.),max(0.,z-w)));vec3 warm=vec3(1.,.60,.26)*exp(-r*.55)*(.05+.16*pow(n(vec2(q.x*.9,q.y*3.3)),2.));gl_FragColor=vec4(vec3(.34,.37,.42)*f+warm,clamp(f*.8+exp(-r*.6)*.22,0.,1.));}`, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.foam = new THREE.Mesh(g, m); this.foam.renderOrder = 1; this.room.scene.add(this.foam);
  }
  override close() { this.o.s.fine = 1; this.foam?.geometry.dispose(); (this.foam?.material as THREE.Material | undefined)?.dispose(); super.close(); }
}
const P = new THREE.Vector3(), O = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Quaternion(), E = new THREE.Euler();
