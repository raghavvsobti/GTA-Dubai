/** Any car of the street: which one is in reach, how it drives, and the change from one to the other. No renderer. */
import { HEAVY } from '../../core/burn';
import { bikeOf } from '../../core/bike';
import { reach, REACH } from '../../core/door';
import { MODELS } from '../../core/models';
import { paintNo } from '../../core/paintNo';
import type { Body } from '../../core/person';
import type { Agent, Kind } from '../../core/traffic';
import { SPECS, type VehicleSpec } from '../../core/vehicle';
import { MASS } from '../../core/wrecks';
import type { Drive } from '../drive';

/** Faster than this nobody gets a door open, m/s (12 km/h). */ export const SLOW = 12 / 3.6;
/** Can it be taken? Bikes too, but not the small standing scooter. */ const not = (model: number) => { const m = MODELS[model]; return m.kind === 'trailer' || m.kind === 'cyclist' && !bikeOf(m.id); };
/** How it looks: with the same numbers the street draws the same paint and the same livery. */
export interface Look { model: number; tint?: number; u?: number; rgb?: string; dent?: number; id: number }
export interface Target extends Body { model: number; agent: Agent | null; /** somebody sits in it */ driver: boolean }

/** The private car whose inside and feel are nearest. */
const LIKE: Partial<Record<Kind, string>> = { van: 'hilux', truck: 'f150', bus: 'yukon', fire: 'f150', service: 'hilux', ambulance: 'hilux', police: 'lc300', taxi: 'camry', pickup: 'hilux' };
export const likeOf = (model: number) => { const m = MODELS[model]; return SPECS[m.id] ? SPECS[m.id].id : m.id === 'police_camry' ? 'camry' : m.id === 'police_fast' ? 'mustang' : LIKE[m.kind] ?? 'camry'; };
const made = new Map<number, VehicleSpec>();
/** Length of what the player steers: of a vehicle that bends, the part in front. */
export const lengthOf = (model: number) => MODELS[model].hinge ?? MODELS[model].len;
/** Every vehicle drives by its own size and weight; what nobody publishes is a design choice. */
export function specOf(model: number): VehicleSpec {
  const M = MODELS[model]; const two = bikeOf(M.id); if (two) return SPECS[two]; if (SPECS[M.id]) return SPECS[M.id]; let s = made.get(model); if (s) return s; const like = SPECS[likeOf(model)], mass = Math.max(like.mass * .8, Math.min(MASS[M.kind] ?? 2000, 1150 * (lengthOf(model) - 2.5))) * (M.hinge ? 1.25 : 1), k = mass / like.mass, big = mass > 4500, len = lengthOf(model);
  s = { ...like, id: like.id, mass, length: len, width: M.wid, wheelbase: Math.min(len * .72, Math.max(like.wheelbase, len * .52)), track: M.wid * .84, spring: like.spring * k, damper: like.damper * k, strength: Math.min(3, like.strength * Math.sqrt(k)), cda: Math.max(like.cda, M.wid * M.h * .62), ...(big ? { powerKw: Math.round(mass * .034), torque: like.torque * k * 1.05, redline: 4200, maxSteer: .72, cgh: .95, grip: .86, brake: .78, front: .4, wheelR: .5, vmax: 100, drive: 'rwd' as const } : { vmax: Math.min(like.vmax, M.kind === 'police' ? 220 : 150), cgh: Math.min(.8, Math.max(like.cgh, M.h * .34)) }) };
  made.set(model, s); return s;
}
const body = (x: number, y: number, z: number, h: number, len: number, wid: number, v: number) => ({ x, y, z, h, len, wid, v });
/** The nearest car whose door can be opened now, parked or on the road. Nobody in it is a child: the traffic has none at the wheel. */
export function nearest(d: Drive, p: { x: number; y: number; z: number; h: number }, r = REACH): Target | null {
  let best: Target | null = null, bd = r; const look = (b: Body, model: number, agent: Agent | null) => { if (model < 0 || !MODELS[model] || not(model) || Math.abs(b.z - p.z) > 2) return; const l = reach(p, b); if (l >= bd || agent && d.wrecks.cars.some(q => q.a === agent && q.hurt >= HEAVY)) return; const f = Math.abs(b.v) < SLOW || l < 2 && ahead(b, p); if (!f) return; bd = l; best = { ...b, model, agent, driver: !!agent && agent.id > 0 }; };
  for (const a of d.traffic.agents) if (!a.tow && Math.abs(a.x - p.x) + Math.abs(a.y - p.y) < 24) look(body(a.x, a.y, a.z, a.h, a.len, a.wid, a.v), a.model, a);
  for (const q of d.o.world.parked.cars(p.x, p.y, 12)) look(body(q.x, q.y, q.z, q.h, q.len, q.wid, 0), q.model, null); return best;
}
/** You stand in front of it, so it has to stop. */
const ahead = (b: Body, p: { x: number; y: number }) => { const c = Math.cos(b.h), s = Math.sin(b.h), f = (p.x - b.x) * c + (p.y - b.y) * s, l = Math.abs((p.y - b.y) * c - (p.x - b.x) * s); return f > b.len / 2 && l < b.wid / 2 + .4 && b.v < 8; };
/** The car waits while you walk to it. false: it is gone or drives away. */
export function hold(d: Drive, t: Target): boolean { const a = t.agent; if (!a) return true; if (!d.traffic.agents.includes(a) || a.v > SLOW * 1.6) return false; a.v = 0; a.a = 0; a.hold = Math.max(a.hold, .6); if (a.rear) a.rear.v = 0; t.x = a.x; t.y = a.y; t.z = a.z; t.h = a.h; return true; }

export interface Taken { look: Look; /** somebody was at the wheel */ driver: boolean; hurt: number; /** a trailer comes along */ rear: { x: number; y: number; h: number; len: number } | null; left: Agent | null }
/** You sit in the other car now, yours stands where it was. worn = how yours looks. null: this one can not be taken. */
export function change(d: Drive, t: Target, worn: Look): Taken | null {
  const W = d.wrecks, c = d.car; let a = t.agent; if (!a) { a = W.parked(t.x, t.y)?.a ?? null; if (!a) return null; } else if (!d.traffic.agents.includes(a)) return null;
  const x = a.x, y = a.y, z = a.z, h = a.h, rear = a.rear ? { x: a.rear.x, y: a.rear.y, h: a.rear.h, len: a.rear.len } : null, look: Look = { model: a.model, tint: a.tint, u: a.u, rgb: a.rgb, dent: a.dent, id: a.id }, driver = a.id > 0, was = W.take(a), hurt = was?.hurt ?? 0;
  const left = W.leave(worn.model, c.x, c.y, c.z, c.heading, c.damage, d.burn.t); if (left) { left.tint = worn.tint; left.u = worn.u; left.rgb = worn.rgb; left.dent = worn.dent; if (worn.id > 0 && worn.u === undefined) left.u = paintNo(worn.id); left.len = lengthOf(worn.model); }
  c.spec = specOf(look.model); c.place(x, y, h, z); c.damage = hurt; c.vx = c.vy = c.yaw = 0; d.burn.t = was?.burn.t ?? -1; d.locate(); return { look, driver, hurt, rear, left };
}
/** Moves the part behind the hinge along with the part in front. */
export function haul(r: { x: number; y: number; h: number; len: number }, c: { x: number; y: number; heading: number }, len: number) { const hx = c.x - Math.cos(c.heading) * len / 2, hy = c.y - Math.sin(c.heading) * len / 2, rx = r.x - Math.cos(r.h) * r.len * .25, ry = r.y - Math.sin(r.h) * r.len * .25; r.h = Math.atan2(hy - ry, hx - rx); r.x = hx - Math.cos(r.h) * r.len / 2; r.y = hy - Math.sin(r.h) * r.len / 2; }
