/** Keep one mesh per tree. Stagger changes along a row and hold the current
 * shape through small camera reversals. Never extend the old 30 m detail
 * budget. References disappear with the tile, including after a map reload. */
export class TreeDetail {
  private readonly close = new WeakMap<object, Set<number>>();

  level(tile: object, offset: number, distance: number, seed: number): 0 | 1 {
    let set = this.close.get(tile);
    const exit = 26 + 4 * seed;
    if (distance >= exit) {
      set?.delete(offset);
      return 1;
    }
    if (set?.has(offset)) return 0;
    if (distance >= exit - 3) return 1;
    if (!set) this.close.set(tile, set = new Set<number>());
    set.add(offset);
    return 0;
  }
}
