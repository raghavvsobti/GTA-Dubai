import { existsSync, readFileSync, statSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
import type { RoadGraph } from '../src/core/graph';
import type { Lang } from '../src/game/api';
import { outings } from '../src/game/life';
import { newProfile } from '../src/game/save';
import { OP, OUTING_BEATS, OUTING_MISSIONS, OUTING_WORDS } from '../src/game/story/outings';
import { SCRIPT } from '../src/game/story/script';
import { STORY_WORDS } from '../src/game/story/missions';
import type { Beat, Line, Text } from '../src/game/story/types';
import ar from '../src/ui/lang/content/ar';
import hi from '../src/ui/lang/content/hi';
import { loadGraph } from './util';

const langs: Lang[] = ['en', 'ar', 'hi'], IDS = ['club', 'safari', 'dhow', 'skydeck', 'beachclub'] as const, L = IDS.flatMap(id => OUTING_BEATS[id] ?? []);
const said = (b: Beat): Line[] => b.t === 'task' ? b.steps.flatMap(s => [s.say, s.after]).filter((l): l is Line => !!l) : 'lines' in b ? b.lines ?? [] : [];
const texts = (b: Beat): [string, Text][] => [[`${b.id} title`, b.title], [`${b.id} goal`, b.goal], ...(b.t === 'card' ? [[`${b.id} text`, b.text]] : []) as [string, Text][], ...(b.t === 'drive' && b.retry ? [[`${b.id} retry`, b.retry]] : []) as [string, Text][], ...(b.t === 'task' ? b.steps.map(s => [`${b.id} ${s.id}`, s.text]) : []) as [string, Text][], ...said(b).map((l, i) => [`${b.id} line ${i}`, l.text] as [string, Text])];
const every = L.flatMap(texts), words = OUTING_MISSIONS.flatMap(m => [m.title, m.brief, ...m.objectives, ...m.hazards, m.to.name]);
const BANNED = /\b(can|may|just|that|very|really|actually|certainly|probably|basically|could|maybe|imagine|unlock|discover|embark)\b/i;

describe('texts of the evenings', () => {
  test('all five evenings have beats, ids are new and unique', () => { for (const id of IDS) expect(OUTING_BEATS[id]?.length, id).toBeGreaterThanOrEqual(3); expect(new Set(L.map(b => b.id)).size).toBe(L.length); const story = new Set(SCRIPT.beats.map(b => b.id)); for (const b of L) { expect(b.id).toMatch(/^o-/); expect(story.has(b.id)).toBe(false); expect(b.money, b.id).toBeUndefined(); } });
  test('three languages, each in its own script, short and without long dashes', () => {
    for (const [n, t] of every) for (const l of langs) { const s = t[l]; expect(s?.trim(), `${n} ${l}`).toBeTruthy(); expect(s, n).not.toMatch(/[\u2013\u2014]/); expect(s.length, `${n} ${l}: ${s}`).toBeLessThan(140); if (l === 'ar') expect(s, n).toMatch(/[\u0600-\u06ff]/); if (l === 'hi') expect(s, n).toMatch(/[\u0900-\u097f]/); }
    for (const [n, t] of every) expect(t.en.match(BANNED)?.[0], `${n}: ${t.en}`).toBeUndefined(); for (const s of words) expect(s.match(BANNED)?.[0], s).toBeUndefined();
  });
  test('Hindi lines of the player hold no gender', () => { for (const b of L) for (const l of said(b)) if (l.who === 'hero') expect(l.text.hi, b.id).not.toMatch(/(गया|गयी|गई|रहा|रही) (हूँ|था|थी)|(ता|ती) (हूँ|था|थी)(?=[ ।,]|$)|पाऊँग[ाी]/); });
  test('Arabic and Hindi for every text of a drive', () => { for (const s of words) for (const [l, main] of [['ar', ar], ['hi', hi]] as const) expect(OUTING_WORDS[l][s] ?? STORY_WORDS[l][s] ?? (main as Record<string, string>)[s], `${l}: ${s}`).toBeTruthy(); });
  test('who speaks in a scene stands in it, talks have a fair length', () => { for (const b of L) if (b.t === 'scene' || b.t === 'task') { expect(b.live ?? b.room, b.id).toBeTruthy(); for (const l of said(b)) expect(b.cast.some(c => c.who === l.who), `${b.id} ${l.who}`).toBe(true); if (b.t === 'scene') { expect(b.lines.length, b.id).toBeGreaterThanOrEqual(3); expect(b.lines.length, b.id).toBeLessThanOrEqual(12); } } else if (b.t === 'drive') { expect(b.retry, b.id).toBeTruthy(); expect(OUTING_MISSIONS.some(m => m.id === b.mission), b.id).toBe(true); } });
});

describe('rules of the evenings', () => {
  const en = (id: (typeof IDS)[number]) => (OUTING_BEATS[id] ?? []).flatMap(texts).map(t => t[1].en).join(' ');
  test('the club: juice at the wheel, taxi both ways, the fine is named, nothing sells alcohol', () => {
    expect(en('club')).toMatch(/limit at the wheel is zero/); expect(en('club')).toMatch(/20,000 to 100,000, prison, or both/); expect(en('club')).toMatch(/booked for the way back/); expect(en('club')).toMatch(/car stays shut until noon/);
    for (const [n, t] of every) expect(t.en, n).not.toMatch(/\b(beer|wine|vodka|whisky|cocktail|champagne|drunk)\b/i);
  });
  test('each way of going has its own beats, and one of them always plays', () => { for (const id of IDS) { const B = OUTING_BEATS[id]!; if (id === 'safari') { expect(B.every(b => !b.when)).toBe(true); continue; } for (const b of B) if (b.when) expect(b.when.choice, b.id).toBe('way'); for (const way of ['drive', 'taxi']) { const p = B.filter(b => !b.when || b.when.is.includes(way)); expect(p.some(b => b.t === 'drive'), `${id} ${way}`).toBe(way === 'drive'); expect(p.at(-1)!.t).toBe('card'); expect(p.some(b => b.t === 'scene' || b.t === 'task')).toBe(true); } } });
  test('the desert guide names the rules of the sand', () => { const s = en('safari'); for (const r of [/never go in alone/, /Two more cars/, /No belt, no dune/, /rubbish bag/, /Camels eat plastic/, /leave its home alone/, /air out/]) expect(s, String(r)).toMatch(r); });
});

describe('places', () => {
  let g: RoadGraph; beforeAll(async () => { g = await loadGraph(); });
  test('every place lies near a public road, every drive has a fair length', () => {
    for (const p of [OP.dhow, OP.deck, OP.beach, ...OUTING_MISSIONS.map(m => m.to)]) expect(g.snap(p.x, p.y)?.d ?? 999, p.name).toBeLessThan(120);
    for (const m of OUTING_MISSIONS) { const a = g.snap(m.from.x, m.from.y)!, b = g.snap(m.to.x, m.to.y)!, r = g.route(g.leaving(a, b), b); expect(r, m.id).toBeTruthy(); expect(r!.length, m.id).toBeGreaterThan(1500); expect(r!.length, m.id).toBeLessThan(15000); expect(m.reward).toBe(0); }
  });
  test('the card and the evening name the same place', () => { for (const [id, p] of [['dhow', OP.dhow], ['skydeck', OP.deck], ['beachclub', OP.beach]] as const) { const q = outings(newProfile('A')).find(q => q.id === id)!.at; expect(Math.hypot(q.x - p.x, q.y - p.y), id).toBeLessThan(150); } });
});
