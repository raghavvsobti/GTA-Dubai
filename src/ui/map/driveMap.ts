import type { RoadGraph } from '../../core/graph';
import type { Hud } from '../../game/api';
import { MAP, RoadTiles, type Cam } from './tiles';

/** The map around the car: roads, the route, other cars and your arrow. For the small map of the drive screen and for the screen in the dashboard. w, h = size, times dpr = pixels. False = tiles are missing, draw again soon. */
export function drawDriveMap(ctx: CanvasRenderingContext2D, g: RoadGraph, h: Hud, line: ArrayLike<number> | null, w: number, hgt: number, dpr: number, up: boolean, budget = 3): boolean {
  const rot = up ? h.heading - Math.PI / 2 : 0, k = Math.max(.17, .42 - Math.abs(h.speed) * .0019), ahead = up ? hgt * .2 / k : 0;
  const cam: Cam = { x: h.x + Math.cos(h.heading) * ahead, y: h.y + Math.sin(h.heading) * ahead, k, rot };
  const done = RoadTiles.of(g).draw(ctx, cam, w, hgt, dpr, budget);
  const s = k * dpr, px = (x: number) => (x - cam.x) * s, py = (y: number) => (cam.y - y) * s;
  ctx.setTransform(1, 0, 0, 1, w * dpr / 2, hgt * dpr / 2); ctx.rotate(rot); ctx.lineJoin = ctx.lineCap = 'round';
  if (line && !h.nav?.hidden) {
    const reach = Math.hypot(w, hgt) / k; ctx.beginPath(); let pen = false;
    for (let i = 0; i < line.length; i += 2) { const near = Math.abs(line[i] - cam.x) < reach && Math.abs(line[i + 1] - cam.y) < reach; if (near) { if (pen) ctx.lineTo(px(line[i]), py(line[i + 1])); else ctx.moveTo(px(line[i]), py(line[i + 1])); } pen = near; }
    ctx.lineWidth = 9 * dpr; ctx.strokeStyle = MAP.casing; ctx.stroke(); ctx.lineWidth = 5.5 * dpr; ctx.strokeStyle = MAP.route; ctx.stroke();
  }
  ctx.fillStyle = '#d5e2de'; for (const t of h.traffic) { ctx.beginPath(); ctx.arc(px(t.x), py(t.y), 2.4 * dpr, 0, 7); ctx.fill(); }
  ctx.translate(px(h.x), py(h.y)); ctx.rotate(Math.PI / 2 - h.heading); ctx.scale(dpr, dpr);
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 9); ctx.lineTo(0, 4.5); ctx.lineTo(-8, 9); ctx.closePath(); ctx.lineWidth = 4; ctx.strokeStyle = MAP.casing; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fill();
  return done;
}
