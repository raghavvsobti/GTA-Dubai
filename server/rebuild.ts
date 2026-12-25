import type { Correction } from '#corrections';
import { PIPELINE_OPS } from '#corrections';
import { toWorld } from '#geo';

const PY = 'python3', FULL = 400;

/** Build commands that bring the map up to date with the published corrections. An empty list means nothing to build. */
export function rebuildCommands(built: Correction[], published: Correction[]): string[] {
  const text = (l: Correction[]) => new Map(l.filter(c => PIPELINE_OPS.includes(c.op)).map(c => [c.id, JSON.stringify(c)]));
  const a = text(built), b = text(published), changed = [...built, ...published].filter(c => PIPELINE_OPS.includes(c.op) && a.get(c.id) !== b.get(c.id));
  if (!changed.length) return [];
  // Closures live only in the routing graph. Everything else also changes tiles: a banned turn needs no direction sign.
  const sets = changed.filter(c => c.op !== 'edge.close'), head = ['cd pipeline', `${PY} 04_build_network.py`, `${PY} 04b_align_lanes.py`], tail = [`${PY} 06_build_index.py`];
  if (!sets.length) return [...head, ...tail];
  if (sets.some(c => c.all || !c.near)) return [...head, `${PY} 05_build_tiles.py`, ...tail];
  // One tile of margin, because junction shapes depend on the roads next to them. A lane count or limit also sets the
  // estimates of the same road for 1.5 km, so it needs three.
  const t = sets.map(c => ({ p: toWorld(...c.near!).map(v => Math.floor(v / 1000)), m: c.set?.lanes || c.set?.speed ? 3 : 1 })), lo = (i: number) => Math.min(...t.map(q => q.p[i] - q.m)), hi = (i: number) => Math.max(...t.map(q => q.p[i] + q.m));
  const w = [lo(0), lo(1), hi(0), hi(1)];
  if ((w[2] - w[0] + 1) * (w[3] - w[1] + 1) > FULL) return [...head, `${PY} 05_build_tiles.py`, ...tail];
  // A window build forgets the other tiles in its statistics. The --resume run counts them again without building them.
  return [...head, `${PY} 05_build_tiles.py ${w.join()}`, `${PY} 05_build_tiles.py --resume`, ...tail];
}
