import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';

const at = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url)), OURS = at('public/assets/textures/basis/'), THREE = at('node_modules/three/examples/jsm/libs/basis/');
/** Loads a decoder. strict = code from strings throws, as our Content-Security-Policy does in the browser. */
async function load(dir: string, strict: boolean): Promise<any> {
  const box = { module: { exports: {} as any }, exports: {}, require: createRequire(import.meta.url), process, console, WebAssembly, TextDecoder, URL, __filename: `${dir}basis_transcoder.js`, __dirname: dir };
  runInNewContext(`${readFileSync(`${dir}basis_transcoder.js`, 'utf8')};module.exports=BASIS`, box, { contextCodeGeneration: { strings: !strict, wasm: true } }); const m = await box.module.exports({ wasmBinary: readFileSync(`${dir}basis_transcoder.wasm`) }); m.initializeBasis(); return m;
}
const find = (dir: string): string[] => readdirSync(at(dir), { withFileTypes: true }).flatMap(e => e.isDirectory() ? find(`${dir}/${e.name}`) : e.name.endsWith('.ktx2') ? [`${dir}/${e.name}`] : []);
function decode(m: any, file: string, format: number) {
  const k = new m.KTX2File(new Uint8Array(readFileSync(at(file)))); try { if (!k.isValid() || !k.startTranscoding()) throw new Error('not valid'); const i = k.getImageLevelInfo(0, 0, 0), out = new Uint8Array(k.getImageTranscodedSizeInBytes(0, 0, 0, format)); if (!k.transcodeImage(out, 0, 0, 0, format, 0, -1, -1)) throw new Error('not decoded'); return { w: i.width, h: i.height, bytes: Buffer.from(out) }; } finally { k.close(); k.delete(); }
}
it('the texture decoder works under our Content-Security-Policy and gives the same pixels as the original', async () => {
  await expect(load(THREE, true)).rejects.toThrow(/strings/); const ours = await load(OURS, true), original = await load(THREE, false), files = find('public/assets').sort((a, b) => readFileSync(at(a)).length - readFileSync(at(b)).length).slice(0, 4); expect(files.length).toBe(4);
  for (const f of files) for (const format of [3, 13]) { const a = decode(ours, f, format), b = decode(original, f, format); expect([a.w, a.h]).toEqual([b.w, b.h]); expect(a.bytes.length).toBeGreaterThan(100); expect(a.bytes.equals(b.bytes), `${f} ${format}`).toBe(true); }
});
