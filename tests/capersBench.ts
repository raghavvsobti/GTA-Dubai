/** A caper played without a browser: the real map, the real car, a driver with simple hands. */
import type { RoadGraph } from '../src/core/graph';
import type { Controls } from '../src/core/vehicle';
import { Drive } from '../src/game/drive';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Rail } from '../src/core/rail';
import { readCircuit } from '../src/game/play/track';
import { Autopilot } from '../src/game/autopilot';
import { groundOf } from '../src/game/capers/ground';
import { Run, wrap } from '../src/game/capers/run';
import type { Def } from '../src/game/capers/types';
import { Tiles } from './util';

const MAN = JSON.parse(readFileSync('public/world/manifest.json', 'utf8')) as { raceways: unknown }, RAIL = new Rail(JSON.parse(gunzipSync(readFileSync('public/world/rail.json.gz')).toString()));
const T = new Tiles(null), DT = 1 / 60;
export const still: Controls = { steer: 0, throttle: 0, brake: 1, handbrake: false }, HOLD: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: true };
export class Bench {
  /** looks at every caper that is played, twice a second */ static eye: ((b: Bench) => void) | null = null; private seen = 0;
  readonly d: Drive; readonly r: Run; private goal: unknown = null; private pilot: Autopilot; toot = false; heard: string[] = []; private keys: string; low = 1; clock = 0;
  constructor(readonly graph: RoadGraph, readonly def: Def, seed = 7) {
    const key = this.keys = `${Math.floor(def.at.x / 1000)}_${Math.floor(def.at.y / 1000)}`, w = T.world([key]); this.d = new Drive({ world: w, graph, car: def.car, mode: 'explore', mission: null, route: null, dest: null, density: def.empty ? 'empty' : 'light', seed }); this.d.car.place(def.at.x, def.at.y, def.at.h); this.d.touch = c => this.r.touch(c);
    this.r = new Run(groundOf(this.d, { horn: () => this.toot, circuit: () => readCircuit(graph, MAN.raceways), metro: () => ({ rail: RAIL, time: () => this.clock, set: s => { this.clock = s; } }) }), def, seed); this.d.solids = () => this.r.boxes(); /* a test does not wait between two frames, so another car is there at once */ this.r.lend = function* (this: Run, id: string) { void this.g.lend(id); }; this.pilot = new Autopilot(this.d); if (!def.empty) this.d.fill();
  }
  private tiles() { const c = this.d.car, key = `${Math.floor(c.x / 1000)}_${Math.floor(c.y / 1000)}`; if (key === this.keys) return; this.keys = key; const w = this.d.o.world, n = T.world([key]); for (const [k, t] of n.tiles) if (!w.tiles.has(k)) w.add(t); }
  /** One step: hands = what the driver does. Without hands the autopilot follows the way to the goal. */
  step(hands?: (r: Run) => Controls, change?: (r: Run, c: Controls) => Controls) {
    const { d, r } = this, g = r.goal; this.tiles();
    if (!hands && g !== this.goal && !(g && !g.way)) { this.goal = g; const a = this.graph.snap(d.car.x, d.car.y, { heading: d.car.heading }), b = g && this.graph.snap(g.x, g.y), q = a && b && this.graph.routes(a, b, {})[0]; if (q && g) d.guide(q, { x: b!.x, y: b!.y }, []); }
    const c0 = r.view ? still : hands ? hands(r) : g && r.far(g) < Math.max(r.goal!.r * .7, 7) ? still : this.pilot.controls(DT); let c = change && !r.view ? change(r, c0) : c0; if (c === still && d.car.vx < .3) c = HOLD; d.step(DT, c, { wet: 0, night: false }); this.clock += DT; if (this.clock < 100) this.clock = r.def.hour * 3600; d.events.length = 0; const n = r.line?.n; r.step(DT); if (r.line && r.line.n !== n) this.heard.push(`${r.line.who}: ${r.line.text[0]}`); if (Bench.eye && this.seen++ % 30 === 0) Bench.eye(this); if (r.meter) this.low = Math.min(this.low, r.meter.v);
  }
  /** The autopilot follows something that moves. */
  chase(p: { x: number; y: number }, heading?: number) { const { d } = this, a = this.graph.snap(d.car.x, d.car.y, { heading: d.car.heading }), b = this.graph.snap(p.x, p.y, heading === undefined ? {} : { heading }), q = a && b && this.graph.routes(a, b, {})[0]; if (q && q.length > 25 && q.length < 2500) d.guide(q, { x: b!.x, y: b!.y }, []); }
  play(o: { hands?: (r: Run) => Controls; /** the autopilot drives, and this has the last word */ change?: (r: Run, c: Controls) => Controls; each?: (r: Run) => void; max?: number } = {}) { const max = (o.max ?? 900) / DT; for (let i = 0; i < max && !this.r.over; i++) { o.each?.(this.r); this.step(o.hands, o.change); } return this.r; }
}
/** Steers to a point at a speed. */
export function to(r: Run, x: number, y: number, v: number, back = false): Controls {
  const c = r.car, a = wrap(Math.atan2(y - c.y, x - c.x) - c.heading - (back ? Math.PI : 0)), s = c.vx * (back ? -1 : 1), e = v - s; return { steer: Math.max(-1, Math.min(1, -a * 2.2)) * (back ? -1 : 1), throttle: back ? (e < -.6 ? Math.min(1, -e * .3) : 0) : e > 0 ? Math.min(1, e * .5) : 0, brake: back ? (e > 0 ? Math.min(1, e * .5) : 0) : e < -.6 ? Math.min(1, -e * .3) : 0, handbrake: false };
}
