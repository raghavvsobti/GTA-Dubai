#!/usr/bin/env bash
# Local, opt-in Play upload candidate. Never installs, deploys, or submits.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${DD_PLAY_KEYSTORE:?Absolute upload keystore path required}"
: "${DD_PLAY_STORE_PASSWORD:?Upload store password required}"
: "${DD_PLAY_KEY_ALIAS:?Upload alias required}"
: "${DD_PLAY_KEY_PASSWORD:?Upload key password required}"
: "${DD_PLAY_VERSION_CODE:?Choose a new positive version code}"
: "${DD_PLAY_VERSION_NAME:?Choose version name}"
: "${BUNDLETOOL_JAR:?Absolute path to official bundletool jar required}"
[[ "$DD_PLAY_KEYSTORE" = /* && -f "$DD_PLAY_KEYSTORE" && -f "$BUNDLETOOL_JAR" ]]
npm ci
npm run typecheck
npx vite build
node tools/mobile.mjs
npx cap sync android
node tools/play-assets.mjs
(cd android; DD_PLAY_RELEASE=1 ./gradlew --no-daemon --stacktrace --max-workers=2 -Dorg.gradle.jvmargs=-Xmx4g clean bundleRelease)
bundle=android/app/build/outputs/bundle/release/app-release.aab
test -s "$bundle"
jarsigner -verify "$bundle"
java -jar "$BUNDLETOOL_JAR" validate --bundle="$bundle"
manifest="$(mktemp)"
packManifest="$(mktemp)"
trap 'rm -f "$manifest" "$packManifest"' EXIT
java -jar "$BUNDLETOOL_JAR" dump manifest --bundle="$bundle" > "$manifest"
java -jar "$BUNDLETOOL_JAR" dump manifest --bundle="$bundle" --module=ddmedia > "$packManifest"
python3 tools/check-play-aab.py "$bundle" "$manifest" --pack-manifest "$packManifest" --expected-version-code "$DD_PLAY_VERSION_CODE" --expected-version-name "$DD_PLAY_VERSION_NAME"
java -jar "$BUNDLETOOL_JAR" dump config --bundle="$bundle"
echo "Upload candidate: $bundle (not submitted). Confirm signer, actual Play download size and test device compatibility."
