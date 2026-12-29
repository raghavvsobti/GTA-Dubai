/** The car and the people of one drive: who gets out of the way, who is hit and falls, and what that does to the car. */
import { aside, stepBack, type Met } from '../core/aside';
import { FALL, share } from '../core/blast';
import { Footing, footing } from '../core/footing';
import { BODY_KG, Falls, HARD } from '../core/knock';
import { Person } from '../core/person';
import type { Box, Ground } from '../core/ragdoll';
import type { Ped } from '../core/walkers';
import type { Drive } from './drive';

export class People {
  readonly falls = new Falls(); /** seconds since the first person was hit in this drive, -1 = nobody */ since = -1;
  private boxes: Box[] = []; private pool: Box[] = []; private ground: Ground; private z = 0; private where = { x: 0, y: 0, t: 9 };
  private met: Met; private scold: (q: Ped) => void;
  constructor(private d: Drive) {
    const w = d.o.world, f = new Footing(w), out = footing(), me = new Person(w);
    this.ground = { floor: (x, y) => f.at(x, y, this.z, out, .3).z, solid: (x, y, z) => me.solid(x, y, z - .1, .06) };
    this.met = { hit: q => this.hit(q), jump: q => { if (d.gang) return; this.falls.startle(q, Math.atan2(d.car.y - q.y, d.car.x - q.x)); d.events.push({ t: 'person', what: 'jump' }); } };
    this.scold = () => d.events.push({ t: 'person', what: 'scold' });
  }
  private hit(q: Ped): boolean {
    const d = this.d, c = d.car, v = Math.abs(c.vx); this.z = c.z; if (!(d.gang ? d.gang.struck(q, c) : this.falls.hit(q, { x: c.x, y: c.y, heading: c.heading, vx: c.vx, kg: c.spec.mass }))) return false; const out = !d.gang && this.falls.list.some(f => f.q === q && f.out && f.stage !== 'none');
    const k = c.spec.mass / (c.spec.mass + BODY_KG); c.vx *= k; c.vy *= k; c.damage = Math.min(1, c.damage + Math.min(.08, v * v / 2500));
    // Where the bumper met the body. The rules take the contact, the dent and the sound come from the event.
    const ch = Math.cos(c.heading), sh = Math.sin(c.heading), end = (c.vx >= 0 ? 1 : -1) * c.spec.length / 2, lat = (q.y - c.y) * ch - (q.x - c.x) * sh, x = c.x + ch * end - sh * lat, y = c.y + sh * end + ch * lat;
    c.contacts.push({ kind: 'object', speed: v, x, y }); d.events.push({ t: 'impact', speed: v, kind: 'person', x, y }); if (this.since < 0) this.since = 0; this.where.x = q.x; this.where.y = q.y; this.where.t = 0;
    if (d.gang) return true; d.events.push({ t: 'person', what: out ? 'out' : v >= HARD ? 'hard' : 'hit' }); d.police?.crime('person'); return true;
  }
  private box(x: number, y: number, z: number, h: number, len: number, wid: number, top: number, v: number) { const b = this.pool[this.boxes.length] ??= {} as Box; b.x = x; b.y = y; b.z = z; b.h = h; b.len = len; b.wid = wid; b.top = top; b.vx = Math.cos(h) * v; b.vy = Math.sin(h) * v; this.boxes.push(b); }
  /** A car has blown up: those near by are thrown over and get up again. Children and their parents only step back. */
  blast(b: { x: number; y: number; z: number; size: number }) {
    const R = FALL * b.size; this.z = b.z - .5; this.where.x = b.x; this.where.y = b.y; this.where.t = 0;
    for (const q of this.d.traffic.peds.filter(q => !q.kin && !q.kid && !q.down && Math.abs(q.z - b.z) < 3 && Math.hypot(q.x - b.x, q.y - b.y) < R).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y))) if (!this.falls.hit(q, { x: b.x, y: b.y, heading: Math.atan2(q.y - b.y, q.x - b.x), vx: Math.min(HARD - .5, 4 + 7 * share(Math.hypot(q.x - b.x, q.y - b.y), R)) })) break;
  }
  /** While you are on foot: only those who have fallen. */
  rest(dt: number) { if ((this.where.t += dt) < 1.5) stepBack(this.d.traffic.peds, this.where, dt * 2, 12); this.lying(dt); }
  step(dt: number) {
    const d = this.d, c = d.car, peds = d.traffic.peds; if (this.since >= 0) this.since += dt;
    aside(peds, c, dt, this.met);
    // Those near by get away from where somebody was hit.
    if ((this.where.t += dt) < 1.5) stepBack(peds, this.where, dt, 4);
    this.lying(dt);
  }
  private lying(dt: number) {
    if (!this.falls.busy) return; const d = this.d, c = d.car, peds = d.traffic.peds;
    for (const g of this.falls.gone.splice(0)) { const i = peds.indexOf(g); if (i >= 0) peds.splice(i, 1); }
    this.falls.drop(q => peds.includes(q)); this.z = c.z; this.boxes.length = 0; this.box(c.x, c.y, c.z, c.heading, c.spec.length, c.spec.width, .95, c.vx);
    for (const a of d.traffic.agents) { if (this.boxes.length >= 8) break; for (const f of this.falls.list) if (f.stage !== 'none' && Math.abs(a.x - f.q.x) + Math.abs(a.y - f.q.y) < a.len + 3) { this.box(a.x, a.y, a.z, a.h, a.len, a.wid, a.len > 6 ? 2.6 : .95, a.v); break; } }
    this.falls.step(dt, this.ground, this.boxes, this.scold);
  }
}
