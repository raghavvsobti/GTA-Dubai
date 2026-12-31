import { KeySteer, axis, chassisResponse, type SteeringSpec, type Lane } from '../core/keySteer';
import type { Action, InputKind, Settings } from './api';
import { firstKind, followKind, hands, inUse, readDevice, type Hands } from './device';
import type { Controls } from '../core/vehicle';
import { cheats } from './cheats/store';
import { hand } from './cheats/tune';

const HELD: Action[] = ['throttle', 'brake', 'left', 'right', 'handbrake', 'horn', 'lookBack', 'mirrorLeft', 'mirrorRight', 'zoomIn', 'zoomOut', 'run'];
/** Standard gamepad layout. */
const PAD: [number, Action][] = [[0, 'handbrake'], [1, 'gearDown'], [2, 'radioNext'], [3, 'door'], [4, 'seatbelt'], [5, 'handbrake'], [8, 'camera'], [9, 'pause'], [10, 'horn'], [11, 'lookBack'], [12, 'lights'], [13, 'map'], [14, 'indicatorLeft'], [15, 'indicatorRight']];
/** Buttons on a steering wheel. */
const RIM: [number, Action][] = [[0, 'handbrake'], [1, 'gearDown'], [2, 'horn'], [3, 'camera'], [4, 'indicatorLeft'], [5, 'indicatorRight'], [8, 'map'], [9, 'pause'], [10, 'mirrorLeft'], [11, 'mirrorRight'], [12, 'lights'], [13, 'hazard'], [14, 'seatbelt'], [15, 'wipers']];
const isWheel = (id: string) => /wheel|g25|g27|g29|g920|g923|t150|t248|t300|tmx|fanatec|moza|simagic/i.test(id);

/** Turns keys, touch, gamepads and steering wheels into pedal and wheel positions. */
export class Input {
  held = new Set<Action>(); kind: InputKind = firstKind(); private touch = { steer: 0, throttle: 0, brake: 0, tilt: 0 }; private steer = 0; private th = 0; private br = 0; private pad: boolean[] = []; /** the focus came with the Tab key, so Enter and Space belong to the button that has it */ private tabbed = false; private off: (() => void)[] = []; look = { x: 0, y: 0 }; /** the button that is told now is one of a controller */ byPad = false;
  constructor(private s: () => Settings, private press: (a: Action, down: boolean) => void, private active: () => boolean) {
    const key = (e: KeyboardEvent, down: boolean) => { if ((e.target as HTMLElement)?.closest?.('input,textarea,select')) return; if (down) { if (e.code === 'Tab') this.tabbed = true; else if (this.tabbed && /^(Enter|NumpadEnter|Space)$/.test(e.code) && (e.target as HTMLElement)?.closest?.('button,a,[role="button"]')) return; else if (!/^(Shift|Enter|Space)/.test(e.code)) this.tabbed = false; } const k = this.s().keys; for (const a in k) if (k[a as Action].includes(e.code)) { if (!this.active() && a !== 'pause') { if (!down) this.held.delete(a as Action); continue; } if (down && e.repeat) { e.preventDefault(); return; } e.preventDefault(); this.kind = 'keyboard'; this.set(a as Action, down); } };
    const on = (t: EventTarget, n: string, f: (e: any) => void) => { t.addEventListener(n, f); this.off.push(() => t.removeEventListener(n, f)); }; on(window, 'keydown', e => key(e, true)); on(window, 'keyup', e => key(e, false)); on(window, 'blur', () => this.release()); on(window, 'pointerdown', () => { this.tabbed = false; }); this.off.push(followKind(k => { this.kind = k; }, () => this.kind));
  }
  set(a: Action, down: boolean) { if (HELD.includes(a)) { if (this.held.has(a) === down) return; down ? this.held.add(a) : this.held.delete(a); } this.press(a, down); }
  release() { this.manualSteering = false; for (const a of [...this.held]) this.set(a, false); this.touch = { steer: 0, throttle: 0, brake: 0, tilt: 0 }; this.steer = this.th = this.br = 0; this.hand.reset(); }
  /** what the player holds now, see device.ts */ get using(): InputKind { return inUse(this.s().input, this.kind, readDevice()); } get hands(): Hands { return hands(this.using); }
  setTouch(v: Partial<Input['touch']>) { /* the sensor of the phone speaks all the time, that is no press */ if (v.steer || v.throttle || v.brake) this.kind = 'touch'; Object.assign(this.touch, v); }

  manualSteering = false;
  private hand = new KeySteer();
  read(dt: number, speed: number, car: { lock: number; wheelbase: number; spec?: SteeringSpec; lane: Lane | null } = { lock: .61 / (1 + (speed / 15) ** 1.7) + .012, wheelbase: 2.8, lane: null }): Controls {
    const s = this.s(), H = this.held, dir = (H.has('right') ? 1 : 0) - (H.has('left') ? 1 : 0), g = this.gamepad(s);
    const touch = axis(this.touch.steer, s.steerDeadzone, s.steerSensitivity);
    const tilt = axis(this.touch.tilt, 0, s.steerSensitivity);
    const thumb = Math.abs(tilt) > Math.abs(touch) ? tilt : touch;
    const analog = Math.abs(g.steer) > Math.abs(thumb) ? g.steer : thumb;
    this.manualSteering = !!dir || Math.abs(analog) > .1;
    const wheel = g.wheel && g.steer !== 0 && !dir;
    if (wheel) { this.hand.reset(); this.steer = g.steer; }
    else this.steer = this.hand.step(dir || analog, speed, dt, car.lock, car.wheelbase,
      s.steerSensitivity * hand(id => cheats.on(id)), s.laneAssist ? car.lane : null,
      H.has('handbrake'), s.steeringMode, chassisResponse(car.spec), !dir);
    const up = (v: number, on: boolean, a: number, r: number) => on ? Math.min(1, v + a * dt) : Math.max(0, v - r * dt);
    this.th = up(this.th, H.has('throttle'), 2.2, 6); this.br = up(this.br, H.has('brake'), 9, 12);
    const st = this.steer;
    return { manualSteering: this.manualSteering, steer: Math.max(-1, Math.min(1, st)), throttle: Math.max(this.th, this.touch.throttle, g.throttle), brake: Math.max(this.br, this.touch.brake, g.brake), handbrake: H.has('handbrake') };
  }
  private gamepad(s: Settings) {
    const none = { wheel: false, steer: 0, throttle: 0, brake: 0 }; if (s.input === 'keyboard' || s.input === 'touch' || !navigator.getGamepads) return none; const p = [...navigator.getGamepads()].find(q => q?.connected); if (!p) { return none; } const wheel = isWheel(p.id) || s.input === 'wheel';
    const b = p.buttons.map(q => q.pressed); (wheel ? RIM : PAD).forEach(([i, a]) => { if (!!b[i] !== !!this.pad[i]) { if (this.active() || a === 'pause') { this.byPad = true; this.set(a, !!b[i]); this.byPad = false; } } }); this.pad = b; const x = p.axes[0] ?? 0, d = Math.abs(x) < s.steerDeadzone ? 0 : Math.sign(x) * (Math.abs(x) - s.steerDeadzone) / (1 - s.steerDeadzone);
    // Wheels report released pedals as +1 and pressed pedals as -1.
    const ped = (i: number) => p.axes[i] === undefined || p.axes[i] === 0 ? 0 : (1 - p.axes[i]) / 2, th = wheel ? ped(p.axes.length > 5 ? 5 : 2) : p.buttons[7]?.value ?? 0, br = wheel ? ped(p.axes.length > 5 ? 2 : 1) : p.buttons[6]?.value ?? 0; if (d || th > .05 || br > .05 || b.some(Boolean)) this.kind = wheel ? 'wheel' : 'gamepad'; if (!wheel) this.look = { x: p.axes[2] ?? 0, y: p.axes[3] ?? 0 };
    return { wheel, steer: wheel ? d * s.steerSensitivity : axis(x, s.steerDeadzone, s.steerSensitivity), throttle: th, brake: br };
  }
  dispose() { this.off.forEach(f => f()); }
}
