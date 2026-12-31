// Fewer triangles for a mesh of people_outfit.py: the corners that stay keep their place, picture and bones. usage: node people_thin.mjs IN.bin OUT.bin COUNT [COUNT ...]   IN = n, t, then n * 8 floats (place, normal, uv) and t * 3 indices
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { MeshoptSimplifier } = createRequire(process.cwd() + '/package.json')('meshoptimizer'); await MeshoptSimplifier.ready;
const [src, out, ...want] = process.argv.slice(2), b = readFileSync(src), n = b.readUInt32LE(0), t = b.readUInt32LE(4), cut = (a, z) => b.buffer.slice(b.byteOffset + a, b.byteOffset + z), F = new Float32Array(cut(8, 8 + n * 32)), I = new Uint32Array(cut(8 + n * 32, 8 + n * 32 + t * 12)), P = new Float32Array(n * 3), A = new Float32Array(n * 5), parts = [];
for (let i = 0; i < n; i++) { P.set(F.subarray(i * 8, i * 8 + 3), i * 3); A.set(F.subarray(i * 8 + 3, i * 8 + 8), i * 5); }
let from = I; for (const w of want) { if (+w * 3 < from.length) [from] = MeshoptSimplifier.simplifyWithAttributes(from, P, 3, A, 5, [.5, .5, .5, .1, .1], null, +w * 3, .5, []); parts.push(new Uint32Array([from.length / 3]), from); console.log('thin', t, '->', from.length / 3); }
writeFileSync(out, Buffer.concat(parts.map(p => Buffer.from(p.buffer, p.byteOffset, p.byteLength))));
