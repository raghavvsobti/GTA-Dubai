// Chooses the road names that get a recorded clip and writes them to pipeline/voice/roads.json.
// Usage: node pipeline/voice/roads.mjs
// Nothing is typed by hand: the names come from public/world/names.json.gz, the routes from the router of the game.
// In this order, until the list is full:
//   1. roads with an E or D number
//   2. roads of every fixed mission: first the roads a turn leads onto, then every road the route uses
//   3. the main roads around the places where a mission starts, the highest class and the longest first
// A road without an Arabic name gets no Arabic clip: its Arabic line would be Latin letters. A road without an English name gets no clip at all.
// A road that has only a number is spoken as its number.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url)), world = new URL('../../public/world/', import.meta.url), out = new URL('./roads.json', import.meta.url);
/** So many names at most. Three clips each, about 10 kB a clip. */
export const MOST = 380;
/** Metres around a start place that count as its quarter, and the lowest road class that is a main road there: 0 motorway, 1 trunk, 2 primary, 3 secondary, 4 tertiary. */
const AROUND = 2500, MAIN = 4;

const vite = await createServer({ root, configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const load = p => vite.ssrLoadModule(p);
  const [{ RoadGraph }, { buildManeuvers }, content, story, outings] = await Promise.all(['/src/core/graph.ts', '/src/core/guidance.ts', '/src/game/content.ts', '/src/game/story/missions.ts', '/src/game/story/outings.ts'].map(load));
  const bin = async p => { const b = readFileSync(new URL(p, world)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
  const g = await RoadGraph.load(bin), rows = g.names;
  const missions = [...content.JOURNEYS, ...content.LESSONS, ...content.ASSESSMENTS, ...content.HAZARDS, ...content.SHIFTS, ...content.PARKING, ...story.STORY_MISSIONS, ...outings.OUTING_MISSIONS];

  /** A row can be spoken: an English name with a word in it, or a number alone. "13", "J" and "108/1 Road" stay on the sign. */
  const usable = r => r && (r[0] ? /[A-Za-z]{2}/.test(r[0]) && !r[0].includes('/') : !r[1] && /^[ED]\d+$/.test(r[2]));
  /** Two rows of the map with the same names are one clip. */
  const same = new Map(); rows.forEach((r, i) => { const k = r[0] ? `${r[0].toLowerCase()}|${r[1]}` : `|${r[2]}`; if (!same.has(k)) same.set(k, i); });
  const first = i => { const r = rows[i]; return same.get(r[0] ? `${r[0].toLowerCase()}|${r[1]}` : `|${r[2]}`); };
  const rank = new Map(), why = { number: 0, turn: 0, route: 0, quarter: 0 }, left = new Set();
  const take = (i, score, reason) => { if (i < 0) return; i = first(i); if (!usable(rows[i])) { if (score < 4e6) left.add(rows[i][1] || rows[i][2]); return; } if (!rank.has(i)) why[reason]++; if (!rank.has(i) || rank.get(i) > score) rank.set(i, score); };

  // 1. E and D roads, the longest first
  const metres = new Float64Array(rows.length), cls = new Uint8Array(rows.length).fill(9);
  for (let e = 0; e < g.m; e++) { if (g.name[e] < 0) continue; const i = first(g.name[e]); metres[i] += g.len[e] / 100; cls[i] = Math.min(cls[i], g.cls[e]); }
  rows.forEach((r, i) => { if (/^[ED]\d+$/.test(r[2])) take(i, 1e6 - metres[first(i)] / 1000, 'number'); });

  // 2. the missions
  const starts = []; let planned = 0;
  for (const m of missions) {
    const pts = [m.from, ...(m.via ?? []), m.to].filter(Boolean).map(p => g.snap(p.x, p.y)); if (m.from) starts.push(m.from);
    if (pts.length < 2 || pts.some(p => !p)) continue;
    const list = pts.length > 2 ? [g.routeVia(pts, {})].filter(Boolean) : g.routes(g.leaving(pts[0], pts[1], {}), pts[1], {});
    for (const r of list) { planned++; for (const mv of buildManeuvers(g, r)) { const i = g.name[mv.road]; if (i >= 0) take(i, 2e6 - metres[first(i)] / 1000, 'turn'); } for (const a of r.arcs) { const i = g.name[a >> 1]; if (i >= 0) take(i, 3e6 - metres[first(i)] / 1000, 'route'); } }
  }

  // 3. main roads of the quarters where a mission starts
  for (let e = 0; e < g.m; e++) {
    const i = g.name[e]; if (i < 0 || g.cls[e] > MAIN) continue;
    const x = (g.nx[g.a[e]] + g.nx[g.b[e]]) / 20, y = (g.ny[g.a[e]] + g.ny[g.b[e]]) / 20;
    if (starts.some(p => Math.hypot(p.x - x, p.y - y) < AROUND)) take(i, 4e6 + cls[first(i)] * 1e5 - metres[first(i)] / 1000, 'quarter');
  }

  const chosen = [...rank.entries()].sort((a, b) => a[1] - b[1] || a[0] - b[0]).slice(0, MOST).map(([i]) => rows[i]);
  const body = { note: 'Written by pipeline/voice/roads.mjs from the map data. Do not edit: run the script again. Each row is [English name, Arabic name, road number] as in public/world/names.json.gz.', most: MOST, names: chosen };
  writeFileSync(out, '{\n"note": ' + JSON.stringify(body.note) + ',\n"most": ' + MOST + ',\n"names": [\n' + chosen.map(r => JSON.stringify(r)).join(',\n') + '\n]\n}\n');
  console.error(`${missions.length} missions, ${planned} routes. Found: ${why.number} with an E or D number, ${why.turn} more after a turn of a mission, ${why.route} more along a mission, ${why.quarter} more main roads near a start. ${rank.size} in all, ${chosen.length} written.`);
  console.error(`Without an Arabic name in Arabic letters, so without an Arabic clip: ${chosen.filter(r => r[0] && (!r[1] || /[A-Za-z]/.test(r[1]))).length}. Left out for lack of an English name, on a mission or with a number: ${[...left].slice(0, 12).join(', ') || 'none'}`);
} finally { await vite.close(); }
process.exit(0);
