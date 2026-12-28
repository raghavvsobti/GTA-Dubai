import type { RoadGraph } from '../../core/graph';
import type { Hud } from '../../game/api';
import { footCar } from '../foot/map';
import { MAP, RoadTiles, type Cam } from './tiles';
import type { PoliceView } from '../../game/police/types';
import { drawPolice } from './police';
import { MARK_COLOUR } from '../../render/funMarks';

/** The map around the car: roads, the route, other cars and your arrow. For the small map of the drive screen and for the screen in the dashboard. w, h = size, times dpr = pixels. False = tiles are missing, draw again soon. */
export function drawDriveMap(ctx: CanvasRenderingContext2D, g: RoadGraph, h: Hud, line: ArrayLike<number> | null, w: number, hgt: number, dpr: number, up: boolean, budget = 3, law: PoliceView | null = null): boolean {
  const rot = up ? h.heading - Math.PI / 2 : 0, k = Math.max(.17, .42 - Math.abs(h.speed) * .0019) * (h.guide ? 2.4 : h.foot?.on ? 2.6 : 1) /* on the sand there are no roads: closer, so that the track shows */, ahead = up ? hgt * .2 / k : 0;
  const cam: Cam = { x: h.x + Math.cos(h.heading) * ahead, y: h.y + Math.sin(h.heading) * ahead, k, rot };
  const done = RoadTiles.of(g).draw(ctx, cam, w, hgt, dpr, budget);
  const s = k * dpr, px = (x: number) => (x - cam.x) * s, py = (y: number) => (cam.y - y) * s;
  ctx.setTransform(1, 0, 0, 1, w * dpr / 2, hgt * dpr / 2); ctx.rotate(rot); ctx.lineJoin = ctx.lineCap = 'round';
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
