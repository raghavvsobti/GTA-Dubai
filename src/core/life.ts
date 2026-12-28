/** Small scenes on the pavement: people who wait at a bus stop, people who come out of a shop with a bag, parents with a child. walkers.ts asks for one now and then and moves the people afterwards like all others. */
import { areaOf } from './areas';
import { SHOP } from './fronts';
import { hyp } from './hyp';
import { halfAt } from './tapers';
import type { Edge } from './types';
import type { Ped, Span } from './walkers';
import type { World } from './world';

/** What a scene needs from the pavements. Metres across are measured from the kerb. */
export interface Pavement { w: World; peds: Ped[]; span(e: Edge, sd: number, i: number): Span | null; room(e: Edge, sd: number, i: number): boolean; foot(e: Edge): boolean; taken(x: number, y: number, z: number): boolean; put(e: Edge, sd: number, s: number, off: number, dir: 1 | -1, more: Partial<Ped>): Ped }
interface Eye { x: number; y: number; h: number }
/** People who wait at one stop at most, and metres a shop front may lie behind the pavement. */
const WAIT = 3, DEEP = 3.2, /** nobody appears nearer than this in view, metres */ CLEAR = 45;
/** Out of sight, or far enough. */
const unseen = (x: number, y: number, p: Eye, start: boolean) => { const dx = x - p.x, dy = y - p.y, d = hyp(dx, dy); return d < 165 && d > 12 && (start || d > 95 || dx * Math.cos(p.h) + dy * Math.sin(p.h) < 0 && d > 20); };
/** The pavement beside a place: road, side, sample along it and metres from the kerb. */
function beside(P: Pavement, x: number, y: number, far: number): { e: Edge; sd: number; s: number; off: number } | null {
  let best: ReturnType<typeof beside> = null, d = far; for (const e of P.w.edgesNear(x, y)) { if (!P.foot(e)) continue; const p = P.w.project(e, x, y), off = Math.abs(p.lat) - e.hw; if (p.over > .1 || off < -.5 || off > d) continue; d = off; best = { e, sd: Math.sign(p.lat) || 1, s: p.s, off }; } return best;
}
/** One to three people at a bus stop, beside the shelter, with an eye on the road. */
export function busStop(P: Pavement, p: Eye, start: boolean, r: () => number): boolean {
  const l: { x: number; y: number; h: number }[] = []; for (const t of P.w.tiles.values()) for (const b of t.bus) { const x = t.ox + b.x, y = t.oy + b.y; if (unseen(x, y, p, start)) l.push({ x, y, h: b.h }); } if (!l.length) return false;
  const b = l[Math.floor(r() * l.length)], n = P.peds.filter(q => q.still > 1e8 && hyp(q.x - b.x, q.y - b.y) < 8).length, c = Math.cos(b.h), k = Math.sin(b.h); let done = 0; if (n >= WAIT) return false;
  for (const o of [2.7, -2.7, 3.5, -3.5, 4.4, -4.4]) {
    if (n + done >= WAIT || done && r() < .45) break; const x = b.x + c * o, y = b.y + k * o; let e: Edge | null = null, s = 0, lat = 0, d = 9; for (const f of P.w.edgesNear(x, y)) { if (f.cls > 7) continue; const q = P.w.project(f, x, y), g = Math.abs(q.lat) - halfAt(f, q.s, q.lat); if (q.over < .1 && g > .3 && g < d) { d = g; e = f; s = q.s; lat = q.lat; } }
    if (!e) continue; const g = P.w.at(e, 1, s, lat); if (hyp(g.x - x, g.y - y) > .5 || P.taken(g.x, g.y, g.z) || P.peds.some(q => hyp(q.x - g.x, q.y - g.y) < .75)) continue;
    const u = r(), road = g.h + Math.sign(lat) * Math.PI / 2, near = P.peds.find(q => q.still > 1e8 && !q.seat && hyp(q.x - g.x, q.y - g.y) < 1.5 && q.clip !== 'talk' && q.clip !== 'listen'), chat = near && r() < .6; /* not in a row: each a little further back, and some turn to each other */ const q = P.put(e, Math.sign(lat), s, d + (r() - .35) * .5, 1, { still: 1e9, clip: chat ? 'listen' : u < .38 ? 'text' : u < .7 ? 'look' : 'stand', bag: r() < .25, h: road + (o > 0 ? 1 : -1) * (r() * 1.1 - .2) }); if (chat && near) { const h = Math.atan2(q.y - near.y, q.x - near.x), k = r() * 1e3; near.clip = 'talk'; near.h = h + .35; q.h = h + Math.PI - .3; near.next = q.next = k; } done++;
  } return done > 0;
}
/** Somebody comes out of a shop with a bag. */
export function shopDoor(P: Pavement, p: Eye, start: boolean, r: () => number): boolean {
  for (let k = 0; k < 4; k++) {
    const T = [...P.w.tiles.values()].filter(t => t.fronts?.list.length && Math.max(Math.abs(t.ox + 500 - p.x), Math.abs(t.oy + 500 - p.y)) < 650); if (!T.length) return false; const t = T[Math.floor(r() * T.length)], L = t.fronts!.list, f = L[Math.floor(r() * L.length)], x = t.ox + f.x, y = t.oy + f.y, d = hyp(x - p.x, y - p.y); if (f.type !== SHOP || f.guess || d > 165 || d < CLEAR && !start) continue;
    const at = beside(P, x, y, 9); if (!at) continue; const i = Math.round(at.s), c = P.span(at.e, at.sd, i); if (!c || at.off - c.b > DEEP || !P.room(at.e, at.sd, i) || P.peds.some(q => hyp(q.x - x, q.y - y) < 3)) continue;
    const g = P.w.at(at.e, 1, i, at.sd * at.off); P.put(at.e, at.sd, i, c.b, r() < .5 ? 1 : -1, { bag: true, h: g.h + at.sd * Math.PI / 2, want: (c.a + c.b) / 2, think: .6 }); return true;
  } return false;
}
/** A child of about ten with one or two grown-ups. No car ever knocks them over, see knock.ts. */
export function family(P: Pavement, p: Eye, start: boolean, r: () => number): boolean {
  let at: ReturnType<typeof beside> = null, c: Span | null = null; for (let k = 0; k < 5 && !at; k++) { const a = r() * Math.PI * 2, d = 25 + r() * 135, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; if (!unseen(x, y, p, start)) continue; at = beside(P, x, y, 14); c = at && P.span(at.e, at.sd, Math.round(at.s)); if (at && (!c || c.b - c.a < 1.5 || !P.room(at.e, at.sd, Math.round(at.s)))) at = null; } if (!at || !c) return false;
  const { e, sd } = at, i = Math.round(at.s), dir = r() < .5 ? 1 : -1, right = dir * sd, two = r() < .5, off = right > 0 ? c.b - .05 : c.a + .05, v = .85 + r() * .15, g = P.w.at(e, 1, i, sd * (e.hw + off)); if (P.peds.some(q => hyp(q.x - g.x, q.y - g.y) < 3)) return false;
  const one = P.put(e, sd, i, off, dir, { n: two ? 2 : 1, kin: true, v }); one.now = v; P.put(e, sd, i, Math.min(c.b, Math.max(c.a, off - right * .62)), dir, { mate: one, slot: 1, kid: true, kin: true, bag: false }); if (two) P.put(e, sd, i, Math.min(c.b, Math.max(c.a, off - right * 1.24)), dir, { mate: one, slot: 2, kin: true, bag: r() < .3 }); return true;
}
/** One of the scenes, or none. kids = there are figures of children. */
export function scene(P: Pavement, p: Eye, start: boolean, kids: boolean, r: () => number): boolean {
  /* never more than a part of the street */ let bags = 0, kin = 0, still = 0; for (const q of P.peds) { if (q.bag) bags++; if (q.kin) kin++; if (q.still > 1e8) still++; } const n = P.peds.length + 8, u = r();
  const homes = areaOf(p.x, p.y) === 'old'; return u < (homes ? .3 : .4) ? still < n * .25 && busStop(P, p, start, r) : u < (homes ? .55 : .7) ? bags < n * .28 && shopDoor(P, p, start, r) : kids && kin < n * (homes ? .26 : .14) && family(P, p, start, r);
}
