import type { FootHud } from '../../game/foot/onFoot';
/** Your car on the small map. While it is further away than the map shows, it stays at the edge and shows the way. */
export function footCar(ctx: CanvasRenderingContext2D, f: FootHud, px: (x: number) => number, py: (y: number) => number, w: number, h: number, dpr: number, rot: number) {
  let X = px(f.carX), Y = py(f.carY); const c = Math.cos(rot), s = Math.sin(rot), a = X * c - Y * s, b = X * s + Y * c, mx = w * dpr / 2 - 12 * dpr, my = h * dpr / 2 - 12 * dpr, k = Math.max(Math.abs(a) / mx, Math.abs(b) / my), out = k > 1; if (out) { X /= k; Y /= k; }
  ctx.save(); ctx.translate(X, Y); ctx.rotate(out ? -rot : Math.PI / 2 - f.carH); ctx.scale(dpr, dpr); ctx.lineWidth = 3; ctx.strokeStyle = '#0b2a33'; ctx.fillStyle = '#f5a623';
  if (out) { ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); ctx.stroke(); ctx.fill(); ctx.scale(.62, .62); ctx.fillStyle = '#0b2a33'; }
  ctx.beginPath(); ctx.roundRect(-4.5, -9, 9, 18, 3); if (!out) ctx.stroke(); ctx.fill(); ctx.fillStyle = out ? '#f5a623' : '#0b2a33'; ctx.fillRect(-3, -4.5, 6, 3); ctx.restore();
}
