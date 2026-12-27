import rulesFile from '../../data/rules/uae-dubai.v1.json';
import { laneCentre, type World } from './world';

/** One portal over one direction. x and y are its middle, h the travel direction. Each edge row is edge, direction, metres along the travel direction. */
export interface Gantry { gate: string; x: number; y: number; h: number; edges: [edge: number, dir: 1 | -1, s: number][] }
/** Roadside board before a gate. ahead is metres to the gantry, 0 = last exit before the gate. */
export interface Notice { edge: number; dir: 1 | -1; s: number; ahead: number }
/** Row of "salik" in manifest.json. edges is every road under one of the gantries. */
export interface Gate { name: string; x: number; y: number; h: number; edges: number[]; approximate: boolean; gantries: Omit<Gantry, 'gate'>[]; boards: Notice[] }

const S = (rulesFile as unknown as { salik: { tariff: { peak: { price: number; hours: string[] }; off_peak: { price: number }; free_hours: string[]; single_charge_pairs: { gates: string[]; same_direction_within_minutes: number }[] } } }).salik.tariff;
const inside = (h: number, l: string[]) => l.some(q => { const [a, b] = q.split('-').map(t => { const [x, y] = t.split(':').map(Number); return x + y / 60; }); return h >= a && h < b; });
/** Price of one pass in AED on a working day. The game has no calendar, so the Sunday price is not used. */
export const tollPrice = (hour: number) => { const h = (hour % 24 + 24) % 24; return inside(h, S.free_hours) ? 0 : inside(h, S.peak.hours) ? S.peak.price : S.off_peak.price; };
/** Seconds in which a pass under the second gate of a pair is free, 0 when the two gates are no pair. */
export const pairTime = (a: string, b: string) => a === b ? 0 : (S.single_charge_pairs.find(q => q.gates.includes(a) && q.gates.includes(b))?.same_direction_within_minutes ?? 0) * 60;

/** Where a portal stands. lat is metres to the right of the middle of the gantry, z is world height. */
export interface Leg { lat: number; z: number; /** stands on the side wall of a bridge */ deck: boolean }
export interface Portal { legs: Leg[]; /** middle of every lane below */ lanes: { lat: number; w: number }[]; /** paved strips below */ spans: [number, number][]; /** highest and lowest road surface below the beam */ hi: number; lo: number }
const HALF = .28;

/** Is a post of radius r clear of every road at about this height? */
export function clearOf(w: World, x: number, y: number, z: number, r: number) {
  for (const e of w.edgesNear(x, y)) { const p = w.project(e, x, y); if (p.over < 1 && Math.abs(p.lat) < e.hw + r && Math.abs(w.terrain(x, y) + p.o - z) < 5) return false; } return true;
}
/** Fits a portal to the roads as they are drawn. null while a road below it is not loaded. */
export function layoutPortal(w: World, q: Omit<Gantry, 'gate'>): Portal | null {
  const rx = Math.sin(q.h), ry = -Math.cos(q.h), spans: [number, number][] = [], lanes: Portal['lanes'] = [], deck = new Map<number, { z: number; up: boolean }>(); let hi = -1e9, lo = 1e9;
  for (const [id, dir, s] of q.edges) {
    const e = w.edges.get(id); if (!e) return null; const p = w.at(e, dir, s, 0), k = 1 / Math.max(.8, Math.cos(p.h - q.h)), c = (p.x - q.x) * rx + (p.y - q.y) * ry, n = dir === 1 ? e.lf : e.lb, a = c - e.hw * k, b = c + e.hw * k; spans.push([a, b]);
    for (let i = 0; i < n; i++) lanes.push({ lat: c + laneCentre(e, dir, i) * k, w: e.lw }); for (const l of [-e.hw, 0, e.hw]) { const z = w.at(e, dir, s, l).z; hi = Math.max(hi, z); lo = Math.min(lo, z); } deck.set(a, { z: p.z, up: p.o > .6 }); deck.set(b, { z: p.z, up: p.o > .6 });
  }
  spans.sort((a, b) => a[0] - b[0]); lanes.sort((a, b) => a.lat - b.lat); const legs: Leg[] = [];
  const stand = (at: number, side: number): Leg => {
    const d = deck.get(at)!; if (d.up) return { lat: at + side * .34, z: d.z, deck: true };
    // Next to the shoulder, or further out when another road runs there.
    for (let o = HALF + .55; o < 26; o += .25) { const lat = at + side * o, x = q.x + rx * lat, y = q.y + ry * lat; if (clearOf(w, x, y, d.z, HALF + .1)) return { lat, z: w.terrain(x, y), deck: false }; } return { lat: at + side * (HALF + .3), z: d.z, deck: false };
  };
  legs.push(stand(spans[0][0], -1)); let r = spans[0][1], at = r; for (const [a, b] of spans.slice(1)) { if (a - r > 2 && !deck.get(at)!.up) { const lat = (a + r) / 2, x = q.x + rx * lat, y = q.y + ry * lat; if (clearOf(w, x, y, deck.get(at)!.z, HALF + .1)) legs.push({ lat, z: w.terrain(x, y), deck: false }); } if (b > r) { r = b; at = b; } } legs.push(stand(at, 1));
  return { legs, lanes, spans, hi, lo };
}
/** Roadside place of a notice: right of the lanes, else on the median, else a smaller board, else up to 90 m along the road. null when there is no room or the road is not loaded. */
export function placeNotice(w: World, b: Notice, half: number): { x: number; y: number; z: number; h: number; deck: boolean; k: number } | null {
  const e = w.edges.get(b.edge); if (!e) return null; const c = w.at(e, b.dir, b.s, 0); if (c.o > .6) { const p = w.at(e, b.dir, b.s, e.hw + half + .45); return { ...p, z: c.z, deck: true, k: 1 }; }
  for (const d of [0, -15, 15, -30, 30, -50, 50, -70, 70, -90, 90]) if (b.s + d > 2 && b.s + d < e.len - 2) for (const k of [1, .72]) for (const side of [1, -1]) for (let o = half * k + .5; o < half + 8; o += .3) {
    const p = w.at(e, b.dir, b.s + d, side * (e.hw + o)); if (Math.abs(p.o) > .6 !== Math.abs(c.o) > .6) break; let ok = true; for (const l of [-half * k, 0, half * k]) ok &&= clearOf(w, p.x + Math.sin(p.h) * l, p.y - Math.cos(p.h) * l, p.z, .15);
    if (ok) return { x: p.x, y: p.y, z: w.terrain(p.x, p.y), h: p.h, deck: false, k };
  }
  return null;
}
