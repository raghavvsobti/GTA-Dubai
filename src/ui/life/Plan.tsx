import type { HomeStep } from '../../game/life';

/** Floor plans in metres: width, depth, inner walls and furniture. All are drawn at one scale, so the steps of the ladder show how much room each home gives. */
export const PLANS: Record<HomeStep, { w: number; d: number; walls: string; things: string }> = {
  1: { w: 2.2, d: 2.8, walls: '', things: 'M.2 .2h.95v2h-.95z' },
  2: { w: 5, d: 8, walls: 'M0 5.8H2.2M3 5.8H5M2.4 5.8V8', things: 'M.4 .5h1.7v2.1h-1.7zM3.9 1h.7v2.2h-.7zM.3 6.2h.6v1.5h-.6z' },
  3: { w: 8, d: 8.5, walls: 'M4.4 0V3.2M4.4 4.2V8.5M4.4 4.4H8M0 6H2M3 6H4.4', things: 'M5.4 .5h1.8v2.1h-1.8zM.4 1h.9v2.4h-.9zM2.2 3.9h1.2v1.2h-1.2zM.3 7.7h2.6v.6h-2.6z' },
  4: { w: 11, d: 10.5, walls: 'M4 0V3.4M4 4.4V6M0 5H2.6M3.6 5H4M7.2 0V3.4M7.2 4.4V5H11M4 6V10.5M4 7.5H0', things: 'M.6 .5h1.9v2.1h-1.9zM8.4 .5h1.8v2.1h-1.8zM5 7.2h2.6v.9h-2.6zM8.8 7h1.2v2h-1.2zM.4 5.5h1.7v1.7h-1.7z' },
  5: { w: 18, d: 13, walls: 'M5 0V4M5 5V8H0M12.5 0V5M12.5 6V7H18M12.5 7V10M0 10.5H3M4 10.5H5V13M12.5 11V13', things: 'M1.2 .7h2.1v2.1h-2.1zM14.2 .7h2.1v2.1h-2.1zM7 2h3.2v1h-3.2zM7.3 6.5h2.7v1.3h-2.7zM14 8.5h2.6v1h-2.6zM.6 8.5h1.8v1.3h-1.8z' },
};
/** rem for a metre */
const M = .3125;
export function Plan({ step }: { step: HomeStep }) {
  const p = PLANS[step]; return <svg class="lf-plan" viewBox={`-.15 -.15 ${p.w + .3} ${p.d + .3}`} style={{ width: `${(p.w + .3) * M}rem`, height: `${(p.d + .3) * M}rem` }} aria-hidden="true"><path class="lf-floor" d={`M0 0H${p.w}V${p.d}H0Z`} /><path class="lf-things" d={p.things} /><path class="lf-walls" d={p.walls} /></svg>;
}
