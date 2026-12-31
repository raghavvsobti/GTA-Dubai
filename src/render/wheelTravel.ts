/** Contact heights in FL, FR, RL, RR order. The chassis already follows the
 * average pitch and roll. Only the diagonal residual needs wheel travel. */
export function wheelTwist(h: readonly number[]): number {
  return Math.max(-.10, Math.min(.10, (h[0] - h[1] - h[2] + h[3]) * .25));
}
