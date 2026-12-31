import { hyp } from './hyp';
import { GROUND, groundOf, SAND, sandDrag } from './ground';
import { halfAt } from './tapers';
import cars from '../../data/vehicles.json';
import { OLD_CARS } from './carIds';
import { BIKES } from './bike';
import { Solid, SOLID_N, touches, type Push } from './solids';
import { glance } from './glance';
import type { World } from './world';
import type { Edge } from './types';

export interface VehicleSpec {
  id: string; mass: number; wheelbase: number; track: number; length: number; width: number; cgh: number; /** share of weight on the front axle */ front: number;
  wheelR: number; powerKw: number; torque: number; redline: number; gears: number[]; final: number; drive: 'fwd' | 'rwd' | 'awd'; ev?: boolean;
  /** a car made to slide: the engine takes this share of the grip of the rear wheels, so the tail goes out and stays out */ loose?: number; brake: number; grip: number; cda: number; maxSteer: number; spring: number; damper: number; /** driveline share that reaches the road */ eff: number; /** electronic limit, km/h */ vmax: number;
  /** how much of a hit the body takes and how far it pushes others: 1 = a middle sedan of 1.6 t. A game number from mass and body type. */ strength: number; /** rolling resistance on loose sand, times: a low sports car ploughs */ sandy: number;
}
/** Nobody drives faster backwards, and an electric car has one gear only. */
const REVERSE_KMH = 30;
const base = { cgh: .54, gears: [3.9, 2.35, 1.6, 1.18, .92, .73], final: 3.9, brake: 1.02, grip: 1.0, maxSteer: .61, spring: 26000, damper: 2600, redline: 6400, wheelR: .33, track: 1.58, eff: .9 };
/** Share of the engine's push that reaches the road, set so that each car needs its published time to 100 km/h: tests/sim.test.ts checks it. */
const EFF: Record<string, number> = { sunny: 0.76, mini: 0.88, corolla: 0.86, civic: 0.86, camry: 0.88, tucson: 0.76, sportage: 0.76, hilux: 0.68, pajero: 0.74, fortuner: 0.69, jetour: 0.66, f150: 0.67, mustang: 1.6, modely: 0.94, yukon: 0.76, patrol: 0.88, lc300: 0.71, x5: 0.99, lx600: 0.74, sclass: 0.92, p911: 0.96, rangerover: 1, gclass: 0.92 };
type Row = (typeof cars.models)[number] & { ev?: boolean };
/** Size, weight, power and drive come from data/vehicles.json. Weight share, height of the mass, grip and springs follow the body type. */
function spec(m: Row): VehicleSpec {
  const tall = m.kind === 'suv' || m.kind === 'pickup', sport = m.category === 'sports', big = m.mass > 2300;
  return { ...base, id: m.id, mass: m.mass, wheelbase: m.wheelbase, track: m.track, length: m.len, width: m.wid, wheelR: m.wheelR, powerKw: Math.round(m.hp * .7355), torque: m.torque, drive: m.drive as VehicleSpec['drive'], cda: m.cda, vmax: m.topSpeed - 1, eff: EFF[m.id] ?? .85, sandy: sport ? 1.6 : 1, strength: Math.round(Math.min(1.5, Math.max(.7, Math.sqrt(m.mass / 1600) * (m.kind === 'pickup' ? 1.12 : tall ? 1.08 : sport ? .85 : 1))) * 100) / 100,
    front: m.id === 'p911' ? .40 : m.ev ? .49 : m.drive === 'fwd' ? .61 : m.kind === 'pickup' ? .57 : .53, cgh: m.ev ? .5 : sport ? .47 : m.kind === 'pickup' ? .75 : m.h > 1.8 ? .73 : tall ? .64 : .54, grip: m.id === 'mustang' ? 1.3 : sport ? 1.18 : m.h > 1.8 ? .94 : m.category === 'luxury' ? 1.05 : tall ? .98 : 1, brake: sport ? 1.15 : base.brake,
    spring: sport ? 40000 : big ? 40000 : tall ? 32000 : m.mass > 1900 ? 30000 : base.spring, damper: sport ? 4000 : big ? 3800 : tall ? 3000 : base.damper, redline: m.ev ? 16000 : sport ? 7400 : big || m.kind === 'pickup' ? 5800 : base.redline, final: base.final, ...(m.ev ? { ev: true, gears: [1], final: 9 } : {}) };
}
export const SPECS: Record<string, VehicleSpec> = Object.fromEntries((cars.models as Row[]).map(m => [m.id, spec(m)]));
// Old saves name cars that are gone, and the taxi and the school car drive like the private car below the livery. These names answer, and a list of all cars does not show them.
for (const [old, id] of Object.entries({ ...OLD_CARS, taxi_camry: 'camry', school_car: 'corolla' })) Object.defineProperty(SPECS, old, { value: SPECS[id] });

for (const b of BIKES) Object.defineProperty(SPECS, b.id, { value: b.spec }); // two wheels, see bike.ts

/** Positions of the selector of an automatic car. */
export type Lever = 'P' | 'R' | 'N' | 'D';
/** What the handbrake adds to the tyres, m/s2: 60 km/h to a stand in about 10 m. */
const HAND = 5; /** and what a full press of the brake adds, less on tyres that hold well already */ const FOOT = 1.5;
export interface Controls { manualSteering?: boolean; steer: number; throttle: number; brake: number; handbrake: boolean }
export interface Contact { kind: 'building' | 'barrier' | 'vehicle' | 'object'; speed: number; x: number; y: number; /** the other driver caused it */ other?: boolean }
export interface Assists { simulation?: boolean; abs: boolean; tc: boolean; steer: boolean }

const G = 9.81;
/** Share of the sideways stiffness of the tyres that is left on loose sand. An estimate by feel, not measured. */ const SAND_SIDE = .6;
/** Load-sensitive bicycle model with four suspension points. Heading is counter-clockwise from east. */
export class Vehicle {
  x = 0; y = 0; z = 0; heading = 0; vx = 0; vy = 0; yaw = 0; vz = 0;
  pitch = 0; roll = 0; private pv = 0; private rv = 0;
  steer = 0; rpm = 800; /** -1 reverse, 0 neutral, 1.. */ gear = 1; manual = false; /** R was chosen with the lever, so the pedals do not swap */ byLever = false; private want: -1 | 0 | 1 = 0; private wantT = 0; /** the selector stands in P */ park = false; /** the brake held at a standstill selects R */ holdReverse = true; /** rolls off by itself in D and R, as an automatic does. Off in the free game: a car that stands stays where it is. */ creep = true; /** the brake was free since the car stopped, so the next press is a new one */ private fresh = true; private shiftT = 0; spin = 0; slip = 0; esc = false;
  /** ABS pressure relief, held briefly so a short event reaches the cockpit display. */
  private absTime = 0;
  get absActive() { return this.absTime > 0; }
  ax = 0; ay = 0; wheels = [0, 0, 0, 0]; edge: Edge | null = null; paved = true; offWheels = 0; onDeck = false; airborne = false; /** three or four wheels on loose sand, see SAND in ground.ts */ onSand = false; /** on the drive over the sand the sand gives way sideways: the car slides a little in a bend and down a side slope */ slides = false; private sandAt = { x: 1e9, y: 1e9, is: false };
  /** the last place where something solid was touched */ rub: { x: number; y: number; nx: number; ny: number; kind: Solid } | null = null;
  /** share of the engine that is left after a crash, see burn.ts */ power = 1; /** share of the weight that pulls it down in the air, 1 = the real one */ pull = 1; contacts: Contact[] = []; damage = 0; private hold = 0; assists: Assists = { abs: true, tc: true, steer: true };
  constructor(public spec: VehicleSpec, private world: World) {}
  get speed() { return hyp(this.vx, this.vy); }
  get kmh() { return Math.abs(this.vx) * 3.6; }

  place(x: number, y: number, heading: number, z?: number) {
    this.absTime = 0; this.x = x; this.y = y; this.heading = heading; this.z = this.world.surface(x, y, z ?? this.world.terrain(x, y)).z;
    this.vx = this.vy = this.yaw = this.vz = this.pitch = this.roll = this.pv = this.rv = 0; this.gear = 1; this.byLever = this.park = false; this.want = this.hold = 0; this.fresh = true; this.contacts.length = 0; this.rub = null; this.touch = 0; this.knock = 0;
  }

  step(dt: number, c: Controls, wet: number) {
    const s = this.spec, W = this.world, m = s.mass, L = s.wheelbase, a = L * (1 - s.front), b = L * s.front;
    // Steering: rate limited, and the lock narrows with speed like a real driver's hands.
    const lock = this.lock, target = -c.steer * lock, rate = (c.manualSteering && target * this.steer < 0 ? 2.6 : this.assists.steer ? 1.5 : 2.6) * dt; this.steer += Math.max(-rate, Math.min(rate, target - this.steer));
    const ch = Math.cos(this.heading), sh = Math.sin(this.heading), vy0 = this.vy, yaw0 = this.yaw;
    // Wheel contact heights
    let off = 0, hz = 0; this.onDeck = false;
    for (let i = 0; i < 4; i++) {
      const fx = i < 2 ? a : -b, lat = (i % 2 ? -1 : 1) * s.track / 2, wx = this.x + ch * fx - sh * lat, wy = this.y + sh * fx + ch * lat, q = W.surface(wx, wy, this.z, this.edge);
      this.wheels[i] = q.z; hz += q.z / 4; if (!q.edge && !q.paved) off++; if (q.deck) this.onDeck = true; if (i === 0) this.edge = q.edge;
    }
    this.offWheels = off; this.paved = off < 3;
    // The kind of ground is asked for again after two metres, not with every step.
    if (off >= 3) { const q = this.sandAt; if (Math.abs(this.x - q.x) + Math.abs(this.y - q.y) > 2) { q.x = this.x; q.y = this.y; q.is = groundOf(W.tiles, this.x, this.y) === GROUND.sand; } this.onSand = q.is; } else this.onSand = false;
    const mu = s.grip * (this.onSand ? SAND[s.drive].grip : off >= 3 ? .58 : this.edge && this.edge.flags & 128 ? .68 : 1.0) * (1 - .30 * wet * (off < 3 ? 1 : 0));
    // Ride height and attitude
    const zErr = hz - this.z; this.airborne = zErr < -.35;
    // Soft sand takes the wheels in at once: the car follows the dune, it does not lag behind the slope and sink into it or float over it.
    if (this.onSand && Math.abs(zErr) <= .35) { this.vz = zErr / dt; this.z = hz; } else if (this.airborne) { this.vz -= G * this.pull * dt; this.z += this.vz * dt; } else { const k = Math.min(1, dt * 26); this.vz = zErr * k / dt; this.z += Math.max(-.9, Math.min(.9, zErr)) * k; }
    const gp = Math.atan2((this.wheels[0] + this.wheels[1] - this.wheels[2] - this.wheels[3]) / 2, L), gr = Math.atan2((this.wheels[1] + this.wheels[3] - this.wheels[0] - this.wheels[2]) / 2, s.track);
    const kp = s.spring * 4 / m, cd = s.damper * 4 / m;
    this.pv += ((gp + this.ax * s.cgh / (L * kp) * 1.5 - this.pitch) * kp - this.pv * cd) * dt; this.pitch += this.pv * dt; this.rv += ((gr - this.ay * s.cgh / (s.track * kp) * 1.6 - this.roll) * kp - this.rv * cd) * dt; this.roll += this.rv * dt;

    // Engine and gearbox. The handbrake opens the clutch, so the accelerator does not pull against it. Only a slide keeps the engine.
    const slide = c.handbrake && Math.abs(c.steer) > .3 && (Math.abs(this.vx) > 4 || c.throttle > .3); if (c.handbrake && c.throttle && !slide) c = { ...c, throttle: 0 };
    const vw = this.vx, ratio = this.gear === 0 ? 0 : (this.gear < 0 ? s.gears[0] * .95 : s.gears[Math.min(this.gear, s.gears.length) - 1]) * s.final, wheelRpm = Math.abs(vw) / s.wheelR * 9.549;
    const idle = s.ev ? 0 : 780; const want = Math.max(idle + c.throttle * (s.ev ? 0 : 1300) * Math.exp(-Math.abs(vw) / 4), wheelRpm * ratio); this.rpm += (Math.min(want, s.redline * 1.03) - this.rpm) * Math.min(1, dt * 12); if (this.gear === 0) this.rpm += (idle + c.throttle * (s.redline - idle) - this.rpm) * Math.min(1, dt * 5);
    this.shiftT = Math.max(0, this.shiftT - dt); if (!this.manual) this.autoShift(c, wheelRpm);
    const x = this.rpm / s.redline, curve = s.ev ? 1 : .62 + .9 * x - .55 * x * x - .25 * Math.max(0, x - .85), peak = s.powerKw * 1000 / Math.max(this.rpm / 9.549, 1);
    let drive = this.gear === 0 || this.shiftT > 0 ? 0 : Math.min(s.torque * curve, peak) * c.throttle * ratio * s.eff / s.wheelR * (this.gear < 0 ? -1 : 1); if (this.rpm > s.redline) drive = 0; drive *= Math.min(1, Math.max(0, ((this.gear < 0 ? REVERSE_KMH : s.vmax) + 1 - Math.abs(vw) * 3.6) / 3));
    drive *= this.power;
    if (this.power > 0 && !s.ev && this.creep && this.gear === 1 && !c.brake && !this.manual && c.throttle < .05 && this.vx < 1.8) drive += m * .28; // idle creep
    if (this.power > 0 && this.creep && this.gear < 0 && !c.brake && c.throttle < .05 && this.vx > -1.4 && !this.manual) drive -= m * .25;
    const engBrake = c.throttle < .03 && Math.abs(vw) > 1 ? -Math.sign(vw) * m * (s.ev ? .9 : .22 + .10 * Math.min(ratio / 8, 1.4)) : 0;

    // Axle loads with longitudinal transfer
    const dF = this.ax * m * s.cgh / L, Nf = Math.max(200, m * G * s.front - dF), Nr = Math.max(200, m * G * (1 - s.front) + dF);
    const sf = s.drive === 'fwd' ? 1 : s.drive === 'awd' ? .45 : 0; let Fxf = drive * sf + engBrake * sf, Fxr = drive * (1 - sf) + engBrake * (1 - sf);
    const cf = mu * Nf, cr = mu * Nr; this.spin = Math.max(Math.abs(Fxf) - cf, Math.abs(Fxr) - cr, 0) / (m * 2);
    if (s.loose) { Fxf = clamp(Fxf, cf * .9); Fxr = clamp(Fxr, cr * s.loose); } else if (this.assists.tc) { Fxf = clamp(Fxf, cf * .9); Fxr = clamp(Fxr, cr * .9); } else { if (Math.abs(Fxf) > cf) Fxf = Math.sign(Fxf) * cf * .82; if (Math.abs(Fxr) > cr) Fxr = Math.sign(Fxr) * cr * .82; }
    const dirv = Math.abs(vw) > .08 ? Math.sign(vw) : 0; let Bf = c.brake * s.brake * m * G * .68, Br = c.brake * s.brake * m * G * .32; let lockR = false, lockF = false;
    const simulation = this.assists.simulation === true;
    const relieving = this.assists.abs && !this.airborne && Math.abs(vw) > 1 && (Bf > cf * .96 || Br > cr * .92);
    this.absTime = relieving ? .25 : Math.max(0, this.absTime - dt);
    if (this.assists.abs) { Bf = Math.min(Bf, cf * .96); Br = Math.min(Br, cr * .92); } else { if (Bf > cf) { Bf = cf * .78; lockF = true; } if (Br > cr) { Br = cr * .78; lockR = true; } }
    // In casual mode the handbrake stops the car at once: straight ahead all four wheels hold, stronger than tyres do on a real road. With the wheel turned at speed the rear lets go and the car slides round.
    let grab = !simulation && c.brake > .95 && !this.airborne ? FOOT * mu * m / s.grip ** 2 : 0;
    if (simulation && c.handbrake) {
      // The lever locks the rear axle only. The pedal still operates the front brakes.
      Br = Math.max(Br, cr * .8);
      lockR = true;
    } else if (c.handbrake) { if (slide) { Br = Math.max(Br, cr * .8); if (c.throttle < .1) Bf = Math.max(Bf, cf * .3); lockR = true; } else { Br = Math.max(Br, cr * .9); Bf = Math.max(Bf, cf * .96); grab = this.airborne ? 0 : HAND * mu * m; } }
    Fxf -= dirv * Bf; Fxr -= dirv * Br;
    // Limit the combined engine and brake effort, including engine braking.
    if (simulation) { Fxf = clamp(Fxf, cf); Fxr = clamp(Fxr, cr); }

    // Lateral tyre forces with a friction ellipse
    const spd = Math.max(Math.abs(vw), .6), sg = vw >= 0 ? 1 : -1, af = Math.atan2(this.vy + a * this.yaw, spd) - this.steer * sg, ar = Math.atan2(this.vy - b * this.yaw, spd);
    const tyre = (al: number, N: number, mu_: number, B: number) => -mu_ * N * Math.sin((this.assists.tc ? 1.2 : 1.42) * Math.atan(B * al));
    const reserve = simulation ? 0 : .05;
    const ef = Math.sqrt(Math.max(reserve, 1 - (Fxf / cf) ** 2)), er = Math.sqrt(Math.max(reserve, 1 - (Fxr / cr) ** 2));
    // Sand gives way sideways: the tyres take up a bend more slowly there, the tail slides a little before it holds.
    const soft = this.onSand && this.slides ? SAND_SIDE : 1, Fyf = tyre(af, Nf, mu * (lockF ? .3 : .94), 9.5 * soft) * ef, Fyr = tyre(ar, Nr, mu * (lockR ? .45 : 1), 11 * soft * soft) * er; this.slip = Math.max(0, Math.max(Math.abs(af), Math.abs(ar)) - .12);
    const drag = .5 * 1.17 * s.cda * vw * Math.abs(vw), roll = Math.sign(vw) * Math.min(1, Math.abs(vw)) * m * G * (this.onSand ? sandDrag(s.drive, mu, s.drive === 'awd' ? 1 : s.drive === 'fwd' ? s.front : 1 - s.front, vw, Math.sin(gp), s.sandy) : off >= 3 ? .075 : .012), grade = m * G * Math.sin(gp);
    const cs = Math.cos(this.steer), sn = Math.sin(this.steer), /* below walking pace tyre slip is ill-defined: the car rolls, see the blend below. Without this a weak engine did not get the car off with the wheel turned */ bl = Math.min(1, Math.max(0, (Math.abs(vw) - 1.5) / 3)); let fx = Fxf * cs - Fyf * sn * Math.min(1, Math.abs(vw)) + Fxr - drag - roll - grade - dirv * grab, fy = Fyf * cs + Fxf * sn + Fyr;
    // On a side slope of sand a moving car slides down the slope. A car that stands stays where it is.
    if (this.onSand && this.slides) fy += m * G * Math.sin(gr) * Math.min(1, Math.abs(vw) / 4); if (this.airborne) { fx = -drag; fy = 0; }
    const Iz = m * a * b * 1.12, AX = fx / m, AY = fy / m;
    // Below walking pace tyre slip is ill-defined: blend to a rolling kinematic model.
    const vx0 = this.vx;
    this.vx += (AX + this.vy * this.yaw * bl) * dt; const ky = this.vx * Math.tan(this.steer) / L;
    this.vy = (this.vy + (AY - vx0 * this.yaw) * dt) * bl + ky * b * (1 - bl);
    // Stability control brakes single wheels when the car turns faster than its tyres carry.
    let mz = a * (Fyf * cs + Fxf * sn) - b * Fyr; /* a car made to slide stays in the slide and does not go round */ if (s.loose && vw > 4 && Math.abs(ar) > .3) mz -= (this.yaw - clamp(this.yaw, mu * G / vw)) * Iz * Math.min(6, (Math.abs(ar) - .3) * 40); const lim = .92 * mu * G / Math.max(vw, 3); this.esc = this.assists.tc && vw > 5 && !c.handbrake && (Math.abs(this.yaw) > lim || Math.abs(ar) > .14); if (this.esc) { const ex = this.yaw - clamp(this.yaw, lim); mz -= clamp(ex * Iz * 9 - Math.sign(ar) * Math.max(0, Math.abs(ar) - .14) * Iz * 20, m * mu * G * s.track * .32); this.vx -= Math.min(1.8 * dt, this.vx * .1); }
    this.yaw = (this.yaw + mz / Iz * dt) * bl + ky * (1 - bl);
    // Brakes and tyres hold a stopped car on a slope.
    const holding = (c.brake > .05 || c.handbrake && !slide || !this.creep && c.throttle < .03 && !this.onSand) && Math.abs(this.vx) < .35 && Math.abs(vx0) < .5; if (this.knock > 0) { /* a skid: what the hit gave fades on sliding tyres */ this.knock -= dt; const a = yaw0 * dt, vy = vy0 - Math.sign(vy0) * Math.min(Math.abs(vy0), 7 * dt), x = this.vx; this.vx = x + vy * a; this.vy = vy - x * a; this.yaw = yaw0 - Math.sign(yaw0) * Math.min(Math.abs(yaw0), 3.5 * dt); this.esc = false; }
    else if (holding || (c.brake > .05 && Math.sign(this.vx) !== Math.sign(vx0) && vx0 !== 0)) { this.vx = 0; this.vy = 0; this.yaw = 0; }
    this.ax += ((this.vx - vx0) / dt - this.ax) * Math.min(1, dt * 14); this.ay += (this.vx * this.yaw - this.ay) * Math.min(1, dt * 14);
    this.heading += this.yaw * dt; if (this.heading > Math.PI) this.heading -= 2 * Math.PI; else if (this.heading < -Math.PI) this.heading += 2 * Math.PI;
    const c2 = Math.cos(this.heading), s2 = Math.sin(this.heading); this.x += (c2 * this.vx - s2 * this.vy) * dt; this.y += (s2 * this.vx + c2 * this.vy) * dt;
    this.collideWorld();
    if (this.onSand && !this.airborne) this.settle();
  }

  /** On the dunes the wheels are read once more where the step has put them, under the wheels as they are drawn. Else the body lags one step and sinks into a steep side. */
  private settle() {
    const ch = Math.cos(this.heading), sh = Math.sin(this.heading), l = this.spec.wheelbase / 2, t = this.spec.track / 2;
    for (let i = 0; i < 4; i++) { const fx = i < 2 ? l : -l, lat = (i % 2 ? -1 : 1) * t; this.wheels[i] = this.world.surface(this.x + ch * fx - sh * lat, this.y + sh * fx + ch * lat, this.z, this.edge).z; }
    const w = this.wheels, z = (w[0] + w[1] + w[2] + w[3]) / 4; if (Math.abs(z - this.z) <= .35) this.z = z;
  }
  private autoShift(c: Controls, wr: number) {
    const s = this.spec, n = s.gears.length;
    // Brake at standstill, held for a moment, selects reverse; throttle selects drive.
    if (this.gear < 0) return;
    if (this.gear === 0) return;
    if (s.ev) { this.gear = 1; return; }
    const up = s.redline * (.34 + .56 * c.throttle ** 1.3), dn = s.redline * (.17 + .34 * c.throttle ** 1.5), at = (g: number) => wr * s.gears[g - 1] * s.final;
    if (this.shiftT <= 0) { if (this.gear < n && at(this.gear) > up) { this.gear++; this.shiftT = .16; } else if (this.gear > 1 && at(this.gear) < dn && at(this.gear - 1) < s.redline * .92) { this.gear--; this.shiftT = .12; } }
  }
  /** Drive selector for automatics: returns true when the request is accepted. */
  select(g: -1 | 0 | 1) { if (Math.abs(this.vx) > 1.6 && g !== 0) return false; this.gear = g; this.byLever = this.park = false; this.want = 0; return true; }
  /** The player moves the lever. In R the accelerator then drives backwards and the brake brakes. A car that still rolls takes the gear when it is slow enough within four seconds. */
  lever(g: -1 | 1) { if (this.select(g)) { this.byLever = g < 0; return true; } this.want = g; this.wantT = 4; return false; }
  get selector(): Lever { return this.gear < 0 ? 'R' : this.gear > 0 ? 'D' : this.park && !this.manual ? 'P' : 'N'; }
  /** All four positions. Above walking speed a car takes only N, and D when it rolls forwards out of N. */
  choose(k: Lever): 'ok' | 'fast' | 'no' {
    if (k === 'P' && this.manual) return 'no'; if (k === this.selector) { if (k === 'R') this.byLever = true; this.want = 0; return 'ok'; }
    if (k === 'D' && this.gear === 0 && this.vx > 0) { this.gear = this.manual ? Math.max(1, Math.min(this.spec.gears.length, Math.round(this.vx / 8))) : 1; this.park = false; return 'ok'; }
    if (k === 'R' || k === 'D') return this.lever(k === 'R' ? -1 : 1) ? 'ok' : 'fast'; if (k === 'P' && this.speed > 1.6) return 'fast'; this.select(0); this.park = k === 'P'; return 'ok';
  }
  /** P holds the wheels, whatever the pedals do. */
  held(c: Controls): Controls { return this.park && !this.manual ? { ...c, handbrake: true } : c; }
  shift(d: 1 | -1) { const g = this.gear + d; if (g < -1 || g > this.spec.gears.length || (g < 0 && this.vx > 1.6) || (g > 0 && this.vx < -1.6)) return; this.gear = g; this.byLever = this.park = false; this.shiftT = .1; }
  /** Pedal logic for one-axis input: a new press on the brake at rest selects R at once. */
  autoReverse(c: Controls, dt: number): Controls {
    if (this.manual) return c; if (this.want) { if ((this.wantT -= dt) <= 0) this.want = 0; else { const t = this.wantT; this.lever(this.want); this.wantT = t; } } if (this.gear === 0) { this.hold = 0; return this.held(c); } if (this.byLever && this.gear < 0) return c;
    if (this.speed > .5) this.fresh = false; else if (c.brake < .1 && this.speed < .3) this.fresh = true; // a press that stopped the car does not count
    if (this.gear >= 0) { this.hold = this.holdReverse && this.fresh && c.brake > .3 && this.speed < .3 && c.throttle < .1 ? this.hold + dt : 0; if (this.hold > 0) { this.select(-1); this.hold = 0; return { ...c, throttle: c.brake, brake: 0 }; } return c; }
    if (c.throttle > .2 && this.vx > -.4) { this.select(1); return c; }
    return { ...c, throttle: c.brake, brake: c.throttle };
  }

  corners(pad = 0): [number, number][] {
    const s = this.spec, c = Math.cos(this.heading), n = Math.sin(this.heading), l = s.length / 2 + pad, w = s.width / 2 + pad; return [[l, w], [l, -w], [-l, -w], [-l, w]].map(([f, t]) => [this.x + c * f - n * t, this.y + n * f + c * t]);
  }

  /** seconds the car skids after a hard push: the tyres hold less and do not steer it */ knock = 0;
  /** asked before the car bounces off something that could give way: true = it is a moving body now */ gives: ((x: number, y: number, kind: Solid, speed: number) => boolean) | null = null;
  /** Another body has pushed the car: its speed over the ground and its spin after the hit, v = how fast they met. */
  pushed(wx: number, wy: number, yaw: number, v: number, px: number, py: number, kind: Contact['kind']) {
    const c = Math.cos(this.heading), s = Math.sin(this.heading); this.vx = c * wx + s * wy; this.vy = c * wy - s * wx; this.yaw = clamp(yaw, 4); if (v > 2) this.knock = Math.min(1, .3 + v * .06); this.touch = 1;
    if (v > .8) { this.contacts.push({ kind, speed: v, x: px, y: py }); this.damage = Math.min(1, this.damage + Math.max(0, v - 1.5) ** 1.5 / 160 / this.spec.strength); }
  }
  /** Push out along n and remove the closing speed. Returns the impact speed. */
  hit(nx: number, ny: number, depth: number, px: number, py: number, kind: Contact['kind'], ov = 0, bounce = -1): number {
    this.x += nx * depth; this.y += ny * depth;
    const c = Math.cos(this.heading), s = Math.sin(this.heading); let wx = c * this.vx - s * this.vy, wy = s * this.vx + c * this.vy; const rx = px - this.x, ry = py - this.y, cvx = wx - this.yaw * ry, cvy = wy + this.yaw * rx, vn = cvx * nx + cvy * ny - ov;
    if (vn >= 0) return 0; if (bounce < 0) bounce = (.1 + .3 * Math.exp(vn / 5)) * Math.min(1, -vn / 2); /* bumpers spring back, a hard crash eats the speed */ const m = this.spec.mass, I = m * 1.9, rn = rx * ny - ry * nx, j = -(1 + bounce) * vn / (1 / m + rn * rn / I), tx = -ny, ty = nx, vt = cvx * tx + cvy * ty, jt = -Math.sign(vt) * Math.min(Math.abs(vt) * m * .3, j * .35);
    wx += (nx * j + tx * jt) / m; wy += (ny * j + ty * jt) / m; this.yaw += (rn * j + (rx * ty - ry * tx) * jt) / I * .7; this.yaw = clamp(this.yaw, 4); this.vx = c * wx + s * wy; this.vy = -s * wx + c * wy;
    const v = -vn; if (v > .8) { this.contacts.push({ kind, speed: v, x: px, y: py }); this.damage = Math.min(1, this.damage + Math.max(0, v - 1.5) ** 1.5 / 160 / this.spec.strength); } return v;
  }

  /** how deep the car still sits in a solid after it was pushed out, metres */ wedged = 0; /** speed along a wall that the car rubs, for sound and sparks */ scrape = 0; /** seconds, 1 at the moment the car touches a solid */ touch = 0; /** solids do not count within 15 m of this place, see Drive.rescue */ pass: { x: number; y: number } | null = null;
  /** Another road at the height of the car lies under this corner: in a turn the tail still stands on the road it comes from. That is no parapet. */
  private onOther(e: Edge, x: number, y: number) {
    const W = this.world; for (const o of W.edgesNear(x, y)) { if (o === e) continue; const q = W.project(o, x, y); if (q.over < 1 && Math.abs(q.lat) - halfAt(o, q.s, q.lat) < 1.2 && Math.abs((Math.abs(q.o) > .5 ? W.centreZ(o, q.i, q.t) : W.terrain(x, y) + q.o) - this.z) < 1.3) return true; }
    return false;
  }
  /** The largest angle of the front wheels at this speed. */ get lock() { return this.assists.steer ? this.spec.maxSteer / (1 + (this.speed / 15) ** 1.7) + .012 : this.spec.maxSteer; }
  private collideWorld() {
    const W = this.world, s = this.spec, hl = s.length / 2, hw = s.width / 2; this.scrape = 0; this.wedged = 0; this.touch = Math.max(0, this.touch - 1 / 120); if (this.pass && (this.x - this.pass.x) ** 2 + (this.y - this.pass.y) ** 2 > 225) this.pass = null;
    // Parapets: leaving a deck or a cutting sideways means hitting its wall. Walls open where another road joins.
    if (this.edge) for (const [px, py] of this.corners()) {
      const q = W.surface(px, py, this.z, this.edge); if (Math.abs(q.z - this.z) <= 1.3) continue;
      const e = this.edge, p = W.project(e, this.x, this.y), c = W.project(e, px, py), over = Math.abs(c.lat) - halfAt(e, c.s, c.lat); if (!this.onOther(e, px, py) && over > Math.max((p.s < 9 || p.s > e.len - 9) && (e.hw < 3 || (W.nodes.get(p.s < e.len / 2 ? e.a : e.b)?.length ?? 0) > 2) ? 2.4 : 0, W.solids?.room(e, c.s) ?? 0) && over < 3.4) { const sd = Math.sign(c.lat) || 1 /* the side where the corner sticks out: in a tight turn the middle of the car may be on the other one */, nx = -Math.sin(p.h) * sd, ny = Math.cos(p.h) * sd; this.hit(nx, ny, Math.min(over + .01, .3), px, py, 'barrier'); this.touch = 1; this.rub = { x: px, y: py, nx, ny, kind: Solid.BARRIER }; }
    }
    // Two rounds, so that one wall does not push the car into the next. A long push is spread over some steps.
    if (this.pass) return; for (let round = 0; round < 3; round++) {
      const l = W.solids?.near(this.x, this.y); if (!l) return; const { n, d } = l, c = Math.cos(this.heading), S = Math.sin(this.heading), R = hl + hw; let any = false, x = this.x, y = this.y;
      for (let i = 0, q = 0; i < n; i++, q += SOLID_N) {
        const r = R + d[q + 4] + d[q + 5], dx = d[q] - x, dy = d[q + 1] - y; if (dx > r || dx < -r || dy > r || dy < -r || d[q + 7] < this.z + .25 || d[q + 6] > this.z + 1.3 || !touches(x, y, c, S, hl, hw, d, q, PUSH)) continue;
        if ((k0 => k0 === Solid.CAR || k0 === Solid.THING || k0 === Solid.POST)(d[q + 8]) && this.gives?.(d[q], d[q + 1], d[q + 8], this.speed)) continue;
        any = true; this.touch = 1; if (round === 2) { this.wedged = Math.max(this.wedged, PUSH.d); continue; } const k = d[q + 8], deep = Math.min(PUSH.d + .004, .3);
        this.hit(PUSH.nx, PUSH.ny, deep, PUSH.x, PUSH.y, k === Solid.HOUSE || k === Solid.MODEL ? 'building' : k === Solid.BARRIER || k === Solid.PIER ? 'barrier' : k === Solid.CAR ? 'vehicle' : 'object'); x = this.x; y = this.y;
        this.rub = { x: PUSH.x, y: PUSH.y, nx: PUSH.nx, ny: PUSH.ny, kind: k };
        this.scrape = Math.max(this.scrape, Math.abs((c * this.vx - S * this.vy) * -PUSH.ny + (S * this.vx + c * this.vy) * PUSH.nx));
      }
      if (!any) break;
    }
    /* for a quarter of a second after a touch the nose still swings along the thing */ if (this.rub && this.touch > .75) glance(this, this.rub.nx, this.rub.ny, 1 / 120);
  }
}
const PUSH: Push = { nx: 0, ny: 0, d: 0, x: 0, y: 0 };
const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));
export function inside(r: ArrayLike<number>, x: number, y: number) { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; }

/** Separating axis test for two car boxes. Returns the push direction for A. */
export function boxHit(ax: number, ay: number, ah: number, al: number, aw: number, bx: number, by: number, bh: number, bl: number, bw: number): { nx: number; ny: number; d: number } | null {
  const dx = ax - bx, dy = ay - by; let best = Infinity, nx = 0, ny = 0;
  for (const h of [ah, ah + Math.PI / 2, bh, bh + Math.PI / 2]) { const ux = Math.cos(h), uy = Math.sin(h), ra = al / 2 * Math.abs(Math.cos(ah - h)) + aw / 2 * Math.abs(Math.sin(ah - h)), rb = bl / 2 * Math.abs(Math.cos(bh - h)) + bw / 2 * Math.abs(Math.sin(bh - h)), p = dx * ux + dy * uy, o = ra + rb - Math.abs(p); if (o <= 0) return null; if (o < best) { best = o; const s = Math.sign(p) || 1; nx = ux * s; ny = uy * s; } }
  return { nx, ny, d: best };
}
