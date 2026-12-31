import { wheelTwist } from './wheelTravel';
import { garageBlocks, garageCeiling } from '../core/garage';
import { plateLight } from './models/finish';
import * as THREE from 'three';
import type { CameraMode } from '../game/api';
import { Arm, free, inBlocks, type Block } from '../core/arm';
import { GROUND_DROP, seat } from '../core/ground';
import { LookAround } from '../core/lookAround';
import { inHouse } from '../core/passages';
import type { Vehicle } from '../core/vehicle';
import type { Drive } from '../game/drive';
import type { CarModel } from './models/assemble';
import { displayPace, type ScreenDraw } from './models/textures';
import { now as sandMarks } from './tracks';
import type { Scene3 } from './scene';
import { stageFit, type Box, type Free } from './stageFit';
import { CHASE, liftFor } from './driveFit';
import { footing, footingOf, type Footing } from '../core/footing';
import { Windscreen } from './rain';
import { cabin } from './models/materials';
import { UNDER_SHAPE } from './under';
import { provideDoors } from '../core/doorParts';
import { MODELS } from '../core/models';
import { OwnDoors } from './doorways';
const FOOT = footing();

/**
 * The head lamps of the own car are one spot light of three.js with its own shape: two lamps side by side, a low cut-off, most light just under it, so the road
 * is lit evenly from the bumper out and nothing glares. It lights kerbs, walls and the car in front like any light. The light carries its numbers in fields
 * the shape does not need: a cone wider than a half space marks it, decay = half the distance between the lamps (0 = one lamp, low tier), penumbra 1 = high beam.
 * Lamp height .68 m, axis .0125 down (it meets the road at 54 m). On flat road the light is intensity * t^3 / ((t^2 + .001) * (t + .113)), t = height / distance: 13 at 1 m, 7.4 at 6 m, 4 at 12 m, 1.3 at 25 m for intensity 16. The car uses 12: with 16 a white car ahead burned out.
 */
const BEAM = /* glsl */`
	float headBeam( float f, float y, float s, float hi ) {
		float g = max( f, 0.05 ), t = y / g, hz = s / g, tau = max( 0.0125 - t, 0.008 ), q = 1.0 + tau * tau, w = mix( 0.2, 0.6, smoothstep( 0.03, 0.3, tau ) );
		float cut = max( 1.0 - smoothstep( -0.004, 0.022, t ), 0.006 + 0.3 * hi );
		float i = 0.4624 * q * sqrt( q ) / ( ( tau * tau + 0.001 ) * ( tau + 0.113 ) ) * exp( - hz * hz / ( w * w ) ) * cut + hi * 3600.0 * exp( - ( hz * hz + t * t ) * 50.0 );
		return i * smoothstep( 0.0, 0.3, f ) / ( g * g + y * y + s * s );
	}
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		if ( spotLight.coneCos < 0.0 ) {
			vec3 lV = spotLight.position - geometryPosition; float d2 = max( dot( lV, lV ), 1e-4 ), far = spotLight.distance * spotLight.distance;
			light.direction = lV * inversesqrt( d2 ); light.color = vec3( 0.0 ); light.visible = false;
			if ( spotLight.color.r > 0.0 && d2 < far ) {
				vec3 A = - spotLight.direction, U = normalize( viewMatrix[ 1 ].xyz - A * dot( viewMatrix[ 1 ].xyz, A ) ), R = cross( A, U );
				float f = - dot( lV, A ), y = - dot( lV, U ), s = - dot( lV, R ), sp = spotLight.decay, hi = step( 0.999, spotLight.penumbraCos ), k = headBeam( f, y, s - sp, hi );
				if ( sp > 0.0 ) k = 0.5 * ( k + headBeam( f, y, s + sp, hi ) );
				k = min( k, 5.0 - 4.55 * smoothstep( -0.62, -0.45, y ) ); /* a wall or a car close in front does not burn out: full light only on the road and the kerb */
				float w = 1.0 - d2 * d2 / ( far * far ); light.color = spotLight.color * ( k * w * w ); light.visible = k > 0.0;
			}
			return;
		}
`;
{ const chunk = THREE.ShaderChunk as Record<string, string>, a = /void getSpotLightInfo\([^)]*\) \{\n/; if (!chunk.lights_pars_begin.includes('headBeam')) { if (!a.test(chunk.lights_pars_begin)) throw new Error('three.js changed its light shader'); chunk.lights_pars_begin = chunk.lights_pars_begin.replace(a, BEAM); } }

export interface Pose { x: number; y: number; z: number; h: number; pitch: number; roll: number; steer: number }
const V = new THREE.Vector3(), W = new THREE.Vector3(), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), hhmm = (h: number) => { const m = Math.floor(h * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

/** The dark under a car: sky light does not reach the ground there, in the shade of a house and at night too, where the sun draws no shadow. Works on every tier. p = metres from the middle of the car. */
/* small pieces: when you stand beside the car the plane reaches behind the eye, and a triangle with a corner exactly at the eye loses its depth. In two large ones half of the plane lay in front of the door. */
const UNDER = new THREE.PlaneGeometry(1, 1, 8, 5).rotateX(-Math.PI / 2);
const underMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uSize: { value: new THREE.Vector4() }, uGlow: { value: 0 }, uWheel: { value: [0, 1, 2, 3].map(() => new THREE.Vector2()) } },
  vertexShader: 'uniform vec4 uSize;varying vec2 p;void main(){p=position.xz*uSize.xy;p.x-=1.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x,0.,p.y,1.);}',
  fragmentShader: `uniform vec4 uSize;uniform float uGlow;uniform vec2 uWheel[4];varying vec2 p;${UNDER_SHAPE}
/* red light of the tail lamps on the road behind the car: two lamps .8 m above it */
float lampGround(){float d=-p.x-uSize.z,a=abs(p.y)-uSize.w+.22,b=abs(p.y)+uSize.w-.22,e=(d+.15)*(d+.15)+.42;return(pow(e+a*a,-1.5)+pow(e+b*b,-1.5))*smoothstep(-.25,.45,d)*smoothstep(3.6,1.4,d)*(1.-smoothstep(uSize.w*.6,uSize.w+.75,abs(p.y)));}
void main(){float k=underBody(p,uSize.zw);for(int i=0;i<4;i++)k*=underTyre(p,uWheel[i]);gl_FragColor=vec4(uGlow>0.?vec3(1.,.035,.02)*uGlow*lampGround():vec3(0.),1.-k);}`, // the shape is the one of traffic and walkers, under.ts
});

/** The player's car, its lamps, wheels and mirrors. */
export class CarRig {
  /** The street draws this car, here only its lamps, its place and its cameras are used, see gang/mode.ts. */ bare = false; private own: { m: CarModel; dims: CarModel['dims']; bonnet: THREE.Vector3; bumper: THREE.Vector3 } | null = null;
  /** Another body than that of the model: a lorry or a bus with the inside of the nearest car. null = its own. */
  /** metres it pulls behind it, the camera stays clear of them */ tail = 0;
  body(size: { len: number; wid: number; h: number; tail?: number } | null) {
    this.tail = size?.tail ?? 0;
    const o = this.own; if (o) { o.m.dims = o.dims; o.m.bonnetCam.copy(o.bonnet); o.m.bumperCam.copy(o.bumper); this.own = null; } const m = this.model; if (!m || !size) return; this.own = { m, dims: m.dims, bonnet: m.bonnetCam.clone(), bumper: m.bumperCam.clone() }; m.dims = { ...m.dims, length: size.len, width: size.wid, height: size.h }; m.bonnetCam.set(size.len / 2 + .15, Math.max(1.1, size.h * .62), 0); m.bumperCam.set(size.len / 2 + .15, .7, 0);
  }
  private due = displayPace(); model: CarModel | null = null; id = ''; colour = ''; private spin = 0; private wipe = 0; private spot = new THREE.SpotLight(0xfff0d8, 0, 130, .62, .55, 1.1); private mir: THREE.WebGLRenderTarget[] = []; private mcam = new THREE.PerspectiveCamera(24, 2.6, .3, 900); private turn = 0; private mats: THREE.Material[] = []; readonly holder = new THREE.Group(); private under = new THREE.Mesh(UNDER, underMat());
  /** The front doors of the own car, for who asks without a car of the street or with one that stands here. */ private doors = new OwnDoors();
  constructor(private s: Scene3) { provideDoors(c => { const m = this.model, at = c.of as { x: number; y: number } | null | undefined; if (!m || this.bare || !this.holder.visible || MODELS[c.model]?.id !== this.id) return null; if (at) { s.p(at.x, at.y, 0, V); if (Math.hypot(V.x - this.holder.position.x, V.z - this.holder.position.z) > .8) return null; } return this.doors.of(m, this.id, c.side ?? 1); }); this.holder.rotation.order = 'YZX'; s.scene.add(this.holder); this.spot.castShadow = false; this.under.position.y = .06; /* the road is drawn up to 3 cm above the height of the wheels */ this.under.frustumCulled = false; this.under.name = 'under'; this.holder.add(this.under); this.holder.visible = false; this.beam.rotation.order = 'YZX'; this.beam.name = 'headlights'; this.beam.add(this.spot, this.spot.target); s.scene.add(this.beam); s.onRebase.push((dx, dy) => { /* the car moves along with the origin of the scene, or it is gone for one picture */ this.holder.position.x -= dx; this.holder.position.z += dy; this.aim(); }); }
  /** The head lamps go where the car goes, but they are not part of it: mirrors, the rear camera and the reflection leave out the car, and with a light less in the scene
   *  three.js needs another program for every material: 38 of them in one picture when somebody took the first reverse gear. Without the car the lamps are dark. */
  readonly beam = new THREE.Group(); private power = 0;
  private aim() { const b = this.beam, h = this.holder; b.position.copy(h.position); b.rotation.copy(h.rotation); this.spot.intensity = h.visible ? this.power : 0; }
  /** No car in the picture for longer: a place on show, a scene. */
  hide() { this.holder.visible = false; this.aim(); }
  set(m: CarModel, id: string, colour: string) {
    if (this.model) { const old = this.model.root; this.holder.remove(old); /* A shader lives as long as a material uses it. The old car keeps its own until the new one is drawn, or the same shaders are linked again in the middle of a drive. */ setTimeout(() => old.traverse(o => { const q = (o as THREE.Mesh).material as THREE.Material | undefined; q?.dispose?.(); }), 4000); } this.model = m; this.wheelY = m.wheels.map(w => w.position.y); if (!m.bike) this.glass.attach(m); this.id = id; this.colour = colour; this.holder.add(m.root); const D = m.dims, u = this.under.material.uniforms; u.uSize.value.set(D.length + 1.6 + 3, D.width + 1.6, D.length / 2, m.bike ? .16 : D.width / 2); m.root.updateMatrixWorld(true); m.wheels.forEach((w, i) => { const q = m.root.worldToLocal(w.getWorldPosition(V)); u.uWheel.value[i].set(q.x, q.z); }); this.spot.position.set(m.dims.length / 2 + .3, .75, 0); /* in front of the nose, or it lights the bumper */ this.spot.target.position.set(m.dims.length / 2 + 30, -1.2, .6); this.mirrors();
  }
  private mirrors() { const m = this.model!; this.mir.forEach(r => r.dispose()); this.mir = []; this.mats = []; const full = this.s.tier.mirrors, small = full ? 1 : .5; if (this.s.tier.name === 'low') return; this.mcam.far = full ? 900 : 220; for (const [k, w, h] of [['centre', 512, 160], ['left', 256, 192], ['right', 256, 192]] as const) { const rt = new THREE.WebGLRenderTarget(w * small, h * small, { type: THREE.HalfFloatType }); rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.repeat.x = -1; rt.texture.offset.x = 1; this.mir.push(rt); const q = new THREE.MeshBasicMaterial({ map: rt.texture }); this.mats.push(q); m.mirrors[k].material = q; } }
  pose(p: Pose, v: number, dt: number) {
    const m = this.model; if (!m) return; this.doors.tick(); const H = this.holder; H.visible = true; m.root.visible = this.under.visible = !this.bare; this.s.p(p.x, p.y, p.z, H.position); H.rotation.set(0, p.h, 0); m.root.rotation.order = 'YZX'; m.body.rotation.z = p.pitch; m.body.rotation.x = p.roll; this.spin -= v * dt / m.dims.wheelRadius; m.wheels.forEach((w, i) => { w.rotation.z = this.spin; if (i < 2) w.rotation.y = p.steer; }); m.steeringWheel.rotation.x = -p.steer * 13; this.aim();
  }
  private wheelY: number[] = []; private feet: Footing | null = null; private under4 = [0, 0, 0, 0]; private last = 0;
  /** How much higher than the computed road the drawn one lies under each wheel: kerbs, islands, a second road that crosses. The picture follows it, the driving does not feel it. */
  private drawnUnder(c: Vehicle): number[] {
    if (this.feet?.w !== this.s.world) this.feet = footingOf(this.s.world); const now = performance.now(), k = 1 - Math.exp(-Math.min(.1, (now - this.last) / 1000) * 16), q = this.under4, l = c.spec.wheelbase / 2, t = c.spec.track / 2, ch = Math.cos(c.heading), sh = Math.sin(c.heading); this.last = now;
    for (let i = 0; i < 4; i++) { const f = i < 2 ? l : -l, b = i % 2 ? -t : t, z = c.wheels[i], d = c.airborne ? 0 : this.feet.at(c.x + ch * f - sh * b, c.y + sh * f + ch * b, z, FOOT, .45).z - z; q[i] += ((d > -.2 && d < .5 ? d : 0) - q[i]) * k; } return q;
  }
  /** Wheel heights lift the whole car onto slopes. On loose sand the car sits on the sand as it is drawn, every wheel on its own. */
  ground(c: Vehicle) { const m = this.model; if (!m) return; if (!m.bike) sandMarks?.car(c); const sand = c.onSand && (this.s.world.bed?.(c.x, c.y) ?? null) === null, u = sand ? null : this.drawnUnder(c), w = u ? c.wheels.map((z, i) => z + u[i]) : c.wheels; if (u) this.holder.position.y += (u[0] + u[1] + u[2] + u[3]) / 4; let p = Math.atan2((w[0] + w[1] - w[2] - w[3]) / 2, c.spec.wheelbase), r = Math.atan2((w[1] + w[3] - w[0] - w[2]) / 2, c.spec.track), lift: number[] | null = null;
    if (sand && !c.airborne) { const q = seat(c.x, c.y, c.heading, m.wheels.map(o => o.position), (x, y) => this.s.world.terrain(x, y) - GROUND_DROP); p = q.pitch; r = -q.roll; lift = q.lift; this.holder.position.y = q.z; }
    const travel = sand || m.bike || c.airborne ? 0 : wheelTwist(w);
    if (m.bike) r = c.roll; /* it stands on one line, the lean is its own: game/ride.ts */ m.wheels.forEach((o, i) => { o.position.y = this.wheelY[i] + (lift?.[i] ?? (i === 0 || i === 3 ? travel : -travel)); }); this.holder.rotation.order = 'YZX'; this.holder.rotation.z = p; this.holder.rotation.x = m.bike ? 0 : -r; m.body.rotation.z = clamp(c.pitch - p, -.1, .1); m.body.rotation.x = -clamp(c.roll - r, -.12, .12); this.aim(); }
  /** beam = share of the light on the road. Less than 1 has a soft edge, for a parked car in a picture. */
  lamps(d: Drive | null, blink: boolean, dt: number, beam = 1) {
    const m = this.model; if (!m) return; const on = (k: keyof CarModel['lights'], v: number) => { for (const q of m.lights[k]) (q.material as THREE.MeshStandardMaterial).emissiveIntensity = v; }, L = d?.lights ?? 'off', i = d?.ind ?? 'off';
    plateLight(m.root.getObjectByName('plates'), L !== 'off'); on('head', L === 'high' ? 9 : L === 'low' ? 5 : .4); on('tail', L === 'off' ? 0 : 3.6); on('brake', d && d.last.brake > .03 ? 13 : 0); on('left', blink && (i === 'left' || i === 'hazard') ? 6 : 0); on('right', blink && (i === 'right' || i === 'hazard') ? 6 : 0); on('reverse', d && d.car.gear < 0 ? 4 : 0); this.under.material.uniforms.uGlow.value = L === 'off' ? 0 : d && d.last.brake > .03 ? .07 : .012;
    { const q = this.spot, x = m.dims.length / 2 - .1; q.color.setHex(0xffdcae); this.power = L === 'off' ? 0 : 12 * beam; q.angle = 2; q.penumbra = L === 'high' ? 1 : 0; q.decay = this.s.tier.name === 'low' ? 0 : m.dims.width / 2 - .28; q.position.set(x, .68, 0); q.target.position.set(x + 40, .68 - .0125 * 40, 0); /* the shape is BEAM, above */ this.aim(); }
    this.wipe += dt * (d?.wipers ? 4.4 : 0); const a = d?.wipers ? (1 - Math.cos(this.wipe)) / 2 * 1.45 : Math.max(0, -m.wipers[0].rotation.y - dt * 3); for (const w of m.wipers) w.rotation.y = -a; /* the mount's x points down to the bonnet, so up the glass is minus */
    const red = d?.car.spec.redline ?? 6400, full = red > 8000 ? 16000 : 8000; if (d) this.screens?.set(Math.round(Math.abs(d.car.kmh)), d.car.rpm / full, d.car.gear < 0 ? 'R' : d.car.park ? 'P' : d.car.gear === 0 ? 'N' : d.car.manual ? String(d.car.gear) : 'D', undefined, d.traffic ? { clock: hhmm(d.traffic.clock.hour), belt: !d.belt, handbrake: !!d.last.handbrake, left: blink && (i === 'left' || i === 'hazard'), right: blink && (i === 'right' || i === 'hazard'), lights: L, braking: d.last.brake > .03, abs: d.car.absActive, esc: d.car.esc, full, red } : undefined, this.due(this.seat, d.car.kmh));
  }
  /** Somebody can read the display: the camera is in the car or goes round it. */ seat = false;
  /** Both screens of the dashboard. */
  get screens() { return (this.model?.interior.userData.screens ?? null) as ScreenDraw | null; }
  private glass = new Windscreen();
  /** Drops on the windscreen. picture = the frame before, small. */
  drops(dt: number, cockpit: boolean, rain: number, wiping: boolean, picture: THREE.Texture | null) { const c = this.s.view; this.glass.update(dt, cockpit, rain, wiping, this.wipe % (Math.PI * 2), picture, c.x, c.y); }
  /** The right mirror looks down at the rear wheel and the kerb. */ dip = false;
  /** One mirror per frame keeps the cost to a fraction of a view. The medium tier has small mirrors, a shorter view and every second frame. */
  renderMirrors(cockpit: boolean) {
    cabin.on.value = cockpit ? 1 : 0; /* light inside the car, only in the view from the seat */ const m = this.model; if (!cockpit || !m || m.bike || !this.mir.length) return; const n = this.turn++; if (!this.s.tier.mirrors && n > 5 && n % 2) return; const k = (this.s.tier.mirrors || n < 6 ? n : n >> 1) % 3, rt = this.mir[k], g = [m.mirrors.centre, m.mirrors.left, m.mirrors.right][k], r = this.s.renderer; g.getWorldPosition(V); const h = this.holder.rotation.y + Math.PI + (k === 1 ? -.16 : k === 2 ? .16 : 0); this.mcam.fov = k ? 30 : 17; this.mcam.aspect = rt.width / rt.height; this.mcam.updateProjectionMatrix(); this.mcam.position.copy(V); if (!k) this.mcam.position.set(this.holder.position.x - Math.cos(this.holder.rotation.y) * m.dims.length * .48, V.y, this.holder.position.z + Math.sin(this.holder.rotation.y) * m.dims.length * .48); this.mcam.lookAt(this.mcam.position.x + Math.cos(h) * 10, this.mcam.position.y - (k === 2 && this.dip ? 4.5 : .25), this.mcam.position.z - Math.sin(h) * 10);
    const old = r.getRenderTarget(), sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; this.holder.visible = !!k && false; r.setRenderTarget(rt); r.clear(); r.render(this.s.scene, this.mcam); r.setRenderTarget(old); r.shadowMap.autoUpdate = sh; this.holder.visible = true;
  }
}

/** Six driving views and an arc-rotate camera that orbits a target. */
export class CameraRig {
  /** upper edge of the bar that stands in front of the car, part of the screen. 1 = nothing there */ floor = 1; private lift = 0;
  passenger = false;
  mode: CameraMode = 'chase'; back = false; look = 0; /** turns the picture behind the car to the left (+) or right, radians: something beside the car matters */ glance = 0; private pos = new THREE.Vector3(); private aim = new THREE.Vector3(); private yaw = 0; private init = false; private shake = 0; private az = -.7; private el = .22; private dist = 6.4; private azT = -.7; private elT = .22; private distT = 6.4; private touched = 0; reduce = false; auto = 0;
  constructor(private s: Scene3) { s.onRebase.push((dx, dy) => { this.pos.x -= dx; this.pos.z += dy; }); }
  reset() { this.init = false; this.arm.reset(); this.short = 1; this.hand.front(); }
  /** the eye behind the car stays over the water, height of the map */ sea = -1e9;
  /** vehicles near the car, for the arm of the camera */ blocks: readonly Block[] = []; private arm = new Arm(); private short = 1;
  /** the hand of the driver: round, up at the towers, and the zoom */ readonly hand = new LookAround(); private driving = false;
  orbit(dx: number, dy: number, zoom = 0) { if (this.driving) { this.hand.drag(dx, dy, zoom); return; } this.azT -= dx * .0062; this.elT = clamp(this.elT + dy * .0045, -.04, 1.45); this.distT = clamp(this.distT * Math.pow(.9, zoom), 2.6, 60); this.touched = 6; }
  /** Not higher and not further away than this: there is a roof. */ keep(el: number, dist: number) { this.elT = Math.min(this.elT, el); this.distT = Math.min(this.distT, dist); }
  arc(az: number, el: number, dist: number) { this.az = this.azT = az; this.el = this.elT = el; this.dist = this.distT = this.home = dist; } private home = 6.4;
  /** While the car is caught the camera behind it turns to the side where it is caught. */ swing(az: number) { this.azT = az; this.elT = .5; this.touched = .5; }
  bump(v: number) { if (!this.reduce) this.shake = Math.min(.5, this.shake + v * .03); }

  /** Arc-rotate view around a point. shiftX, shiftY move the target inside the frame for menus. room: this car stays whole inside the free part of the screen. */
  arcRotate(t: THREE.Vector3, h: number, dt: number, shiftX = 0, shiftY = 0, floor = -1e9, angle = 34, room?: { car: Box; free: Free }, /** the car stands on a disc that has turned this far, the eye has not */ turned = 0) {
    this.driving = false; const c = this.s.camera, k = 1 - Math.exp(-dt * 9); if (this.auto && this.touched <= 0) this.azT += this.auto * dt; this.touched -= dt; this.az += (this.azT - this.az) * k; this.el += (this.elT - this.el) * k; this.dist += (this.distT - this.dist) * k; const az = this.az + turned, a = h + az, ce = Math.cos(this.el); let far = this.dist; if (room) { const f = stageFit(room.car, .7, az, this.el, c.aspect < 1 ? angle * 1.22 : angle, c.aspect, room.free, this.home); far *= f.dist / this.home; shiftX -= f.x; shiftY -= f.y; }
    V.set(t.x - Math.cos(a) * ce * far, t.y + Math.sin(this.el) * far, t.z + Math.sin(a) * ce * far); V.y = Math.max(V.y, floor + .25); if (floor > -1e8) this.unblock(t, V, dt); c.position.copy(V); c.up.set(0, 1, 0); c.lookAt(t); this.fov(shiftX || shiftY ? angle : 50); const w = c.aspect * 1000; if (shiftX || shiftY) c.setViewOffset(w, 1000, -shiftX * w, -shiftY * 1000, w, 1000); else if (c.view) c.clearViewOffset(); this.init = false;
  }
  /** the car stands in a car park */ private roofed = false;
  private solid = (X: number, Y: number, z: number, m: number) => {
    if (inBlocks(this.blocks, X, Y, z, m)) return true; const w = this.s.world; if (this.roofed && garageBlocks(w, X, Y, z, m)) return true; for (const h of w.buildingsNear(X, Y)) { const b = h.b, x = X - h.t.ox, y = Y - h.t.oy; if (x < b.minx - m || x > b.maxx + m || y < b.miny - m || y > b.maxy + m) continue; const u = z - w.terrain(X, Y), o = h.t.ox, n = h.t.oy; if (u > b.h || u < b.mh) continue; const q = m * .7; if (inHouse(b, x, y, u, o, n) || inHouse(b, x + q, y, u, o, n) || inHouse(b, x - q, y, u, o, n) || inHouse(b, x, y + q, u, o, n) || inHouse(b, x, y - q, u, o, n)) return true; } return false;
  };
  private at3 = (p: THREE.Vector3) => ({ x: p.x + this.s.ox, y: -p.z + this.s.oy, z: p.y });
  /** Pulls the camera in front of any wall or vehicle between the car and the view point. */
  private unblock(t: THREE.Vector3, q: THREE.Vector3, dt: number) {
    const a = this.at3(t), b = this.at3(q), k = free(a, b, .6, this.solid); this.short = Math.min(this.short + (k - this.short) * (1 - Math.exp(-dt * (k < this.short ? 9 : 2))), free(a, b, .25, this.solid)); q.lerpVectors(t, q, Math.max(.12, this.short));
  }
  /** Far away the camera needs no arm, only a place that is not inside a tower. */
  private over(p: { x: number; y: number; z: number }) { let z = p.z; for (let i = 0; i < 40 && this.solid(p.x, p.y, z, 2); i++) z += 12; return { x: p.x, y: p.y, z }; }
  private fov(f: number) { const c = this.s.camera, a = c.aspect < 1 ? f * 1.22 : f; if (Math.abs(c.fov - a) > .01) { c.fov = a; c.updateProjectionMatrix(); } }

  update(rig: CarRig, v: number, dt: number) {
    const m = rig.model, c = this.s.camera, H = rig.holder; if (!m) return; if (c.view) c.clearViewOffset(); const h = H.rotation.y, fwd = W.set(Math.cos(h), 0, -Math.sin(h)), b = this.back ? Math.PI : 0; H.updateMatrixWorld(true); this.shake = Math.max(0, this.shake - dt * 1.2); this.driving = this.mode !== 'free'; const E = this.hand, seat = this.mode !== 'chase' && this.mode !== 'top', view = seat ? 'seat' : this.mode === 'top' ? 'top' : 'behind'; if (E.view !== view) E.front(view); E.step(dt, v);
    const cockpit = this.mode === 'cockpit' && !this.back; m.interior.visible = cockpit || this.mode !== 'bumper'; const local = (p: THREE.Vector3, yaw: number, pitch: number) => { c.position.copy(p).applyMatrix4(m.body.matrixWorld); c.quaternion.setFromRotationMatrix(m.body.matrixWorld); c.rotateY(-Math.PI / 2 + yaw); c.rotateX(pitch); };
    const inPark = garageCeiling(this.s.world, H.position.x + this.s.ox, -H.position.z + this.s.oy, H.position.y); this.roofed = inPark !== null; /* under a roof a camera high over the car sees nothing, so it stays behind it */
    if (this.mode === 'free') { const t = this.aim.copy(H.position); t.y += 1; this.arcRotate(t, 0, dt, 0, 0, this.s.world.terrain(t.x + this.s.ox, -t.z + this.s.oy)); return; }
    if (this.mode === 'cockpit') { local(this.back ? V.set(m.eye.x - .5, m.eye.y + .1, 0) : this.passenger && !m.bike ? V.set(m.eye.x, m.eye.y, -m.eye.z) : m.eye, b - this.look + E.side, -.05 + E.head); this.fov(66 * E.lens); }
    else if (this.mode === 'bonnet') { local(m.bonnetCam, b - this.look + E.side, -.04 + E.head); this.fov((64 + v * .12) * E.lens); }
    else if (this.mode === 'bumper') { local(m.bumperCam, b - this.look + E.side, E.head); this.fov((66 + v * .15) * E.lens); }
    else if (this.mode === 'top' && !this.roofed) { c.position.set(H.position.x, H.position.y + (46 + v * .7) * E.zoom, H.position.z); c.up.copy(fwd); c.lookAt(H.position.x + fwd.x * (6 + v * .4), H.position.y, H.position.z + fwd.z * (6 + v * .4)); c.up.set(0, 1, 0); this.fov(50); }
    else {
      const long = m.dims.length + rig.tail * 2, D = (CHASE.dist(long) + v * .035) * E.far, wide = E.far > 4, up = CHASE.up(m.dims.height); let d = h - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw = this.init ? this.yaw + d * (1 - Math.exp(-dt * (3.2 + v * .12))) : h; const lift = E.rise - E.dip;
      const a = this.yaw + b + E.side - this.look * .8 + this.glance, ce = Math.cos(lift); V.set(H.position.x - Math.cos(a) * D * ce, H.position.y + up + Math.sin(lift) * D, H.position.z + Math.sin(a) * D * ce); const gz = Math.max(this.s.world.surface(V.x + this.s.ox, -V.z + this.s.oy, V.y).z + .6, this.sea); V.y = Math.max(V.y, gz); if (inPark !== null) V.y = Math.min(V.y, inPark - .5);
      if (!this.init || this.pos.distanceToSquared(V) > 900 * E.far * E.far) this.pos.copy(V); else { this.pos.x = V.x; this.pos.z = V.z; this.pos.y += (V.y - this.pos.y) * (1 - Math.exp(-dt * 8)); } c.position.copy(this.pos);
      const T = this.at3(W.set(H.position.x, H.position.y + m.dims.height * .8, H.position.z)), P = this.at3(this.pos), e0 = lift, R = D, q = wide ? this.over(P) : this.arm.step(T, l => { const e = Math.min(1.45, e0 + l), r = R * Math.cos(e); return { x: T.x - Math.cos(a) * r, y: T.y - Math.sin(a) * r, z: P.z + (Math.sin(e) - Math.sin(e0)) * R }; }, this.solid, dt, !this.init, long / 2 + .5); c.position.set(q.x - this.s.ox, q.z, -(q.y - this.s.oy)); c.up.set(0, 1, 0); const lead = CHASE.lead - Math.min(2.6, this.arm.lift * 3 + (1 - this.arm.cut) * 2); V.set(H.position.x + Math.cos(a) * lead, H.position.y + m.dims.height * CHASE.look, H.position.z - Math.sin(a) * lead); c.lookAt(V); if (E.head) c.rotateX(E.head); this.fov((CHASE.fov + v * .22) * E.lens);
      const want = liftFor({ len: long, wid: m.dims.width, h: m.dims.height }, c.aspect, this.floor); this.lift = this.init ? this.lift + (want - this.lift) * (1 - Math.exp(-dt * 4)) : want; if (this.lift > .002) c.setViewOffset(c.aspect * 1000, 1000, 0, this.lift * 1000, c.aspect * 1000, 1000);
    }
    this.init = true; if (this.shake > .01) { c.position.y += Math.sin(performance.now() * .07) * this.shake * .08; c.rotateZ(Math.sin(performance.now() * .05) * this.shake * .01); }
  }
}
