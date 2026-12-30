// Preserve the original full sideload assets and stage an install-time Play asset pack.
import { cpSync, mkdirSync, readdirSync, rmSync, existsSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'android/app/src/main/assets');
const base = join(root, 'android/play-generated/base-assets');
const pack = join(root, 'android/ddmedia/src/main/assets');
const paths = ['public/assets/models', 'public/assets/textures'];
for (const p of ['public/index.html', ...paths]) if (!existsSync(join(src, p))) throw new Error('Missing synced asset: ' + p);
rmSync(base, {recursive:true,force:true}); rmSync(pack, {recursive:true,force:true});
cpSync(src, base, {recursive:true});
for (const p of paths) {
  mkdirSync(dirname(join(pack,p)), {recursive:true});
  cpSync(join(src,p), join(pack,p), {recursive:true});
  rmSync(join(base,p), {recursive:true});
}
const files = (dir, prefix = '') => readdirSync(dir, {withFileTypes:true}).flatMap(e => {
  const name = prefix + e.name;
  return e.isDirectory() ? files(join(dir,e.name),name+'/') : [name];
});
const expected = files(src).sort();
const got = [...files(base), ...files(pack)].sort();
if (expected.length !== got.length || expected.some((name,i)=>name!==got[i])) throw new Error('Play asset staging lost or duplicated files');
for (const name of expected) {
  const dest = existsSync(join(base,name)) ? join(base,name) : join(pack,name);
  if (statSync(join(src,name)).size !== statSync(dest).size) throw new Error('Asset copy length mismatch: ' + name);
}
console.log('Install-time pack staged; preserved all '+expected.length+' asset paths including app shell and map.');
