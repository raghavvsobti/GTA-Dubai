#!/usr/bin/env bash
# Both lanes run only on the job's disposable emulator. The second install is clean.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "$(adb get-serialno)" == emulator-* ]] || { echo "Disposable CI emulator required"; exit 1; }
DD_APK="$(ls yalla-drift-*-android.apk)" DD_OFFLINE=1 DD_SMOKE_DIR=android-smoke/sideload bash tests/e2e/android.sh
adb shell cmd connectivity airplane-mode disable
adb shell am force-stop app.yalladrift
adb forward --remove tcp:9333 || true
adb uninstall app.yalladrift
bash tests/e2e/android-play.sh
