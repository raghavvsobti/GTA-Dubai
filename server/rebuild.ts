import type { Correction } from '#corrections';
import { PIPELINE_OPS } from '#corrections';
import { toWorld } from '#geo';

const PY = 'python3', FULL = 400;

/** Build commands that bring the map up to date with the published corrections. An empty list means nothing to build. */
export function rebuildCommands(built: Correction[], published: Correction[]): string[] {
  const text = (l: Correction[]) => new Map(l.filter(c => PIPELINE_OPS.includes(c.op)).map(c => [c.id, JSON.stringify(c)]));
  const a = text(built), b = text(published), changed = [...built, ...published].filter(c => PIPELINE_OPS.includes(c.op) && a.get(c.id) !== b.get(c.id));
  if (!changed.length) return [];
  // Turn bans and closures live in the routing graph. Only edge.set changes tiles.
  const sets = changed.filter(c => c.op === 'edge.set'), head = ['cd pipeline', `${PY} 04_build_network.py`], tail = [`${PY} 06_build_index.py`];
  if (!sets.length) return [...head, ...tail];
  if (sets.some(c => c.all || !c.near)) return [...head, `${PY} 05_build_tiles.py`, ...tail];
  const t = sets.map(c => toWorld(...c.near!).map(v => Math.floor(v / 1000))), xs = t.map(p => p[0]), ys = t.map(p => p[1]);
  // One tile of margin, because junction shapes depend on the roads next to them.
  const w = [Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1];
  if ((w[2] - w[0] + 1) * (w[3] - w[1] + 1) > FULL) return [...head, `${PY} 05_build_tiles.py`, ...tail];
  // A window build forgets the other tiles in its statistics. The --resume run counts them again without building them.
  return [...head, `${PY} 05_build_tiles.py ${w.join()}`, `${PY} 05_build_tiles.py --resume`, ...tail];
}
