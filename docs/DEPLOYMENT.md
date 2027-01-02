# Deployment

## Platform matrix

A platform counts as **tested** only when its packaged build started and drove the car in an automated run. No platform has a test on a real device yet.

| Platform | Package | Built | Automated run | Real device |
|---|---|---|---|---|
| Web, Chromium | static files | yes | Tested: full 8.2 km drive, recovery after a crash and after a lost graphics context | no |
| PWA, offline start | same files | yes | Tested: after the download it starts and drives without a connection | no |
| Linux x64 | AppImage | yes | Tested: starts and drives | no |
| Windows x64 | installer (EXE) | yes | Tested without a network: installs, starts, drives, uninstalls | no |
| macOS, Apple chip and Intel | one universal DMG, signed without a certificate | yes | Tested without a network on an Apple chip: starts and drives. On an Intel chip it only starts: the build machines with such a chip draw no 3D picture | no |
| Android | APK, unsigned AAB | yes | Tested on an Android 14 emulator in flight mode: starts and drives. Not tested on a real phone | no |
| iOS and iPadOS | simulator app | yes | **Start screen only.** The app installs, opens and shows its start screen on an iPhone 17 Pro simulator. No test has driven a car on iOS yet | no |
| Web, Safari and Firefox | same files | yes | not tested | no |

Runs: GitHub Actions `51717054241` for all platforms, 25 December 2026. All runs used a software renderer, so they say nothing about frame rate.

## Get the builds

Open the Actions tab on GitHub, pick the newest `build` run and download `yalla-drift-<version>-...exe`, `.dmg` or `.apk`. They need a GitHub sign-in and stay for 30 days.

To publish them, wait until the `build` run of a commit is green, then publish a release on GitHub with a new tag such as `v0.24.0` on that branch. `release.yml` fills it within minutes with the checked files and the notes from `.github/release-notes.md`, and downloads each one again without a sign-in. The links `releases/latest/download/Yalla-Drift-Windows.exe`, `-Mac.dmg` and `-Android.apk` always lead to the newest version.

Each app holds the whole game: every picture level and all three voices, about 600 MB before the system parts. The download screen of the web game does not show in an app, and the checks fail when an app asks the internet for anything.

## Web and PWA

1. `npm ci`
2. `npm run build`
3. Upload `dist/` to any static host.

The folder holds about 280 MB in 15,100 files. The host needs HTTPS, or the offline mode stays off. Serve `.gz` tiles as plain files, without a `Content-Encoding` header. Let the browser keep files under `assets/` for a year. Let it check `index.html` and `sw.js` on each visit.

Free hosts limit file count and traffic. Read `INFRASTRUCTURE_COSTS.md` before you pick one.

## Server, optional

The game runs without a server. You need one for accounts, shared corrections and the admin tool. There are two ways: game and API together on Vercel with a PostgreSQL database, or your own Node server.

`ACCOUNTS.md` tells what the server stores.

### Game and accounts on Vercel

Nobody has deployed this yet. `vercel build` ran on a part of the map and packed the function. The same entry passed the account tests against PostgreSQL 16.

1. **Database.** Create a free project at [Neon](https://neon.com) in the region Frankfurt. Copy the *pooled* connection string. It starts with `postgresql://` and ends with `sslmode=require`.
2. **Project.** In Vercel choose *Add New, Project* and import the Git repository. `vercel.json` sets the commands, the folder, the region and the headers. Change nothing there.
   The production branch is `main`. Vercel builds only commits with `[deploy]` in the message. If Vercel hands over no message, it builds.
3. **Variable.** Add `DATABASE_URL` with the connection string, as a secret, for Production. Give Preview another database, or leave it out there.
4. **Deploy.** The build takes the map from the repository. The first call makes the tables.
5. **Check.** `https://your-site/api/v1/health` answers `{"ok":true}`. The code `setup` means that the variable is missing. The code `database` means that the address is wrong or the database is down.
6. **Admin, optional.** Run `DATABASE_URL='...' node server/admin-cli.ts create-admin <user>` on your computer.

Without `DATABASE_URL` the game still works. The account screen then says that this server has no accounts and offers to play without one.

Import from Git, do not upload with the command line tool. The tool takes at most 15,000 source files, and 100 MB on the free plan. The repository has about 15,650 files, the build output about 15,100 files and 280 MB. [Vercel names no upper limit for the files of a build](https://vercel.com/docs/limits).

Not available on Vercel: publish and rollback of map corrections, and uploads of driving rules. They need files on a disk and answer 501. Do them on a local server and commit the file.

| Free plan | Holds | When it is used up |
|---|---|---|
| [Vercel Hobby](https://vercel.com/docs/plans/hobby) | 100 GB transfer, 1 million requests, 1 million function calls a month. **Only for personal use that earns no money** | Vercel pauses the project. Pro costs $20 a month |
| [Neon Free](https://neon.com/docs/introduction/plans) | 100 compute hours and 5 GB transfer a month. The plan page says 1 GB storage, an older page 0.5 GB. Sleeps after 5 minutes, the first call then takes longer | The database stops until next month. The Launch plan bills by use |

Each map tile is a request, so requests run out before transfer does. `INFRASTRUCTURE_COSTS.md` has the numbers per player. If the traffic grows, move the map files to Cloudflare R2, which [bills no transfer](https://developers.cloudflare.com/r2/pricing/).

**The full download.** Before the first drive the web game brings all its files to the device: about 250 MB on a weak device, 295 MB on a phone, 320 MB on a computer and 470 MB on a computer with a strong graphics card. That is 140 to 260 requests, because `vite build` packs small files into boxes (`tools/shelf.ts`, `assets/box-*.bin`). 100 GB are about 340 first visits on a phone or 210 on a strong computer. Later visits cost almost nothing, and a release costs each player the changed files. `assets/shelf-*.json` lists every file with the hash of its content, `src/game/stock.ts` downloads, `tools/sw.js` hands the files out. On Android `src/game/back.ts` hands the download to the browser (Background Fetch), which goes on when nobody looks at the page; `tests/e2e/back.mjs` tries that on an emulator. Chromium announced its end in November 2025 and took that back in December 2025. Should it go one day, the download stays with the page as on an iPhone. The packed apps do not hold the boxes. Tests skip the download with `?test`, `?test&stock` shows it.

We read these limits on 25 December 2026 in search results that quote the linked pages, because the pages did not open from the build machine. Open them once before you decide.

### Other databases

Another PostgreSQL works with the same variable. We tested version 16 only. [Supabase Free](https://supabase.com/pricing) has 500 MB and pauses after a week without use. Use its *transaction pooler* address. The free database of Render ends after 30 days, so it does not suit saves.

### Your own server

One small Linux machine serves game, API and SQLite, and has no limit on files. It costs what the machine costs.

1. Install Node 22 or newer.
2. `npm run build`
3. `node server/admin-cli.ts create-admin <user>` creates the first admin. It reads the password from the terminal.
4. `npm run server`
5. Put a reverse proxy with HTTPS in front of port 8787.

| Variable | Default | Use |
|---|---|---|
| `DD_HOST` | `127.0.0.1` | Address to listen on |
| `DD_PORT` | `8787` | Port |
| `DATABASE_URL` | empty | PostgreSQL address. Empty means the file below |
| `DD_DB` | `server/data/drive-dubai.db` | Database file. Back it up |
| `DD_DIST` | `dist` | Game files |
| `DD_WORLD` | `public/world` | Map files |
| `DD_CORRECTIONS` | `data/overrides/corrections.json` | Approved map corrections |
| `DD_CORS_ORIGINS` | empty | Other origins with access, split by commas. Packed apps: `dd://app,https://localhost,capacitor://localhost` |
| `DD_TRUST_PROXY` | off | Set `1` behind your own proxy only |
| `DD_SECRET` | from `DATABASE_URL` | Hides addresses in the rate limits. Set a long random text |
| `DD_LOG` | on | Set `0` for silence |

## Desktop

1. `npm run build`
2. `npx electron-builder` on the target system. Files land in `release/`.
3. Test the package: start it with `--smoke`. It drives for three seconds, prints `SMOKE PASS` and quits.

The packages carry no certificate, so Windows and macOS warn on the first start.

- **Windows** shows "Windows protected your PC". The player picks *More info*, then *Run anyway*. To sign, buy a code signing certificate, then set `CSC_LINK` and `CSC_KEY_PASSWORD`. New certificates warn too until enough people have installed the app. The Microsoft Store signs an MSIX package itself.
- **macOS** says "Yalla Drift Not Opened. Apple could not verify it is free of malware", seen on macOS 15 and 26. The player picks *Done*, opens *System Settings, Privacy & Security* and picks *Open Anyway*. The app is signed with `identity: '-'`, which needs no account. Without that a downloaded app counts as damaged and has no way in. To remove the warning, join the Apple Developer Program, set the identity, then sign and notarise.

## Android

1. Install Android Studio and Java 21. The Capacitor tool needs Node 24.
2. `npm run build`, `node tools/mobile.mjs`, `npx cap sync android`
3. `cd android && ./gradlew assembleSideload bundleRelease`

`assembleSideload` makes the APK that players install by hand. Android installs an update only when the same key signed it, so keep one key for all versions. The workflow takes it from the secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`. Without them each build gets a throwaway key, and a player has to remove the old app first, which deletes the progress on the device.

For the Play Store, create an upload key and sign the AAB. Keep the key out of the repository.

## iOS and iPadOS

1. Use a Mac with Xcode and Node 24.
2. `npm run build`, `node tools/mobile.mjs`, `npx cap sync ios`
3. Open `ios/App/App.xcodeproj`, pick your team, run.

A real iPhone needs an Apple account for signing. The App Store needs the paid programme.

## Another name

`tools/name.json` holds the name in three languages, the slug for file names and the app id. `node tools/rename.mjs` changes it everywhere at once: game, apps, server, map desk and docs. Progress in the browser, save files and recovery codes stay readable. Choose the app id before the first release and keep it after that.

## Map release

1. Build the new map as `GIS_PIPELINE.md` describes.
2. `python pipeline/update.py validate` checks it. Do not publish when a check fails.
3. Build and upload the site. Players get the new map on the next visit.
4. To go back, use the `rollback` command of the same tool and upload again.

## Before you charge money

- A lawyer checks rule texts, building images, data licences and consumer law.
- Write a privacy policy and terms.
- Keep the credits screen. The OpenStreetMap licence requires it.
- Never suggest a link to the RTA or the police.

## Texture decoder and the Content-Security-Policy

The policy forbids code built from strings. The KTX2 decoder of three.js needs such code, so `public/assets/textures/basis/` holds a changed copy. After an update of three, run `node tools/basis.mjs` and `npx vitest run tests/basis.test.ts`. Do not add `'unsafe-eval'` to the policy. `vite preview` sends the headers of `vercel.json`, so tests on it meet the same policy.
