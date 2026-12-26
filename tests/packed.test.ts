import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { packed } from '../src/core/paths';

// Phone apps carry the map files under another ending (tools/mobile.mjs), because Android unpacks .gz files at build time. A fetch that names .gz itself finds nothing there.
const files = (readdirSync('src', { recursive: true }) as string[]).filter(f => /\.tsx?$/.test(f) && !/(^|\/)dev\//.test(f));
test('every map file is asked for by the name it has in the phone apps', () => {
  const bad = files.flatMap(f => readFileSync(`src/${f}`, 'utf8').split('\n').flatMap((l, i) => /fetch\([^;]*\.gz['"`]/.test(l) && !l.includes('packed(') ? [`${f}:${i + 1}`] : []));
  expect(bad).toEqual([]);
});
test('the ending changes only in the apps', () => {
  expect(packed('rail.json.gz')).toBe('rail.json.gz'); (globalThis as { DD_PACK?: string }).DD_PACK = '.pack';
  try { expect(packed('rail.json.gz')).toBe('rail.json.pack'); } finally { delete (globalThis as { DD_PACK?: string }).DD_PACK; }
});
