/** Lane arrow outlines in a box of 2 x 2 units, y down, centred on 0,0. The map canvas and the lane editor both use them. */
const A: Record<string, number> = { through: 0, slight_right: 35, right: 90, sharp_right: 135, slight_left: -35, left: -90, sharp_left: -135 };
const f = (n: number) => n.toFixed(2);
function head(x: number, y: number, a: number) { const h = .34, p = (d: number) => `${f(x - Math.sin(a + d) * h)} ${f(y + Math.cos(a + d) * h)}`; return `M${p(.65)}L${f(x)} ${f(y)}L${p(-.65)}`; }

export function arrowPath(turns: string[]): string {
  let d = '';
  for (const t of turns) {
    if (t === 'reverse') { d += `M.3 .9V-.35C.3 -.95 -.5 -.95 -.5 -.35V.2${head(-.5, .25, Math.PI)}`; continue; }
    if (t.startsWith('merge_to_')) { const s = t.endsWith('left') ? -1 : 1; d += `M${-.35 * s} .9V.35L${.35 * s} -.35V-.85${head(.35 * s, -.9, 0)}`; continue; }
    if (!(t in A)) continue;
    const a = A[t] * Math.PI / 180, y0 = t === 'through' ? 0 : .1, L = t === 'through' ? .9 : .78, x = Math.sin(a) * L, y = y0 - Math.cos(a) * L;
    d += `M0 .9V${y0}L${f(x)} ${f(y)}${head(x, y, a)}`;
  }
  return d;
}
export const TURN_NAMES: Record<string, string> = {
  left: 'Left', slight_left: 'Slight left', sharp_left: 'Sharp left', through: 'Straight', right: 'Right', slight_right: 'Slight right', sharp_right: 'Sharp right', reverse: 'U-turn', merge_to_left: 'Merge left', merge_to_right: 'Merge right',
};
