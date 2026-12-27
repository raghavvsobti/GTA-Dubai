import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import type { RoadGraph } from '../src/core/graph';
import { planGuides, thin } from '../src/core/guideSigns';
import { layoutLimits } from '../src/core/limitSigns';
import { Marks, type MarkRow } from '../src/core/marks';
import { Rail } from '../src/core/rail';
import { guidePosts, limitPosts, railPosts } from '../src/core/standing';
import type { World } from '../src/core/world';

const file = (f: string) => { const b = readFileSync(new URL(`../public/world/${f}`, import.meta.url)); return JSON.parse((f.endsWith('gz') ? gunzipSync(b) : b).toString()); };
let marks: Marks | null = null, rail: Rail | null = null;
/** Everything solid that the game adds to the tiles: landmark models, columns of the metro, posts of speed limit signs and direction boards. A drive without them does not meet the walls the player meets. Call it again when tiles came or went. */
export function dress(w: World, g: RoadGraph) {
  if (!w.side.graph) { w.side.graph = g; w.solids.show(marks ??= new Marks(file('landmarks.json').landmarks as MarkRow[], file('marks.json.gz'))); w.standing.set('rail', railPosts(rail ??= new Rail(file('rail.json.gz')))); }
  w.standing.set('limits', limitPosts([...w.tiles.values()].flatMap(t => layoutLimits(w, t)))); w.standing.set('guides', guidePosts(thin(planGuides(w, g.names))));
}
