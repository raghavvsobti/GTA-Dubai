import { EF, type Edge } from '../../core/types';
import { Traffic } from '../../core/traffic';
import { inside } from '../../core/vehicle';
import type { World } from '../../core/world';
import type { Grip } from '../../render/cast';
import type { Room, RoomShot } from '../../render/rooms';
import type { Scene3 } from '../../render/scene';
import type { Beat, CastMember, Look, Spot, Who } from './types';

/** The 3D people, see src/render/cast.ts. */
export interface CastLike {
  load(): Promise<void>; set(m: CastMember[], spot: { x: number; y: number; z: number; h: number }, look: Look): void; update(dt: number, speaking: Who | null, night: number): void;
  shot(kind: 'wide' | 'two' | 'close', who?: Who): { eye: [number, number, number]; aim: [number, number, number] }; clear(): void;
  /** for rooms */ seats?: boolean; /** id of the room, for the people who work there */ room?: string; reach?(who: Who, side: 'L' | 'R', g: Grip | null): void; stare?(who: Who, at: Grip['to'] | null): void; go?(who: Who, right: number, ahead: number, turn: number, pose: CastMember['pose']): void; watch?(eye: [number, number, number]): void; /** takes portraits for the interface */ studio?(r: Scene3['renderer']): void;
}
type Shot = ReturnType<CastLike['shot']>;

/** A free piece of pavement beside a real street, close to a point. h points along the street. */
export function findSpot(w: World, x: number, y: number, room = 1.5): (Spot & { z: number }) | null {
  let best: (Spot & { z: number }) | null = null, bd = 260; const seen = new Set<Edge>();
  for (const e of w.edges.values()) {
    if (e.cls < 2 || e.cls > 7 || e.len < 25 || e.flags & (EF.TUNNEL | EF.BRIDGE | EF.LINK | EF.ROUNDABOUT | EF.COVERED) || e.o.some(v => Math.abs(v) > .4) || seen.has(e)) continue; if (Math.hypot(e.x[0] - x, e.y[0] - y) > bd + e.len) continue;
    for (let s = 10; s < e.len - 10; s += 6) for (const side of [1, -1]) {
      const p = w.at(e, 1, s, side * (e.hw + room)), d = Math.hypot(p.x - x, p.y - y); if (d >= bd || !clear(w, p.x, p.y, room, e) || !open(w, p.x, p.y, p.h)) continue; bd = d; best = { x: p.x, y: p.y, z: w.terrain(p.x, p.y) + .15, h: p.h + (side === 1 ? 0 : Math.PI) };
    }
  }
  return best;
}
/** No lamp, tree or bin between the people and the camera, which stands up to 8 m along the pavement. */
function open(w: World, x: number, y: number, h: number) {
  const c = Math.cos(h), s = Math.sin(h), hit = (px: number, py: number) => { const dx = px - x, dy = py - y; return Math.abs(dx * c + dy * s) < 8 && Math.abs(dy * c - dx * s) < 1.7; };
  for (const t of w.tiles.values()) { if (x < t.ox - 20 || y < t.oy - 20 || x > t.ox + 1020 || y > t.oy + 1020) continue; if (t.lamps.some(q => hit(q.x + t.ox, q.y + t.oy)) || t.palms.some(q => hit(q.x + t.ox, q.y + t.oy))) return false; const q = t.street?.items; if (q) for (let i = 0; i < q.n; i++) if (!q.off[i] && hit(q.d[i * 7] + t.ox, q.d[i * 7 + 1] + t.oy)) return false; }
  return true;
}
function clear(w: World, x: number, y: number, r: number, own: Edge) {
  for (let a = 0; a < 8; a++) for (const k of [.5, 1]) {
    const px = x + Math.cos(a * .785) * r * k, py = y + Math.sin(a * .785) * r * k; for (const { t, b } of w.buildingsNear(px, py)) if (inside(b.rings[0], px - t.ox, py - t.oy)) return false;
    for (const e of w.edgesNear(px, py)) { const p = w.project(e, px, py); if (p.over < 1 && Math.abs(p.lat) < e.hw - (e === own ? .6 : 0)) return false; }
  } return true;
}

/** What the game needs from a scene, on the street or in a room. */
export interface Show { traffic: Traffic | null; free: { x: number; y: number; w: number; h: number } | null; room: Room | null; dress(look: Look): void; speak(who: Who | null): void; step(dt: number, night: number, still: boolean): void; close(): void }

/** Shows one scene: people on a pavement, a street that lives, and a camera that follows who speaks. */
export class Stage implements Show {
  readonly room = null; spot: Spot & { z: number }; traffic: Traffic; private want: Shot; private who: Who | null = null; private cut = 0; private t = 0; /** free part of the screen in shares of 1 */ free: { x: number; y: number; w: number; h: number } | null = null;
  constructor(private s: Scene3, readonly cast: CastLike, spot: Spot & { z: number }, readonly beat: Extract<Beat, { t: 'scene' }> | null, private members: CastMember[], look: Look, cars: number, people: number) {
    this.spot = spot; cast.studio?.(s.renderer); cast.set(members, spot, look); s.world.parked.keepClear(spot.x, spot.y, 12); this.traffic = new Traffic(s.world, 11); this.traffic.max = cars; this.traffic.people = people; this.traffic.mistakes = 0; this.traffic.step(1 / 30, this.eye(), true); this.want = cast.shot(members.length > 1 ? 'wide' : 'close', members[0]?.who as Who);
  }
  private eye() { const p = this.spot; return { pos: null, x: p.x, y: p.y, z: p.z, v: 0, h: p.h, len: 1, wid: 1, ind: 0 as const }; }
  dress(look: Look) { this.cast.set(this.members, this.spot, look); }
  /** A new speaker gets a new picture: a wide one first, then close ones, and a wide one again now and then. */
  speak(who: Who | null) {
    if (who === this.who && this.cut) return; this.who = who; const n = this.beat?.cast.length ?? 1, i = this.cut++; if (!who || !this.beat?.cast.some(c => c.who === who)) return;
    this.want = this.cast.shot(n < 2 ? (i % 3 ? 'close' : 'two') : i === 0 ? 'wide' : i % 4 === 3 ? 'two' : 'close', who);
  }
  step(dt: number, night: number, still: boolean) {
    this.t += dt; this.traffic.step(dt, this.eye()); this.cast.update(dt, this.who, night); const c = this.s.camera, a = this.want, k = still ? 0 : Math.sin(this.t * .22) * .12;
    const f = this.free, fov = f ? Math.min(75, 34 / f.h) : c.aspect < 1 ? 46 : 34; if (Math.abs(c.fov - fov) > .01) { c.fov = fov; c.updateProjectionMatrix(); }
    if (f) c.setViewOffset(1000, 1000, (.5 - f.x - f.w / 2) * 1000, (.5 - f.y - f.h / 2) * 1000, 1000, 1000); else if (c.view) c.clearViewOffset();
    this.s.p(a.eye[0] - Math.sin(this.spot.h) * k, a.eye[1] + Math.cos(this.spot.h) * k, a.eye[2] + k * .3, c.position); const t = this.s.p(a.aim[0], a.aim[1], a.aim[2]); c.up.set(0, 1, 0); c.lookAt(t);
  }
  close() { this.cast.clear(); this.s.world.parked.release(); }
}

const deg = Math.PI / 180;
/** Shows one scene in a room: the people of the beat and of the room, and three cameras that the model brings along. Without people it is a view to look around in. */
export class RoomStage implements Show {
  readonly traffic = null; free: Show['free'] = null; private want: RoomShot; private who: Who | null = null; private cut = 0; private t = 0; private hands = ''; private yaw = 0; private pitch = 0; private yawT = 0; private pitchT = 0; private zoom = 1; private zoomT = 1; private light: number; private all: CastMember[];
  constructor(private s: Scene3, readonly room: Room, private cast: CastLike | null, members: CastMember[], look: Look) {
    this.light = s.renderer.toneMappingExposure; const m = room.mark; this.want = this.shot('a'); room.cue = step => this.grip(step, false);
    // A full floor is for strong devices. The others see the people next to the talk.
    const most = room.tier === 'low' ? 14 : room.tier === 'medium' ? 24 : 99, near = (e: { x: number; y: number }) => Math.hypot(e.x - m.x, e.y - m.y), others = room.extras.length > most ? [...room.extras].sort((p, q) => near(p) - near(q)).slice(0, most) : room.extras;
    // A room can say where its people stand at the beginning, for example behind a desk.
    this.all = [...members.map(m => { const g = room.goes.find(q => q.step === 'start' && q.who === m.who); return g ? { ...m, ...this.local(g), pose: g.pose } : m; }), ...(cast ? others.map(e => ({ who: 'extra' as const, pose: e.pose, ...this.local(e), seed: e.seed })) : [])];
    if (cast) { cast.seats = true; cast.room = room.id; cast.studio?.(s.renderer); cast.set(this.all, m, look); this.soles(); }
  }
  private shot(n: string): RoomShot { return this.room.shots.get(n) ?? this.room.shots.get('a') ?? { eye: [0, 0, 1.6], aim: [1, 0, 1.4], fov: 50 }; }
  dress(look: Look) { this.cast?.set(this.all, this.room.mark, look); }
  /** The first picture is wide. Then the camera shows who speaks, and the whole room again now and then. */
  speak(who: Who | null) { if (!who || who === this.who && this.cut) return; this.who = who; const i = this.cut++; if (!this.hands) this.want = this.shot(i === 0 || i % 4 === 3 || who === 'system' ? 'a' : who === 'hero' ? 'b' : this.all[2]?.who === who && this.room.shots.has('third') ? 'third' : 'c'); }
  /** The player does something: the machine moves, and a close picture shows it when the room has one. */
  act(step: string) {
    const r = this.room, c = this.cast, goes = r.goes.filter(g => g.step === step); r.act(step); for (const who of ['hero', 'clerk'] as const) c?.stare?.(who, r.gazes.find(g => g.step === step && g.who === who)?.to ?? null);
    this.grip(step, goes.length > 0);
    for (const g of goes) { const q = this.local(g); c?.go?.(g.who, q.right, q.ahead, q.turn, g.pose); this.all = this.all.map(m => m.who === g.who ? { ...m, ...q, pose: g.pose } : m); } if (goes.length) this.soles();
    if (r.shots.has(step)) { this.hands = step; this.want = this.shot(step); }
  }
  /** A place of the room as the cast wants it: right, ahead and turn from the mark. */
  private local(p: { x: number; y: number; h: number }) { const m = this.room.mark, c = Math.cos(m.h), n = Math.sin(m.h), dx = p.x - m.x, dy = p.y - m.y; return { right: dx * n - dy * c, ahead: dx * c + dy * n, turn: (p.h - m.h) / deg }; }
  /** Dark spots under the feet of those who stand near. */
  private soles() { const m = this.room.mark, c = Math.cos(m.h), n = Math.sin(m.h); this.room.feet(this.all.filter(q => q.pose !== 'sit').slice(0, 8).map(q => ({ x: m.x + c * q.ahead + n * q.right, y: m.z, z: -(m.y + n * q.ahead - c * q.right) }))); }
  private held: Room['grips'] = [];
  /** Hands go where the step needs them, and back when the next step does not. */
  private grip(step: string, moved: boolean) {
    const c = this.cast, now = this.room.grips.filter(g => g.step === step); if (!now.length && !moved && step.startsWith((this.held[0]?.step ?? ' ').split('-')[0])) return;
    for (const g of this.held) if (!now.some(n => n.who === g.who && n.side === g.side)) c?.reach?.(g.who, g.side, null); for (const g of now) c?.reach?.(g.who, g.side, g); this.held = now;
  }
  /** The step is over, the next line picks the camera. */
  rest() { this.hands = ''; }
  /** Looking around with a finger, in the preview of a home. */
  orbit(dx: number, dy: number, zoom = 0) { this.yawT += dx * .004; this.pitchT = Math.max(-.7, Math.min(.6, this.pitchT + dy * .003)); this.zoomT = Math.max(.55, Math.min(1.35, this.zoomT * .92 ** zoom)); }
  step(dt: number, _night: number, still: boolean) {
    this.t += dt; this.room.step(dt); this.cast?.watch?.(this.want.eye); this.cast?.update(dt, this.who, 0); const c = this.s.camera, a = this.want, f = this.free, view = !this.cast, k = still ? 0 : Math.sin(this.t * .2) * (view ? .06 : .025), e = 1 - Math.exp(-dt * 9);
    this.yaw += (this.yawT - this.yaw) * e; this.pitch += (this.pitchT - this.pitch) * e; this.zoom += (this.zoomT - this.zoom) * e;
    // A narrow screen sees more above and below, so that the sides stay in the picture.
    const wide = f ? f.w / f.h * c.aspect : c.aspect, half = Math.tan(a.fov / 2 * deg) * this.zoom * Math.max(1, Math.min(1.75, 1.6 / wide)) / (f ? f.h : 1), fov = Math.min(100, 2 * Math.atan(half) / deg); if (Math.abs(c.fov - fov) > .01) { c.fov = fov; c.updateProjectionMatrix(); }
    if (f) c.setViewOffset(1000, 1000, (.5 - f.x - f.w / 2) * 1000, (.5 - f.y - f.h / 2) * 1000, 1000, 1000); else if (c.view) c.clearViewOffset();
    const dx = a.aim[0] - a.eye[0], dy = a.aim[1] - a.eye[1], d = Math.hypot(dx, dy), az = Math.atan2(dy, dx) + this.yaw + (view ? k : 0), el = Math.max(-1.2, Math.min(1.2, Math.atan2(a.aim[2] - a.eye[2], d) + this.pitch)), sx = -dy / d * k * (view ? 0 : 1), sy = dx / d * k * (view ? 0 : 1);
    c.position.set(a.eye[0] + sx, a.eye[2], -(a.eye[1] + sy)); c.up.set(0, 1, 0); c.lookAt(c.position.x + Math.cos(az) * Math.cos(el), c.position.y + Math.sin(el), c.position.z - Math.sin(az) * Math.cos(el)); this.room.before(c);
  }
  close() { this.cast?.clear(); if (this.cast) { this.cast.seats = false; this.cast.room = undefined; } this.room.close(); this.s.renderer.toneMappingExposure = this.light; if (this.s.camera.view) this.s.camera.clearViewOffset(); }
}
