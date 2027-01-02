import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import en from '../src/ui/lang/en';
import { readProfile, newProfile } from '../src/game/save';
const N = JSON.parse(readFileSync('tools/name.json', 'utf8')) as Record<'name' | 'ar' | 'hi' | 'slug' | 'id', string>, text = (f: string) => readFileSync(f, 'utf8');
it('carries one name in the game and in every app', () => {
  expect(en.ui.app).toBe(N.name); expect(text('src/ui/lang/ar.ts')).toContain(`app: '${N.ar}'`); expect(text('src/ui/lang/hi.ts')).toContain(`app: '${N.hi}'`);
  expect(text('index.html')).toContain(`<title>${N.name}</title>`); const web = JSON.parse(text('public/app.webmanifest')); expect([web.name, web.short_name]).toEqual([N.name, N.name]);
  const cap = JSON.parse(text('capacitor.config.json')); expect([cap.appId, cap.appName]).toEqual([N.id, N.name]);
  expect(text('electron-builder.yml')).toContain(`appId: ${N.id}\nproductName: ${N.name}\n`); expect(text('android/app/src/main/res/values/strings.xml')).toContain(`<string name="app_name">${N.name}</string>`);
  expect(text('android/app/build.gradle')).toContain(`applicationId "${N.id}"`); expect(existsSync(`android/app/src/main/java/${N.id.replaceAll('.', '/')}/MainActivity.java`)).toBe(true); expect(text('ios/App/App/Info.plist')).toContain(`<string>${N.name}</string>`);
});
it('reads a save that was exported under the first name', () => {
  const p = { ...newProfile('Sara'), money: 4321 }; expect(readProfile(JSON.stringify({ app: ['drive', 'dubai'].join('-') /* in parts, so tools/rename.mjs leaves it alone */, v: 1, profile: p }))).toMatchObject({ name: 'Sara', money: 4321 });
});
