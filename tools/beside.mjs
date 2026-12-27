import { rolldown } from 'rolldown'; import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const file = join(mkdtempSync(join(tmpdir(), 'beside-')), 'beside.mjs'), b = await rolldown({ input: 'tools/beside.ts', platform: 'node' }); await b.write({ file, format: 'esm' }); await import(file);
