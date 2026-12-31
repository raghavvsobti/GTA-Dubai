/** Two side buses avoid allocating audio nodes for every passing car. */
export function passing(x: number, y: number, z: number, heading: number, cars: readonly { x:number; y:number; z:number; v:number }[], inside: boolean) {
  let left = 0, right = 0;
  const sin = Math.sin(heading), cos = Math.cos(heading);
  for (const a of cars) {
    const dx = a.x-x, dy = a.y-y, dz = a.z-z, d2 = dx*dx + dy*dy + dz*dz;
    if (d2 >= 1600 || Math.abs(dz) > 5 || a.v < 1) continue;
    const pan = (dx*sin-dy*cos) / Math.sqrt(1+d2);
    const power = Math.min(1,a.v/18)**2 * (1-d2/1600)**2 / (1+d2/30);
    left += power*(1-pan)*.5;
    right += power*(1+pan)*.5;
  }
  const gain = inside ? .035 : .085;
  return [gain*Math.sqrt(left/(1+left)), gain*Math.sqrt(right/(1+right))];
}
