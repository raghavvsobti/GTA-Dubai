/** Length of a vector on the map. Math.hypot guards against numbers no road has, and costs ten times as much. */
export const hyp = (a: number, b: number) => Math.sqrt(a * a + b * b);
const done = new Set<string>();
/** The engine stores a field that has held only whole numbers, or only null, in a narrow way. The first fraction or object changes the layout and throws away all compiled code that touches such a thing. This does it once, on the first of its kind, and not field by field during the drive. */
export function steady<T extends object>(kind: string, o: T): T {
  if (done.has(kind)) return o; done.add(kind); const q = o as Record<string, unknown>; for (const k of Object.keys(q)) { const v = q[k]; if (typeof v === 'number') q[k] = .5; else if (v === null || v === undefined || typeof v === 'object') q[k] = {}; q[k] = v; } return o;
}
