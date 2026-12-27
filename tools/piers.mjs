import { rolldown } from 'rolldown'; import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const file = join(mkdtempSync(join(tmpdir(), 'piers-')), 'piers.mjs'), b = await rolldown({ input: 'tools/piers.ts', platform: 'node' }); await b.write({ file, format: 'esm' }); await import(file);
