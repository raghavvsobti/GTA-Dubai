#!/usr/bin/env bash
# Installs the APK, starts it on the emulator and asks the page, through the WebView debug port, whether the game runs.
# The emulator has no graphics chip, so the screen is small here.
set -euo pipefail
mkdir -p android-smoke; adb shell wm size 480x960; adb shell wm density 200; adb logcat -c || true
adb install -r android/app/build/outputs/apk/debug/app-debug.apk; adb shell am start -n ae.drivedubai.app/.MainActivity
for i in $(seq 60); do S=$(adb shell "cat /proc/net/unix" | grep -o 'webview_devtools_remote_[0-9]*' | head -1 || true); [ -n "$S" ] && break; sleep 2; done; adb forward tcp:9333 "localabstract:$S"
R=0; node tests/e2e/webview.mjs 9333 || R=$?
adb exec-out screencap -p > android-smoke/screen.png || true; adb logcat -d > android-smoke/logcat.txt || true
echo '--- app log'; grep -iE 'chromium|capacitor|fatal|lowmemorykiller|am_crash|am_proc_died|render process|ae\.drivedubai' android-smoke/logcat.txt | cut -c1-260 | tail -60 || true
exit "$R"
