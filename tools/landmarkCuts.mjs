import { rolldown } from 'rolldown'; import { unlinkSync } from 'node:fs'; import { join } from 'node:path';
// The bundle lies beside this file, so that tests/util.ts finds the world data.
const file = join(process.cwd(), 'tools/.landmarkCuts.bundle.mjs'), b = await rolldown({ input: 'tools/landmarkCuts.ts', platform: 'node', external: /^(@gltf-transform|draco3d)/ }); await b.write({ file, format: 'esm' }); try { await import(file); } finally { unlinkSync(file); }
