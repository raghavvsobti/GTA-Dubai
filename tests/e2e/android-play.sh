#!/usr/bin/env bash
# Install the Play-style debug split with install-time assets, using disposable CI emulator only.
set -euo pipefail
APKS="${RUNNER_TEMP:-/tmp}/yalla-drift-debug.apks"
BUNDLE=android/app/build/outputs/bundle/debug/app-debug.aab
JAR="${RUNNER_TEMP}/bundletool.jar"
java -jar "$JAR" build-apks --bundle="$BUNDLE" --output="$APKS" --connected-device --overwrite --local-testing
java -jar "$JAR" install-apks --apks="$APKS"
DD_ANDROID_ALREADY_INSTALLED=1 DD_CHECK_PLAY_PACK=1 DD_SMOKE_DIR=android-smoke/play bash tests/e2e/android.sh
