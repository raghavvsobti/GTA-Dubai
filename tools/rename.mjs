// Gives the game another name, everywhere at once. tools/name.json holds the name of now, tests/name.test.ts checks that the main places agree with it.
//   node tools/rename.mjs "<name>" "<Arabic>" "<Hindi>" <slug> <app id>
// The slug goes into the names of files: saves, photos, installers. The app id has to stay once an app is published: with another id a phone takes it for another app.
// What players have stays readable: no key of the browser storage carries the name, and the mark in a save file is not checked.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
const FILE = 'tools/name.json', was = JSON.parse(readFileSync(FILE, 'utf8')), [name, ar, hi, slug, id] = process.argv.slice(2), now = { name, ar, hi, slug, id };
if (!id || !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(slug) || !/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/.test(id)) { console.error('node tools/rename.mjs "<name>" "<Arabic>" "<Hindi>" <slug> <app id>'); process.exit(1); }
/** History, map and things with an address or a place on a disk of their own. */
const LEAVE = /^(docs\/CHANGELOG\.md|public\/world\/|landing\/|tools\/name\.json|tools\/rename\.mjs)/, esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), dots = s => s.replaceAll('.', '\\.');
const SLUG = new RegExp(`(?<![\\w-])${esc(was.slug)}(?!\\.db|\\.vercel|-tech|\\w)`, 'g'), path = i => `android/app/src/main/java/${i.replaceAll('.', '/')}/MainActivity.java`;
let n = 0; for (const f of execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0')) {
  if (!f || LEAVE.test(f) || !existsSync(f) || !/\.(ts|tsx|css|mjs|cjs|js|json|webmanifest|html|md|yml|xml|gradle|java|py|sh|txt|plist|pbxproj)$/.test(f)) continue;
  const t = readFileSync(f, 'utf8'), u = t.replaceAll(was.id, now.id).replaceAll(dots(was.id), dots(now.id)).replaceAll(was.name, now.name).replaceAll(was.ar, now.ar).replaceAll(was.hi, now.hi).replace(SLUG, now.slug);
  if (u !== t) { writeFileSync(f, u); console.log(f); n++; }
}
if (was.id !== now.id) { const a = path(was.id), b = path(now.id); mkdirSync(dirname(b), { recursive: true }); renameSync(a, b); for (let d = dirname(a); ; d = dirname(d)) { try { rmdirSync(d); } catch { break; } } }
writeFileSync(FILE, JSON.stringify(now, null, 2) + '\n'); console.log(`${was.name} is now ${now.name} in ${n} files`);
