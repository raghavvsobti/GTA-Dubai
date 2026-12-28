import { garageAt, toMap, type GarageSpec } from '../../core/garage';
import type { RoadGraph } from '../../core/graph';
import type { Hud } from '../../game/api';
import { footCar } from '../foot/map';
import { MAP, RoadTiles, type Cam } from './tiles';
import type { PoliceView } from '../../game/police/types';
import { drawPolice } from './police';
import { MARK_COLOUR } from '../../render/funMarks';

/** The map around the car: roads, the route, other cars and your arrow. For the small map of the drive screen and for the screen in the dashboard. w, h = size, times dpr = pixels. False = tiles are missing, draw again soon. */
export function drawDriveMap(ctx: CanvasRenderingContext2D, g: RoadGraph, h: Hud, line: ArrayLike<number> | null, w: number, hgt: number, dpr: number, up: boolean, budget = 3, law: PoliceView | null = null): boolean {
  const rot = up ? h.heading - Math.PI / 2 : 0, k = Math.max(.17, .42 - Math.abs(h.speed) * .0019) * (h.guide ? 2.4 : h.foot?.on || h.park !== undefined ? 2.6 : 1) /* on the sand there are no roads: closer, so that the track shows */, ahead = up ? hgt * .2 / k : 0;
  const cam: Cam = { x: h.x + Math.cos(h.heading) * ahead, y: h.y + Math.sin(h.heading) * ahead, k, rot };
  const done = RoadTiles.of(g).draw(ctx, cam, w, hgt, dpr, budget);
  const s = k * dpr, px = (x: number) => (x - cam.x) * s, py = (y: number) => (cam.y - y) * s;
  ctx.setTransform(1, 0, 0, 1, w * dpr / 2, hgt * dpr / 2); ctx.rotate(rot); ctx.lineJoin = ctx.lineCap = 'round';
  const park = h.park === undefined ? null : garageAt(h.x, h.y); if (park) drawPark(ctx, park.g, h.park!, px, py, s);
  if (line && !h.nav?.hidden) {
    const reach = Math.hypot(w, hgt) / k; ctx.beginPath(); let pen = false;
    for (let i = 0; i < line.length; i += 2) { const near = Math.abs(line[i] - cam.x) < reach && Math.abs(line[i + 1] - cam.y) < reach; if (near) { if (pen) ctx.lineTo(px(line[i]), py(line[i + 1])); else ctx.moveTo(px(line[i]), py(line[i + 1])); } pen = near; }
    ctx.lineWidth = 9 * dpr; ctx.strokeStyle = MAP.casing; ctx.stroke(); ctx.lineWidth = 5.5 * dpr; ctx.strokeStyle = MAP.route; ctx.stroke();
  }
  const q = h.guide; if (q) {
    ctx.beginPath(); for (let i = 0; i < q.n; i++) ctx.lineTo(px(q.line[i * 2]), py(q.line[i * 2 + 1])); ctx.lineTo(px(q.x), py(q.y)); ctx.lineWidth = 7 * dpr; ctx.strokeStyle = MAP.casing; ctx.stroke(); ctx.lineWidth = 4 * dpr; ctx.strokeStyle = MAP.route; ctx.stroke();
    ctx.beginPath(); ctx.arc(px(q.x), py(q.y), 6 * dpr, 0, 7); ctx.lineWidth = 3 * dpr; ctx.strokeStyle = MAP.casing; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fill();
  }
  if (law && (law.zone || law.units.length || law.blocks.length)) drawPolice(ctx, law, px, py, s, dpr, { x: h.x, y: h.y, edge: Math.min(w, hgt) * dpr * .43 });
  for (const m of h.marks ?? []) {
    // The one that is on stays at the edge of the map while it is out of sight, so it shows the way.
    let X = px(m.x), Y = py(m.y); if (m.active) { const far = Math.hypot(X, Y), most = Math.min(w, hgt) * dpr * .42; if (far > most) { X *= most / far; Y *= most / far; } }
    ctx.beginPath(); ctx.arc(X, Y, (m.active ? 7 : 4.5) * dpr, 0, 7); ctx.fillStyle = MARK_COLOUR[m.kind]; ctx.fill(); ctx.lineWidth = (m.active ? 2.5 : 1.5) * dpr; ctx.strokeStyle = '#fbfaf4'; ctx.stroke();
  }
  if (h.foot?.on) footCar(ctx, h.foot, px, py, w, hgt, dpr, rot);
  /* only the cars you can see, small and quiet: far ones would be loose dots without a meaning */ ctx.fillStyle = '#a9abb2'; for (const t of h.traffic) { if (Math.abs(t.x - h.x) + Math.abs(t.y - h.y) > 110) continue; ctx.beginPath(); ctx.arc(px(t.x), py(t.y), 1.8 * dpr, 0, 7); ctx.fill(); }
  ctx.translate(px(h.x), py(h.y)); ctx.rotate(Math.PI / 2 - h.heading); ctx.scale(dpr, dpr);
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 9); ctx.lineTo(0, 4.5); ctx.lineTo(-8, 9); ctx.closePath(); ctx.lineWidth = 4; ctx.strokeStyle = MAP.casing; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fill();
  return done;
}
/** The floor of a car park: outline, lanes with their direction, bays, ramp and lifts. s = pixels per metre. */
function drawPark(ctx: CanvasRenderingContext2D, g: GarageSpec, k: number, px: (x: number) => number, py: (y: number) => number, s: number) {
  const path = (...q: [number, number][]) => { ctx.beginPath(); for (const [u, v] of q) { const [x, y] = toMap(g, u, v); ctx.lineTo(px(x), py(y)); } }, box = (u0: number, v0: number, u1: number, v1: number, c: string) => { path([u0, v0], [u1, v0], [u1, v1], [u0, v1]); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); }, line = (u0: number, v0: number, u1: number, v1: number, w: number, c: string) => { path([u0, v0], [u1, v1]); ctx.lineWidth = w * s; ctx.strokeStyle = c; ctx.stroke(); }, R = g.ramp, C = g.core, zone = g.zones[k % g.zones.length].rgb.map(v => Math.round(255 * Math.pow(v, 1 / 2.2)));
  ctx.save(); ctx.lineCap = 'butt'; const N = g.notch, rim: [number, number][] = [[0, 0], [g.l, 0], [g.l, g.w], ...(N ? [[N.u, g.w], [N.u, N.v], [0, N.v]] as [number, number][] : [[0, g.w]] as [number, number][])]; path(...rim); ctx.closePath(); ctx.fillStyle = '#2a2d38'; ctx.fill(); ctx.clip(); for (const r of g.rows) box(1, r.v - 2.4, g.l - 1, r.v + 2.4, '#3a3f4e'); for (const [a, b] of g.cross) box(Math.max(.5, a), 1, Math.min(g.l - .5, b), g.w - 1, '#2a2d38');
  for (const a of g.aisles) { line(a.u0, a.v, a.u1, a.v, 4, '#6d7285'); for (let u = a.u0 + 10; u < a.u1 - 4; u += 22) { path([u - a.dir * 1.6, a.v - 1.3], [u + a.dir * 1.6, a.v], [u - a.dir * 1.6, a.v + 1.3]); ctx.lineWidth = .7 * s; ctx.strokeStyle = '#e8e9ee'; ctx.stroke(); } } for (const [a, b] of g.cross) line((a + b) / 2, g.aisles[0].v - 2, (a + b) / 2, g.aisles[g.aisles.length - 1].v + 2, 4, '#6d7285');
  box(R.u0, R.v0, R.u1, R.v1, '#b9902c'); for (let u = R.u0 + 3; u < R.u1; u += 5) line(u, R.v0, u, R.v1, .8, '#2a2d38'); box(C.u0, C.v0, C.u1, C.v1, '#2f7fd0');
  ctx.restore(); ctx.save(); ctx.lineCap = 'butt'; path(...rim); ctx.closePath(); ctx.lineWidth = 1.4 * s; ctx.strokeStyle = `rgb(${zone})`; ctx.stroke(); for (const d of g.doors) if (d.floor === k) { if (d.side === 'east') line(0, d.a, 0, d.b, 2.4, '#fff'); else { const v = d.side === 'north' ? 0 : g.w; line(d.a, v, d.b, v, 2.4, '#fff'); } } ctx.restore();
}
