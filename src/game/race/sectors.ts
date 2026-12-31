/** Three equal-distance sections over the whole event, including multilap
 * courses. Use unwrapped player progress so reversing over a gate cannot
 * replace a split. A reset keeps its time cost in the current section. */
export class RaceSectors {
  private gates: number[] = [];
  constructor(private readonly metres: number) {}

  step(previous: number, current: number, elapsed: number, dt: number) {
    if (current <= previous || this.metres <= 0) return;
    while (this.gates.length < 2) {
      const at = this.metres * (this.gates.length + 1) / 3;
      if (current < at || previous > at) return;
      this.gates.push(elapsed - dt * ((current - at) / (current - previous)));
    }
  }

  finish(time: number): readonly number[] {
    const [a, b] = this.gates;
    // Round gate times first so displayed sectors always sum to the race clock.
    if (!(a > 0 && b > a && time > b)) return [];
    const x = Math.round(a * 10), y = Math.round(b * 10);
    return [x / 10, (y - x) / 10, (Math.round(time * 10) - y) / 10];
  }
}
