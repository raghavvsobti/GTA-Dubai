/** The fists of the player, laid over the walk: the spine turns first, then the chest, then the arm goes out and comes back. The blow itself is a rule, see game/gang/fists.ts. */
import * as THREE from 'three';
import type { Brawl } from '../../game/gang/brawl';
import { BLOWS, type Move } from '../../game/gang/fists';
import type { FootFigure } from '../foot/figure';
import { ARMS, isThrown, type ArmId } from '../../game/gang/arms';
import type { Guns } from '../../game/gang/guns';
import { basis, type Hold, HOLDS, restHand } from './hold';

const Q = new THREE.Quaternion(), P = new THREE.Quaternion(), W = new THREE.Quaternion(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), E = new THREE.Vector3(), H = new THREE.Vector3(), L = new THREE.Vector3(), S = new THREE.Vector3(), T = new THREE.Vector3(), F_ = new THREE.Vector3(), U_ = new THREE.Vector3(), O = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const soft = (u: number) => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); };
/** How far a blow is out at t seconds: a little back first, fast out, a moment there, softly home. -.3 to 1. */
export function out(m: Move, t: number): number { const b = BLOWS[m]; if (t <= 0 || t >= b.t) return 0; const u = t / b.at; if (u < .4) return -.3 * soft(u / .4); if (u < 1) return -.3 + 1.3 * ((u - .4) / .6) ** 1.5; const r = (t - b.at) / (b.t - b.at); return 1 - soft((r - .12) / .88); }
/** Turn of the body to the left at full reach, radians. */ const TWIST: Record<Move, number> = { jab: -.42, cross: .72, hook: -.95, kick: .3 };
/** Fists before the chin, from the middle of the shoulders: ahead, up, to the left. */ const REST = { L: [.31, .03, .11], R: [.24, 0, -.1] } as const;
const FINGERS = ['index1', 'index2', 'index3', 'rest1', 'rest2', 'rest3', 'thumb2', 'thumb3'] as const, CURL = [1.35, 1.55, 1, 1.45, 1.6, 1, .55, .7] as const;

const G0 = new THREE.Quaternion(), G1 = new THREE.Quaternion(), G2 = new THREE.Quaternion(), HQ = new THREE.Quaternion(), IQ = new THREE.Quaternion(), T1 = new THREE.Quaternion(), O1 = new THREE.Vector3(), O2 = new THREE.Vector3(), N1 = new THREE.Vector3(), N2 = new THREE.Vector3(), FI = new THREE.Vector3(), PA = new THREE.Vector3(), LO = new THREE.Vector3();
/** Middle of the palm from the wrist: along the fingers, out of the palm. */ export const PALM = [.082, .026] as const, PALM_L = [.078, .034] as const;
const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v, angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), bump = (u: number, a: number, b: number, c: number, d: number) => soft((u - a) / (b - a)) * (1 - soft((u - c) / (d - c)));
/** Fingers along the frame, not at the trigger; and on it. */ const ALONG = [.10, .16, .10] as const, FIRE = [.42, .92, .45] as const;

export class Punches {
  private n = -1; private t = 0; private up = 0; private fist = 0; private lean = 0; private of: FootFigure | null = null; private was: [THREE.Object3D, THREE.Quaternion][] = []; private rest = { L: new THREE.Quaternion(), R: new THREE.Quaternion() };
  /** how far the arm is up, 0 to 1 */ gun = 0; private yaw = 0; private pitch = 0; private shots = 0; private jolt = 0; /** seconds since the last shot or throw */ private since = 9; private has: ArmId = 'fists'; /** 0 to 1 while a thing comes into the hand */ private draw = 1; private run = 0; private held = false; /** the right arm as it hangs in a stand */ private hang = new THREE.Quaternion();
  /** where the thing in the hand is now, how it is turned, and where its loose part is */ readonly at = new THREE.Vector3(); readonly turned = new THREE.Quaternion(); readonly loose = new THREE.Vector3(); shown = false; hasLoose = false;
  private turn(o: THREE.Object3D | undefined, axis: THREE.Vector3, a: number) { if (o && a) o.quaternion.premultiply(Q.setFromAxisAngle(axis, a)); }
  /** Learns the hands of this figure. */
  ready(F: FootFigure) { if (this.of === F) return; this.of = F; this.was = []; const bone = F.bones, body = F.f.p.body; for (const s of ['L', 'R'] as const) { for (const k of ['hand', 'twist', ...FINGERS]) { const o = bone[k + s]; if (o) this.was.push([o, o.quaternion.clone()]); } restHand(body, s, this.rest[s]).invert(); } }
  /** Where the middle of a palm is in the picture. */
  palm(F: FootFigure, side: 'L' | 'R', o: THREE.Vector3) { const h = F.bones['hand' + side], tall = F.f.p.tall ?? 1, q = side === 'L' ? PALM_L : PALM; h.updateWorldMatrix(true, false); h.getWorldQuaternion(HQ).multiply(T1.copy(this.rest[side]).invert()); h.getWorldPosition(o); return o.addScaledVector(FI.set(1, 0, 0).applyQuaternion(HQ), q[0] * tall).addScaledVector(PA.set(0, 1, 0).applyQuaternion(HQ), q[1] * tall); }
  /** One picture, after the walk has set all bones. */
  pose(F: FootFigure, b: Brawl, p: { x: number; y: number; z: number; h: number; v?: number }, dt: number, place: (x: number, y: number, z: number, o: THREE.Vector3) => void, arm: ArmId = 'fists', aim: { yaw: number; pitch: number } | null = null, guns: Guns | null = null) {
    if (arm === 'bat') aim = null; /* a bat has no sight */
    const f = b.fists, bone = F.bones, m = f.move, root = F.f.root; this.ready(F);
    if (f.n !== this.n) { this.n = f.n; this.t = 0; } else if (m && f.held <= 0) this.t = Math.max(f.t, Math.min(f.t + 1 / 30, this.t + dt));
    const ready = !!m || f.guard || !!b.aim, want = m || f.guard ? 1 : 0; this.up += (want - this.up) * (1 - Math.exp(-dt * (want ? 22 : 5))); this.fist += ((ready ? 1 : 0) - this.fist) * (1 - Math.exp(-dt * (ready ? 18 : 3))); this.lean += (b.shaken - this.lean) * (1 - Math.exp(-dt * 24)); const held = arm !== 'fists', club = arm === 'bat', thrown = isThrown(arm), hold = HOLDS[arm]; if (arm !== this.has) { this.has = arm; this.draw = 0; this.since = 9; } this.draw = Math.min(1, this.draw + dt / .28);
    this.gun += ((aim ? 1 : 0) - this.gun) * (1 - Math.exp(-dt * (aim ? 16 : 7))); if (this.gun < .004) this.gun = 0; if (aim) { this.yaw = aim.yaw; this.pitch = aim.pitch; } this.since += dt; if (guns && guns.arms.n !== this.shots) { this.shots = guns.arms.n; this.jolt = 1; this.since = 0; } this.jolt *= Math.exp(-dt * 13); const v = p.v ?? 0; this.run += (soft((v - 2.4) / 1.2) - this.run) * (1 - Math.exp(-dt * 7)); F.busy = held || ready || this.up > .02; F.firm = !!aim || ready; this.shown = this.hasLoose = false;
    if (!held && !this.gun && this.up < .004 && this.fist < .004 && this.lean < .004) { if (this.up || this.fist || this.held) { this.up = this.fist = 0; this.held = false; for (const [o, q] of this.was) o.quaternion.copy(q); } return; } this.held = held;
    const t = this.t, e0 = m ? out(m, t + .04) : 0, e1 = m ? out(m, t + .018) : 0, e = m ? out(m, t) : 0, w = m ? club && m !== 'kick' ? 1.05 : TWIST[m] : 0, k = this.up, G = held ? soft(this.gun) : 0, long = !!hold?.butt, J = this.jolt;
    // A new load: 0 to 1 through it.
    const all = ARMS[arm].reload, left = guns ? guns.arms.loading : -1, u = hold && all && left >= 0 ? clamp(1 - left / all, 0, 1) : -1, load = u < 0 ? 0 : bump(u, 0, .16, .86, 1), busy = Math.max(G, load);
    // The spine leads, the chest follows, the head stays with the other one.
    this.turn(bone.spine, Y, w * .34 * e0); this.turn(bone.mid, Y, w * .33 * e0); this.turn(bone.chest, Y, w * .33 * e1); this.turn(bone.neck, Y, -w * .45 * e1); this.turn(bone.head, Y, -w * .45 * e1); this.turn(bone.spine, X, .07 * k + (m && m !== 'kick' ? .1 * Math.max(0, e0) : 0)); this.turn(bone.neck, X, .06 * k); this.turn(bone.mid, X, -.2 * this.lean); this.turn(bone.neck, X, -.22 * this.lean); this.turn(bone.head, X, -.16 * this.lean); this.turn(bone.mid, Y, .16 * this.lean);
    if (G || load) { /* the body turns to where he aims; with a stock the left shoulder goes ahead, and the cheek comes down to it */
      const off = clamp(angle(this.yaw - p.h), -1, 1) * G, side = (long ? -.60 : thrown ? -.5 * (1 - soft(this.since / .16)) : -.08) * G, push = J * (long ? hold!.back * 2.2 : .05), up = this.pitch * G; for (const [n, a] of [['spine', .3], ['mid', .35], ['chest', .35]] as const) { this.turn(bone[n], Y, (off + side - push) * a); this.turn(bone[n], X, -up * a * .6 - push * .5 * a + (long ? .05 : .02) * G); }
      this.turn(bone.neck, Y, -(side - push) * .45 - (long ? .10 * G : 0)); this.turn(bone.head, Y, -(side - push) * .5 - (long ? .08 * G : 0)); this.turn(bone.neck, X, -up * .2 + (long ? .16 : .06) * G); this.turn(bone.head, X, -up * .25 + (long ? .06 : 0) * G + load * .16); if (long) { this.turn(bone.head, Z, .20 * G); this.turn(bone.neck, Z, .06 * G); this.turn(bone.clavR, Z, -.10 * G); }
    }
    if (m === 'kick') this.kick(bone, t, e);
    root.updateWorldMatrix(true, true); bone.armL.getWorldPosition(A); bone.armR.getWorldPosition(B); S.copy(A).add(B).multiplyScalar(.5); const c = Math.cos(p.h), s = Math.sin(p.h), tall = F.f.p.tall ?? 1, at = (fw: number, u: number, l: number, o: THREE.Vector3) => o.set(S.x + (c * fw - s * l) * tall, S.y + u * tall, S.z - (s * fw + c * l) * tall);
    if (m && m !== 'kick' && b.aim) place(b.aim.x, b.aim.y, b.aim.z + 1.4, T); else at(.8, .02, 0, T);
    if (hold) { this.firearm(F, hold, long, G, load, u, busy, at, tall, c, s); if (!k) return; }
    for (const side of ['L', 'R'] as const) {
      if (hold && (side === 'R' || long || busy > .02)) continue; const [rf, ru, rl] = REST[side], i = side === 'L' ? 1 : -1; at(rf + (f.guard ? .02 : 0), ru + (f.guard ? .05 : 0), rl * (f.guard ? .75 : 1), H); let wide = .5, kk = k; const own = held && side === 'R';
      if (own && !m && club) { /* it lies on the shoulder */ at(.215 + .02 * this.run, -.20, -.175, H); kk = 1; wide = .55; } else if (own && !m) { /* the fore-arm up, so that it stands; then back over the shoulder and out */ const z = this.since, go = soft(z / .11) * (1 - soft((z - .16) / .3)); at(.25, -.33 + .02 * this.run, -.215, H); at(-.04, .20, -.27, N1); H.lerp(N1, G); at(.52, .13, -.10, N1); H.lerp(N1, go); kk = 1; wide = .6 + G; } else if (held && thrown && G && side === 'L') { at(.40, .02, .12, H); kk = Math.max(k, G * .8 * (1 - soft(this.since / .3))); }
      if (m && m !== 'kick' && (club ? 'R' : BLOWS[m].side) === side) { if (e < 0) { L.set(-(c * .3 - s * i * .22), -.06, s * .3 + c * i * -.22).multiplyScalar(-e); H.add(L); wide = club || m === 'hook' ? 1.5 : .8; } else { H.lerp(T, e); /* a hook comes round from the side */ const arc = Math.sin(e * Math.PI) * (club ? .42 : m === 'hook' ? .34 : .06); H.x += -s * i * arc; H.z += -c * i * arc; wide = m === 'hook' ? 2.4 : .7; } }
      this.arm(bone, side, H, kk * (own ? soft(this.draw) * .4 + .6 : 1), wide, c, s); const q = own ? 1 : this.fist * (m || f.guard ? 1 : .8), hand = bone['hand' + side], tw = bone['twist' + side];
      if (own) { /* the thumb goes where the thing goes */ this.stick(club, m && m !== 'kick' ? e : null, c, s, G, N1); PA.set(s * -i, 0, c * -i); /* the palm looks in */ if (!club) PA.set(-s, .1, -c); FI.crossVectors(PA, N1); PA.crossVectors(N1, FI); this.wrist(bone, side, FI, PA, 1); this.close(bone, side, 1, null, arm === 'halwa' ? .55 : arm === 'shamal' ? .82 : 1); hand.getWorldPosition(this.at); this.at.addScaledVector(FI.normalize(), PALM[0] * tall).addScaledVector(PA.normalize(), (thrown ? .040 : PALM[1]) * tall); if (club) basis(N1, PA, this.turned); else basis(N2.crossVectors(N1, PA).negate(), N1, this.turned); /* it has left the hand; the next one comes from the belt */ this.shown = !(thrown && this.since > .09 && this.since < .5); continue; }
      hand?.quaternion.slerp(P.identity(), kk * .9); tw?.quaternion.slerp(P.identity(), kk * .6); this.close(bone, side, q, null, 1);
    }
  }
  /** Knee up, foot out, back again; the trunk leans away and the arms keep the balance. */
  kick(bone: Record<string, THREE.Object3D>, t: number, e: number) { const u = Math.min(1, t / BLOWS.kick.at), rise = Math.sin(u * Math.PI), knee = rise * 1.7, lift = Math.max(0, e) * 1.42 + rise * .7, o = Math.max(0, e); this.turn(bone.legR, X, -Math.min(1.62, lift)); if (bone.shinR) bone.shinR.quaternion.slerp(P.identity(), o).premultiply(Q.setFromAxisAngle(X, knee * (1 - o))); this.turn(bone.footR, X, -.35 * o); this.turn(bone.mid, X, -.3 * o); this.turn(bone.chest, Y, .25 * o); this.turn(bone.neck, X, .2 * o); }
  /** Which way a bat or a bottle stands. e = how far a blow is out. */
  private stick(club: boolean, e: number | null, c: number, s: number, G: number, o: THREE.Vector3) {
    if (!club) { o.set(-c * .5 * G + c * .12, 1, s * .5 * G - s * .12).normalize(); return; } /* on the shoulder; a blow brings it round from behind on his right */
    const u = e === null ? 0 : clamp((e + .3) / 1.3, 0, 1), back = e === null ? 0 : Math.max(0, -e / .3), way = Math.PI * (1 + .06) + (Math.PI * 1.12) * u, up = e === null ? .98 : (.98 - .25 * back) * (1 - u) + .06 * u, x = Math.cos(way) * Math.cos(up), l = Math.sin(way) * Math.cos(up); o.set(c * x - s * l, Math.sin(up), -(s * x + c * l));
  }
  /** Both hands at a gun: first where it has to be, then the arms, then the gun lies as the right hand really holds it. */
  private firearm(F: FootFigure, h: Hold, long: boolean, G: number, load: number, u: number, busy: number, at: (fw: number, u: number, l: number, o: THREE.Vector3) => THREE.Vector3, tall: number, c: number, s: number) {
    const bone = F.bones, J = this.jolt, carry = long ? 1 : 0, dir = (fw: number, up: number, l: number, o: THREE.Vector3) => o.set(c * fw - s * l, up, -(s * fw + c * l));
    // Aimed: the line over the sights goes where he looks. A shot pushes it back and up.
    const pit = this.pitch + J * h.rise, cp = Math.cos(pit), sp = Math.sin(pit), cy = Math.cos(this.yaw), sy = Math.sin(this.yaw); F_.set(cy * cp, sp, -sy * cp); U_.set(-cy * sp, cp, sy * sp); basis(F_, U_, G0);
    if (long) { const [bx, by] = h.butt!; bone.armR.getWorldPosition(O1); O1.addScaledVector(F_, .040 * tall).addScaledVector(U_, .040 * tall); N1.crossVectors(F_, U_); O1.addScaledVector(N1, -.052 * tall); O1.addScaledVector(F_, -bx).addScaledVector(U_, -by); }
    else { F.eye(O1); N1.crossVectors(F_, U_); /* as far out as both arms reach with bent elbows */ O1.addScaledVector(F_, .40 * tall).addScaledVector(U_, -(h.sight + .042) * tall).addScaledVector(N1, .012); }
    O1.addScaledVector(F_, -J * h.back);
    // Carried: a long one lies before the body in both hands, the barrel down to the left; in a run up to the left.
    if (long) { const r = this.run, bob = .012 * Math.sin(F.phase * Math.PI * 4) * r; dir(.36, -.62, .60, N1); dir(.52, .66, .40, N2); basis(N1, N2, G1); dir(.22, .72, .60, N1); dir(-.10, .52, -.78, N2); basis(N1, N2, G2); G1.slerp(G2, r); at(.205 + .015 * r, -.235 - .055 * r + bob, -.135 + .01 * r, O2); }
    // Loading: before the chest, turned so that the open side looks at the left hand.
    let bring = 0; if (load) { const f = load / (load + G * (1 - load) + 1e-6) * (long ? .8 : .9); dir(.80, long ? .34 : .52, .30, N1); dir(-.30, .80, long ? .34 : .46, N2); basis(N1, N2, G2); at(long ? .20 : .30, long ? -.15 : -.13, long ? -.12 : -.045, N1); bring = f; if (long && !G) { O1.copy(O2); G0.copy(G1); } O1.lerp(N1, bring); G0.slerp(G2, bring); }
    const k = Math.max(busy, carry); if (long) { const g = Math.max(G, load); O1.lerp(O2, 1 - g); G1.slerp(G0, g); G0.copy(G1); }
    F_.set(1, 0, 0).applyQuaternion(G0); U_.set(0, 1, 0).applyQuaternion(G0); O.set(0, 0, 1).applyQuaternion(G0); /* O = to the right of the gun */
    // Right hand: fingers round the grip, the palm looks to the left of the gun.
    const cs = Math.cos(h.slope), sn = Math.sin(h.slope); FI.copy(F_).multiplyScalar(cs).addScaledVector(U_, -sn); PA.copy(O).negate(); H.copy(O1).addScaledVector(F_, h.grip[0]).addScaledVector(U_, h.grip[1]).addScaledVector(O, h.grip[2]).addScaledVector(FI, -PALM[0] * tall).addScaledVector(PA, -PALM[1] * tall);
    const kr = k * (carry ? .35 + .65 * soft(this.draw) : 1); if (kr > .002) { this.arm(bone, 'R', H, kr, long ? .75 - .35 * (1 - G) : .55, c, s); this.wrist(bone, 'R', FI, PA, kr); }
    /* a small one hangs in the hand, the arm a little bent */ if (!carry && kr < 1) { L.copy(bone.handR.position).normalize(); P.setFromAxisAngle(L.cross(Z).normalize(), .16 + .34 * this.run); /* it swings less than the empty one */ if (F.standing) this.hang.copy(bone.armR.quaternion); else if (this.hang.w < 1) bone.armR.quaternion.slerp(this.hang, .72 * this.run * (1 - kr)); this.turn(bone.armR, X, (.13 + .03 * this.run) * (1 - kr)); bone.foreR.quaternion.slerp(P, .85 * (1 - kr)); bone.armR.updateWorldMatrix(false, true); }
    // What the hand really holds. Carried, the wrist lets the barrel hang: it never lies level before other people.
    const hand = bone.handR; hand.getWorldQuaternion(HQ); T1.copy(this.rest.R).invert(); /* rest hand → axes */
    if (!carry && kr < 1) { G1.copy(HQ).multiply(T1); FI.set(cs, 0, sn).applyQuaternion(G1); const over = Math.max(0, FI.y + .40) * (1 - kr); if (over) { L.set(FI.z, 0, -FI.x).normalize(); HQ.premultiply(Q.setFromAxisAngle(L, Math.min(.65, over * 1.15))); hand.quaternion.copy(hand.parent!.getWorldQuaternion(P).invert().multiply(HQ)); hand.updateWorldMatrix(false, true); } }
    G1.copy(HQ).multiply(T1); /* x = fingers, y = palm, z = thumb */ FI.set(1, 0, 0).applyQuaternion(G1); PA.set(0, 1, 0).applyQuaternion(G1); L.set(0, 0, 1).applyQuaternion(G1); F_.copy(FI).multiplyScalar(cs).addScaledVector(L, sn); U_.copy(L).multiplyScalar(cs).addScaledVector(FI, -sn); basis(F_, U_, this.turned); O.set(0, 0, 1).applyQuaternion(this.turned); F_.set(1, 0, 0).applyQuaternion(this.turned); U_.set(0, 1, 0).applyQuaternion(this.turned);
    hand.getWorldPosition(this.at); this.at.addScaledVector(FI, PALM[0] * tall).addScaledVector(PA, PALM[1] * tall).addScaledVector(F_, -h.grip[0]).addScaledVector(U_, -h.grip[1]).addScaledVector(O, -h.grip[2]); this.shown = true;
    this.close(bone, 'R', 1, G > .6 && load < .05 ? FIRE : ALONG, J > .5 ? 1.12 : 1);
    // Left hand: under the gun or round the other fist; for a new load down to the belt and back.
    const kl = k * (carry ? .35 + .65 * soft(this.draw) : 1), pump = h.pump ? -.075 * Math.max(bump(this.since, .22, .36, .40, .56), u > 0 ? bump(u, .84, .89, .90, .95) : 0) * (this.since < .7 && G > .3 || u > .8 ? 1 : 0) : 0; if (h.pump) { this.loose.set(h.pump + pump, 0, 0); this.hasLoose = true; }
    if (kl > .01 && h.fore) {
      const q = h.fore, y = this.y; y.copy(this.at).addScaledVector(F_, q.at[0] + pump).addScaledVector(U_, q.at[1]).addScaledVector(O, q.at[2]); FI.copy(F_).multiplyScalar(q.fingers[0]).addScaledVector(U_, q.fingers[1]).addScaledVector(O, q.fingers[2]).normalize(); PA.copy(F_).multiplyScalar(q.palm[0]).addScaledVector(U_, q.palm[1]).addScaledVector(O, q.palm[2]); PA.addScaledVector(FI, -PA.dot(FI)).normalize(); let curl = q.curl;
      if (u >= 0) { /* to the load, down to the belt, up with a new one; shells go in one after the other */ const n = h.pump ? 3 : 1, w = h.pump ? u / .82 : u, v = w >= 1 ? 1 : w * n % 1, go = h.pump ? (w < 1 ? 1 : 0) * soft(u / .1) * (1 - soft((u - .76) / .06)) : bump(u, .02, .14, .80, .92), belt = h.pump ? 1 - bump(v, .35, .62, .80, 1) : bump(v, .22, .40, .46, .62); 
        N1.copy(this.at).addScaledVector(F_, h.load[0]).addScaledVector(U_, h.load[1] - (h.mag ? .035 : .02)).addScaledVector(O, h.load[2] - .01); bone.hips.getWorldPosition(N2); dir(.115, .10, .175, L); N2.addScaledVector(L, tall); N1.lerp(N2, belt); y.lerp(N1, go); dir(.35, .10, -.9, N1); dir(.1, .85, -.4, N2); N1.lerp(L.set(0, -1, 0), belt * .8); N2.lerp(dir(0, 0, -1, L), belt * .8); FI.lerp(N1, go).normalize(); PA.lerp(N2, go); PA.addScaledVector(FI, -PA.dot(FI)).normalize(); curl = curl + (.75 - curl) * go;
        if (h.mag) { const inHand = v > .14 && v < .74 && !(v > .30 && v < .44); if (inHand) { LO.copy(y).sub(this.at); this.loose.set(LO.dot(F_), LO.dot(U_) + .03, LO.dot(O)); this.hasLoose = true; } } }
      y.addScaledVector(FI, -PALM_L[0] * tall).addScaledVector(PA, -PALM_L[1] * tall); { /* short arms take it nearer to the body */ bone.armL.getWorldPosition(A); const most = (bone.foreL.position.length() + bone.handL.position.length() + (bone.twistL && bone.handL.parent === bone.twistL ? bone.twistL.position.length() : 0)) * tall * .965, far = A.distanceTo(y); if (long && far > most) y.addScaledVector(F_, -Math.min(.105, (far - most) * 1.25)); } this.arm(bone, 'L', y, kl, long ? .25 : .4, c, s); this.wrist(bone, 'L', FI, PA, kl); this.close(bone, 'L', kl, null, curl);
    }
    /* a magazine that sits in the gun */ if (h.mag && !this.hasLoose && !(u > .14 && u < .74)) { this.loose.set(h.mag[0], h.mag[1], h.mag[2]); this.hasLoose = true; }
  }
  private y = new THREE.Vector3();
  /** Turns a hand so that its fingers and its palm look where they should; the fore-arm takes a part of the roll. */
  wrist(bone: Record<string, THREE.Object3D>, side: 'L' | 'R', fingers: THREE.Vector3, palm: THREE.Vector3, k: number) {
    const h = bone['hand' + side], t = bone['twist' + side]; if (!h) return; basis(fingers, palm, HQ).multiply(this.rest[side]); if (!t) { h.parent!.getWorldQuaternion(IQ).invert(); h.quaternion.slerp(IQ.multiply(HQ), k); return; }
    t.parent!.getWorldQuaternion(IQ).invert(); T1.copy(IQ).multiply(HQ); const ax = A.copy(h.position).normalize(), p = ax.x * T1.x + ax.y * T1.y + ax.z * T1.z, roll = angle(2 * Math.atan2(p, T1.w)); t.quaternion.slerp(P.setFromAxisAngle(ax, roll * .6), k); P.copy(t.quaternion).invert().multiply(T1); h.quaternion.slerp(P, k); t.updateWorldMatrix(false, true);
  }
  /** Closes a hand. first = the first finger, if it does something else; much = how far, 1 = a fist. */
  close(bone: Record<string, THREE.Object3D>, side: 'L' | 'R', k: number, first: readonly [number, number, number] | null, much: number) { const i = side === 'L' ? 1 : -1; for (let j = 0; j < FINGERS.length; j++) { const o = bone[FINGERS[j] + side]; if (o) o.quaternion.slerp(P.setFromAxisAngle(Z, -i * (first && j < 3 ? first[j] : CURL[j] * much)), k); } }
  /** Shoulder and elbow reach for a point, the elbow hangs down and out. */
  arm(bone: Record<string, THREE.Object3D>, side: 'L' | 'R', to: THREE.Vector3, k: number, wide: number, c: number, s: number) {
    const a = bone['arm' + side], f = bone['fore' + side], h = bone['hand' + side]; if (!a || !f || !h) return; const i = side === 'L' ? 1 : -1; a.getWorldPosition(A); f.getWorldPosition(B); h.getWorldPosition(C); D.copy(C).lerp(to, k); const l1 = A.distanceTo(B), l2 = B.distanceTo(C); E.copy(D).sub(A); let d = E.length() || 1; E.divideScalar(d); d = Math.max(Math.abs(l1 - l2) + .02, Math.min(d, (l1 + l2) * .985)); D.copy(A).addScaledVector(E, d);
    L.set(-s * i * wide - c * .15, -1, -c * i * wide + s * .15); L.addScaledVector(E, -L.dot(E)).normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), r = Math.sqrt(Math.max(0, l1 * l1 - x * x)); L.multiplyScalar(r).addScaledVector(E, x).add(A); /* the elbow; how much of it is the walk */ if (k < 1) L.lerp(B, (1 - k) * .6);
    this.aim(a, B.sub(A).normalize(), L.sub(A).normalize()); a.updateWorldMatrix(false, true); f.getWorldPosition(B); h.getWorldPosition(C); this.aim(f, C.sub(B).normalize(), E.copy(D).sub(B).normalize()); f.updateWorldMatrix(false, true);
  }
  private aim(o: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) { Q.setFromUnitVectors(from, to); o.parent!.getWorldQuaternion(P); W.copy(P).multiply(o.quaternion).premultiply(Q); o.quaternion.copy(P.invert().multiply(W)); }
}
