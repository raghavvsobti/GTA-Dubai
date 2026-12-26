import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { RULES } from '../src/core/rules';
import type { Lang, Mission } from '../src/game/api';
import { ACHIEVEMENTS, ASSESSMENTS, CARS, GOOD, HAZARDS, JOURNEYS, LESSONS, P, PARKING, PROPERTIES, timed } from '../src/game/content';
import { dict, languages, missionText, t, tx, type Key } from '../src/ui/i18n';

const OTHER: Lang[] = ['ar', 'hi'], read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), manifest = JSON.parse(read('public/world/manifest.json'));
const own = (l: Lang) => dict(l).content ?? {}, shape = (s: string) => { let n = 0; return s.replace(/\d+(?:[.,]\d+)*/g, () => `{${n++}}`); };
/** Text that may stay as it is on a sign counts too, as long as someone put it in the list. */
const has = (s: string, l: Lang) => !!(own(l)[s] ?? own(l)[shape(s)]);
const missing = (lines: Iterable<string>) => OTHER.flatMap(l => [...new Set(lines)].filter(s => !has(s, l)).map(s => `${l}: ${s}`));
const holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join();
const fixed = [...JOURNEYS, ...LESSONS, ...ASSESSMENTS, ...HAZARDS, ...PARKING];
/** Half a year of daily and weekly drives. */
const dated: Mission[] = Array.from({ length: 182 }, (_, i) => timed(new Date(Date.UTC(2027, 0, 1 + i, 9)))).flat();

/** Every sentence the driving monitor can write, read from its source, with sample numbers. */
function details(): string[] {
  const src = read('src/core/rules.ts'), out = new Set<string>();
  for (const m of src.matchAll(/add\('\w+', /g)) {
    let i = m.index + m[0].length, depth = 0, part = ''; for (let quote = ''; i < src.length; i++) { const c = src[i]; if (quote) { if (c === quote) quote = ''; } else if (c === "'" || c === '`') quote = c; else if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) { if (!depth--) break; } else if (c === ',' && !depth) break; part += c; }
    for (const q of part.matchAll(/'([A-Z][^']+)'|`((?:\$\{(?:[^{}`]|\{[^}]*\})*\}|[^`])*)`/g)) {
      const s = q[1] ?? q[2], sides = /\$\{(?:k|side)\}/.test(s) ? ['left', 'right'] : [''], kinds = s.includes('${c.kind}') ? ['vehicle', 'object', 'barrier', 'building', 'kerb'].slice(0, 4) : [''], est = s.includes("' (estimated limit)'") ? ['', ' (estimated limit)'] : [''];
      for (const a of sides) for (const b of kinds) for (const c of est) out.add(s.replace(/\$\{est \?[^}]*\}/, c).replace(/\$\{(?:k|side)\}/g, a).replace('${c.kind}', b).replace(/\$\{[^}]*\}/g, '83'));
    }
  }
  return [...out];
}

describe('every text exists in three languages', () => {
  test('English, Arabic and Hindi are the languages', () => expect([...languages].sort()).toEqual(['ar', 'en', 'hi']));
  test('interface keys, with the same blanks', () => {
    const en = dict('en').ui, keys = Object.keys(en) as Key[]; expect(keys.length).toBeGreaterThan(300);
    for (const l of OTHER) { const d = dict(l).ui; expect(Object.keys(d).sort(), l).toEqual([...keys].sort()); for (const k of keys) { expect(d[k]?.trim(), `${l} ${k}`).toBeTruthy(); expect(holes(d[k]), `${l} ${k}`).toBe(holes(en[k])); } }
  });
  test('coach lines', () => { for (const l of OTHER) expect(Object.keys(dict(l).coach).sort(), l).toEqual(Object.keys(dict('en').coach).sort()); });
  test('missions, lessons, tests, hazards and parking', () => expect(missing(fixed.flatMap(m => [m.title, m.brief, ...m.objectives, ...m.hazards]))).toEqual([]));
  test('daily and weekly drives', () => {
    expect(missing(dated.flatMap(m => [m.brief, ...m.objectives, ...m.hazards]))).toEqual([]);
    for (const m of dated) { expect(missionText(m, 'ar').title, m.id).not.toMatch(/[A-Za-z]/); expect(missionText(m, 'hi').title, m.id).toMatch(/[\u0900-\u097f]/); expect(missionText(m, 'en').title, m.id).toBe(m.title); }
  });
  test('achievements and praise', () => expect(missing([...ACHIEVEMENTS.map(a => a.name), ...Object.values(GOOD)])).toEqual([]));
  test('cars and homes', () => expect(missing([...CARS, ...PROPERTIES].flatMap(c => [c.name, c.blurb]))).toEqual([]));
  test('places carry the Arabic name of the sign', () => { for (const [k, p] of Object.entries(P)) expect(p.ar, k).toMatch(/[\u0600-\u06ff]/); });
  test('rules the game checks: title, reason and note', () => expect(missing(RULES.filter(r => r.detector).flatMap(r => [r.title, r.explanation, r.penalty?.note ?? '']).filter(Boolean))).toEqual([]));
  test('advice after a mistake', () => { const src = read('src/core/rules.ts'), fix = src.slice(src.indexOf('const FIX'), src.indexOf('};', src.indexOf('const FIX'))), lines = [...fix.matchAll(/: '([^']+)'/g)].map(m => m[1]); expect(lines.length).toBeGreaterThan(20); expect(missing([...lines, ...[...src.matchAll(/\?\? '([A-Z][^']+)'/g)].map(m => m[1])])).toEqual([]); });
  test('what happened', () => { const d = details(); expect(d.length).toBeGreaterThan(35); expect(missing(d)).toEqual([]); });
  test('toll gates, map notes and offline areas', () => { const areas = [...read('src/game/offline.ts').matchAll(/\['[a-z]+', '([A-Z][^']+)'/g)].map(m => m[1]); expect(areas.length).toBeGreaterThan(8); expect(missing([...manifest.salik.map((s: { name: string }) => s.name), ...manifest.known, ...areas])).toEqual([]); });
  test('server answers', () => {
    const lines = [...read('server/auth.ts').matchAll(/return '([A-Z][^']+)'/g), ...read('server/app.ts').matchAll(/'(?:login_failed|name_unavailable)', '([^']+)'/g)].map(m => m[1]); lines.push('Too many attempts. Try again later.', 'The request is not valid.'); expect(lines.length).toBeGreaterThan(7); expect(missing(lines)).toEqual([]);
  });
  test('loading steps have a line', () => { for (const m of read('src/game/game.ts').matchAll(/(?:step\(|stage: )'([a-z]+)'/g)) expect(dict('en').ui[`load_${m[1]}` as Key], m[1]).toBeTruthy(); });
});

describe('translation rules', () => {
  test('blanks match the English line and no line is empty', () => { for (const l of OTHER) for (const [k, v] of Object.entries(own(l))) { expect(v.trim(), `${l}: ${k}`).toBeTruthy(); expect(holes(v), `${l}: ${k}`).toBe(holes(k)); } });
  test('Arabic lines are in Arabic', () => { for (const [k, v] of Object.entries(own('ar'))) expect(v, k).toMatch(/[\u0600-\u06ff]/); });
  test('no dead lines: Arabic and Hindi hold the same list', () => expect(Object.keys(own('ar'))).toEqual(Object.keys(own('hi'))));
  test('numbers keep their place', () => { expect(tx('83 km/h on a 60 km/h road', 'hi')).toBe('60 किमी/घं की सड़क पर 83 किमी/घं'); expect(tx('1.1 s behind the car ahead', 'ar')).toContain('1.1'); });
  test('the estimate note follows the sentence', () => expect(tx('Left the road (estimated road data)', 'hi')).toBe('सड़क से उतर गए (सड़क का अनुमानित डेटा)'));
  test('unknown text stays in English', () => { for (const l of languages) expect(tx('A line nobody translated', l)).toBe('A line nobody translated'); expect(t('replay', 'xx' as Lang)).toBe('Replay'); });
});

test('every option of the settings has its words', () => {
  const src = read('src/ui/screens/Settings.tsx'), found = [...src.matchAll(/opts\(\[([^\]]+)\] as const, '(\w+)'\)/g)].flatMap(m => m[1].split(',').map(x => `${m[2]}_${x.trim().replace(/'/g, '')}`)); expect(found.length).toBeGreaterThan(40);
  for (const l of ['en', ...OTHER] as Lang[]) expect(found.filter(k => t(k as Key, l) === k)).toEqual([]);
});
