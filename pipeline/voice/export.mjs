// Reads every spoken text of the game from the TypeScript sources and prints it as JSON.
// Usage: node pipeline/voice/export.mjs [out.json]
// The texts are never copied by hand: Vite loads the real modules, so a change in the script is a change here.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));
const LANGS = ['en', 'ar', 'hi'];
/** Speed limits that a road of the map can have. The two limit sentences are made for each of them. */
export const LIMITS = [20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 140];
/** Lane changes, turns and roundabout exits that the navigation can name. The street is a clip of its own, see roads.mjs. */
export const LANES = [1, 2, 3, 4, 5, 6], EXITS = [1, 2, 3, 4, 5, 6], TURNS = ['right', 'left', 'slight_right', 'slight_left', 'sharp_right', 'sharp_left', 'keep_right', 'keep_left', 'exit_right', 'exit_left', 'uturn', 'depart'];
/** Kinds of beats whose lines the game speaks. In a ride, a drive and the yard it is the voice beside you. Chats and the answers to a choice are written messages. */
const SPOKEN = new Set(['scene', 'call', 'ride', 'drive', 'yard', 'task']);

export async function collect() {
  const vite = await createServer({ root, configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
  try {
    const load = p => vite.ssrLoadModule(p), { lineKey, SAID } = await load('/src/game/voice/key.ts'), keys = (who, t) => Object.fromEntries(LANGS.map(l => [l, lineKey(who, t[l])]));
    const [{ SCRIPT }, { OUTING_BEATS }, { YARD_TEXT }, text, i18n, { TOURS }] = await Promise.all(['/src/game/story/script.ts', '/src/game/story/outings.ts', '/src/game/yard.ts', '/src/game/text.ts', '/src/ui/i18n.ts', '/src/game/sightsText.ts'].map(load));
    const story = [], add = (beat, kind, n, l) => { if (l) story.push({ beat, kind, n, who: l.who, role: l.who, text: l.text, key: keys(l.who, l.text), spoken: SPOKEN.has(kind) && l.who !== 'hero' && l.who !== 'system' }); };
    const walk = beats => { for (const b of beats) {
      if (b.t === 'task') b.steps.forEach((s, i) => { add(b.id, b.t, `${i}s`, s.say); add(b.id, b.t, `${i}a`, s.after); });
      else if (b.t === 'choice') b.options.forEach(o => (o.reply ?? []).forEach((l, i) => add(b.id, b.t, `${o.id}.${i}`, l)));
      else if ('lines' in b && b.lines) b.lines.forEach((l, i) => add(b.id, b.t, String(i), l));
    } };
    walk([...SCRIPT.beats, SCRIPT.late.beat]); for (const id of Object.keys(OUTING_BEATS)) walk(OUTING_BEATS[id]);

    // Sentences of the coach, the yard and the tour guide that never change at run time.
    const coach = [], fixed = (src, id, role, t) => { if (LANGS.every(l => t[l] && !/\{\w+\}/.test(t[l]))) coach.push({ src, id, who: SAID, role, text: t, key: keys(SAID, t) }); };
    const { DISTANCES, roadLine, rowName } = await load('/src/game/voice/nav.ts');
    const each = f => Object.fromEntries(LANGS.map(l => [l, f(l)]));
    for (const id of Object.keys(i18n.dict('en').coach)) fixed('coach', id, 'coach', each(l => i18n.coachText(id, l)));
    for (const k of Object.keys(YARD_TEXT)) if (k !== 'name' && k !== 'note') fixed('yard', k, 'coach', YARD_TEXT[k]);
    for (const k of ['roundabout_ahead', 'lights_fog', 'rev_touch', 'rev_pad', 'rev_hold', 'rev_manual_touch']) fixed('text', k, 'coach', each(l => text.say(k, l)));
    for (const k of ['limit_down', 'limit_ahead']) for (const n of LIMITS) fixed('text', `${k}:${n}`, 'coach', each(l => text.say(k, l, { n })));
    for (const t of TOURS) t.say.forEach((s, i) => fixed('tour', `${t.id}:${i}`, 'tour', s));
    // Sentences of the navigation. The distance is one of DISTANCES, the street is not in the sentence: it follows as a clip of its own.
    const nav = (id, k, c = {}) => fixed('nav', id, 'coach', each(l => i18n.dict(l).say(k, { m: 0, road: '', exit: 0, ref: '', n: 1, est: false, ...c })));
    for (const k of ['exit_only', 'too_late', 'merge', 'reroute', 'arrived']) nav(k, k);
    for (const k of ['move_right', 'move_left']) for (const n of LANES) for (const est of [false, true]) nav(`${k}:${n}${est ? ':est' : ''}`, k, { n, est });
    for (const k of TURNS) nav(`now_${k}`, `now_${k}`);
    for (const exit of EXITS) nav(`now_roundabout:${exit}`, 'now_roundabout', { exit });
    for (const m of DISTANCES) {
      for (const k of TURNS) if (k !== 'depart') nav(`in_${k}:${m}`, `in_${k}`, { m });
      for (const exit of EXITS) nav(`in_roundabout:${exit}:${m}`, 'in_roundabout', { exit, m });
      if (m <= 300) nav(`arrive_soon:${m}`, 'arrive_soon', { m });
    }
    // Street names, chosen by roads.mjs. A name without Arabic letters gets no Arabic clip. Hindi shows the English name, so the Hindi voice reads it with English sounds.
    const roads = JSON.parse(readFileSync(new URL('./roads.json', import.meta.url), 'utf8')).names, seen = new Set();
    for (const r of roads) {
      const text = Object.fromEntries(LANGS.filter(l => l !== 'ar' || (r[0] ? r[1] && !/[A-Za-z]/.test(r[1]) : true)).map(l => [l, roadLine(rowName(r, l), l)])), id = `${r[0] || r[2]}|${r[1]}`;
      if (seen.has(id)) continue; seen.add(id);
      coach.push({ src: 'road', id, who: SAID, role: 'coach', text, key: Object.fromEntries(Object.keys(text).map(l => [l, lineKey(SAID, text[l])])), read: { hi: 'en' } });
    }
    return { story, coach };
  } finally { await vite.close(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = await collect(), json = JSON.stringify(out);
  if (process.argv[2]) writeFileSync(process.argv[2], json); else process.stdout.write(json);
  const spoken = out.story.filter(l => l.spoken).length;
  const of = s => out.coach.filter(l => l.src === s).length;
  console.error(`story lines ${out.story.length}, spoken ${spoken}, fixed coach and guide sentences ${out.coach.length}, of them navigation ${of('nav')}, street names ${of('road')}`);
  process.exit(0);
}
