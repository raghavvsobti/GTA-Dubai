#!/usr/bin/env bash
# Installs the APK, starts it on the emulator and asks the page, through the WebView debug port, whether the game runs.
set -euo pipefail
mkdir -p android-smoke; adb install -r android/app/build/outputs/apk/debug/app-debug.apk; adb shell am start -n ae.drivedubai.app/.MainActivity
for i in $(seq 60); do S=$(adb shell "cat /proc/net/unix" | grep -o 'webview_devtools_remote_[0-9]*' | head -1 || true); [ -n "$S" ] && break; sleep 2; done; adb forward tcp:9333 "localabstract:$S"
node tests/e2e/webview.mjs 9333 || R=$?; adb exec-out screencap -p > android-smoke/screen.png; adb logcat -d -t 400 > android-smoke/logcat.txt; exit "${R:-0}"
