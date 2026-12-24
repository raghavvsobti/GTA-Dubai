# Deployment

## Platform matrix

A platform counts as **tested** only when its packaged build started and drove the car in an automated run. No platform has a test on a real device yet.

| Platform | Package | Built | Automated run | Real device |
|---|---|---|---|---|
| Web, Chromium | static files | yes | Tested: full 8.2 km drive, recovery after a crash and after a lost graphics context | no |
| PWA, offline start | same files | yes | Tested: starts without a connection | no |
| Linux x64 | AppImage | yes | Tested: starts and drives | no |
| Windows x64 | installer and zip | yes | Tested: starts and drives | no |
| macOS | dmg and zip, unsigned | yes | **Not proven yet.** The app opened but found no 3D graphics, because the test forced a software renderer that Apple chips lack. Fixed, then GitHub had no free Mac for the repeat | no |
| Android | debug APK, unsigned AAB | yes | Tested on an Android 14 emulator: starts and drives | no |
| iOS and iPadOS | simulator app | yes | **Not proven yet.** The app opened on an iPhone 17 Pro simulator, then lost its graphics context. The game now recovers from this. The repeat waits for a free Mac | no |
| Web, Safari and Firefox | same files | yes | not tested | no |

Runs: GitHub Actions `51677975146` for web, Linux, Windows and Android, `51667814375` for macOS and iOS, 24 December 2026. All runs used a software renderer, so they say nothing about frame rate.

## Get the builds

Open the Actions tab on GitHub, pick the newest `build` run and download the artifacts. GitHub keeps them for 14 days.

## Web and PWA

1. `npm ci`
2. `npm run build`
3. Upload `dist/` to any static host.

The folder holds 230 MB, 90 MB of it map tiles. The host needs HTTPS, or the offline mode stays off. Serve `.gz` tiles as plain files, without a `Content-Encoding` header. Let the browser keep files under `assets/` for a year. Let it check `index.html` and `sw.js` on each visit.

Free hosts limit file count and traffic. Read `INFRASTRUCTURE_COSTS.md` before you pick one.

## Server, optional

The game runs without a server. You need one for cloud saves, shared corrections and the admin tool.

1. Install Node 22 or newer.
2. `npm run build`
3. `node server/admin-cli.ts create-admin <user>` creates the first admin. It reads the password from the terminal.
4. `npm run server`
5. Put a reverse proxy with HTTPS in front of port 8787.

| Variable | Default | Use |
|---|---|---|
| `DD_HOST` | `127.0.0.1` | Address to listen on |
| `DD_PORT` | `8787` | Port |
| `DD_DB` | `server/data/drive-dubai.db` | Database file. Back it up |
| `DD_DIST` | `dist` | Game files |
| `DD_WORLD` | `public/world` | Map files |
| `DD_CORRECTIONS` | `data/overrides/corrections.json` | Approved map corrections |
| `DD_CORS_ORIGINS` | empty | Other sites with access, split by commas |
| `DD_TRUST_PROXY` | off | Set `1` behind your own proxy only |
| `DD_LOG` | on | Set `0` for silence |

## Desktop

1. `npm run build`
2. `npx electron-builder` on the target system. Files land in `release/`.
3. Test the package: start it with `--smoke`. It drives for three seconds, prints `SMOKE PASS` and quits.

The packages carry no signature. Windows and macOS show a warning on first start.

- **Windows:** buy a code signing certificate, then set `CSC_LINK` and `CSC_KEY_PASSWORD`.
- **macOS:** join the Apple Developer Program, remove `identity: null` from `electron-builder.yml`, then sign and notarise.

## Android

1. Install Android Studio and Java 21. The Capacitor tool needs Node 24.
2. `npm run build`, `node tools/mobile.mjs`, `npx cap sync android`
3. `cd android && ./gradlew assembleDebug bundleRelease`

For the Play Store, create an upload key and sign the AAB. Keep the key out of the repository.

## iOS and iPadOS

1. Use a Mac with Xcode and Node 24.
2. `npm run build`, `node tools/mobile.mjs`, `npx cap sync ios`
3. Open `ios/App/App.xcodeproj`, pick your team, run.

A real iPhone needs an Apple account for signing. The App Store needs the paid programme.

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
