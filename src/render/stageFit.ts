/** Distance at which a whole car stands inside the free part of a screen, next to the panels of the menu and the garage. Pure, so it has tests. */
export interface Box { len: number; wid: number; h: number }
export interface Free { w: number; h: number }
const near = (car: Box, eye: number, az: number, el: number, tanY: number, aspect: number, d: number) => {
  const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el); let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
  for (const f of [-car.len / 2, car.len / 2]) for (const l of [-car.wid / 2, car.wid / 2]) for (const z of [-eye, car.h - eye]) {
    const flat = f * ca + l * sa, deep = d + flat * ce - z * se; if (deep < .2) return null; const x = (f * sa - l * ca) / deep / tanY / aspect / 2, y = -(z * ce + flat * se) / deep / tanY / 2; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return { w: x1 - x0, h: y1 - y0, x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
};
/** az, el: the view as in arcRotate, 0 = from behind. angle: height of the view in degrees. free: part of the screen, 0 to 1. dist: the wanted distance. Gives the distance and the middle of the car as part of the screen, measured from the point the camera looks at. */
export function stageFit(car: Box, eye: number, az: number, el: number, angle: number, aspect: number, free: Free, dist: number) {
  const tanY = Math.tan(angle * Math.PI / 360), at = (d: number) => near(car, eye, az, el, tanY, aspect, d), ok = (d: number) => { const b = at(d); return !!b && b.w <= free.w * .96 && b.h <= free.h * .96; };
  let lo = dist, hi = dist; while (!ok(hi) && hi < 40) hi *= 1.25; if (hi > lo) { lo = hi / 1.25; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; } }
  const b = at(hi)!; return { dist: hi, x: b.x, y: b.y };
}
