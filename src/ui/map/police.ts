import type { PoliceView } from '../../game/police/types';

/** Half the angle and the length in metres of what a patrol car looks at, as in the brain. */ const LOOK = .42, FAR = 90, BLUE = '#4c86ff', RED = '#ff4a3d';
/** What the police shows on a map: the zone where they look, view cones while they search, cars, and closed roads.
 *  px, py: place on the canvas, s: canvas pixels per metre, turned the same as the map. near: on the small map, units out of sight stand small at the edge. */
export function drawPolice(ctx: CanvasRenderingContext2D, v: Pick<PoliceView, 'zone' | 'units' | 'blocks' | 'state'>, px: (x: number) => number, py: (y: number) => number, s: number, dpr: number, near?: { x: number; y: number; edge: number }) {
  const z = v.zone; if (z) {
    const x = px(z.x), y = py(z.y), r = Math.max(z.r * s, 6 * dpr), g = ctx.createRadialGradient(x, y, r * .55, x, y, r); g.addColorStop(0, 'rgba(76,134,255,.13)'); g.addColorStop(.86, 'rgba(76,134,255,.24)'); g.addColorStop(1, 'rgba(76,134,255,0)'); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = g; ctx.fill();
  }
  if (v.state === 'search') for (const u of v.units) {
    if (u.kind === 'officer') continue; const x = px(u.x), y = py(u.y), heli = u.kind === 'heli', r = (heli ? 38 : FAR) * s; ctx.beginPath(); if (heli) ctx.arc(x, y, r, 0, 7); else { ctx.moveTo(x, y); ctx.arc(x, y, r, -u.h - LOOK, -u.h + LOOK); ctx.closePath(); } const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,.05)'); ctx.fillStyle = g; ctx.fill();
  }
  for (const b of v.blocks) { const x = px(b.x), y = py(b.y), c = Math.cos(b.h), k = Math.sin(b.h), l = Math.max(b.w / 2 * s, 7 * dpr); if (near && Math.hypot(b.x - near.x, b.y - near.y) * s > near.edge * 2) continue; ctx.beginPath(); ctx.moveTo(x - k * l, y - c * l); ctx.lineTo(x + k * l, y + c * l); ctx.lineCap = 'butt'; ctx.lineWidth = 5.5 * dpr; ctx.strokeStyle = '#0d0e11'; ctx.stroke(); ctx.lineWidth = 3.5 * dpr; ctx.strokeStyle = '#ffb02e'; ctx.stroke(); ctx.lineCap = 'round'; }
  v.units.forEach((u, i) => {
    let x = px(u.x), y = py(u.y), out = false; if (near) { const d = Math.hypot(x, y); if (d > near.edge) { x *= near.edge / d; y *= near.edge / d; out = true; } } const r = (u.kind === 'officer' ? 2.2 : out ? 2.6 : 3.8) * dpr;
    ctx.beginPath(); ctx.arc(x, y, r + 1.3 * dpr, 0, 7); ctx.fillStyle = '#0d0e11'; ctx.fill(); ctx.fillStyle = i % 2 ? RED : BLUE; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    if (u.kind === 'heli') { ctx.lineWidth = 1.4 * dpr; ctx.strokeStyle = '#fff'; const a = performance.now() / 160 % 7; for (const q of [a, a + Math.PI / 2]) { ctx.beginPath(); ctx.moveTo(x - Math.cos(q) * r * 2, y - Math.sin(q) * r * 2); ctx.lineTo(x + Math.cos(q) * r * 2, y + Math.sin(q) * r * 2); ctx.stroke(); } }
  });
}
