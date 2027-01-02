#!/usr/bin/env bash
# Installs the APK, starts it on the emulator and asks the page, through the WebView debug port, whether the game runs.
# The emulator has no graphics chip, so the screen is small here.
set -euo pipefail
SMOKE_DIR="${DD_SMOKE_DIR:-android-smoke}"
mkdir -p "$SMOKE_DIR"; adb shell wm size 480x960; adb shell wm density 200; adb logcat -c || true
if [[ "${DD_ANDROID_ALREADY_INSTALLED:-0}" != 1 ]]; then adb install -r "${DD_APK:-android/app/build/outputs/apk/debug/app-debug.apk}"; fi
# The packed game holds all of its files, so it has to run in flight mode.
if [[ "${DD_OFFLINE:-0}" == 1 ]]; then
  adb shell cmd connectivity airplane-mode enable; sleep 5
  if adb shell 'ping -c 1 -W 3 8.8.8.8' >/dev/null 2>&1; then echo 'SMOKE FAIL android (the device still has a network)'; exit 1; fi; echo 'flight mode: no network'
fi
adb shell am start -n ae.drivedubai.app/.MainActivity
for i in $(seq 60); do S=$(adb shell "cat /proc/net/unix" | grep -o 'webview_devtools_remote_[0-9]*' | head -1 || true); [ -n "$S" ] && break; sleep 2; done; adb forward tcp:9333 "localabstract:$S"
# Memory of the machine, of the emulator and of the device, every 15 seconds. A device that runs out of it stops without a word.
watch() { while sleep 15; do echo "  mem: machine $(free -m | awk '/^Mem/{print $7}') MB free, emulator $(ps -eo rss,pcpu,args | awk '/qemu-system/ && !/awk/{print int($1/1024) " MB cpu " $2; exit}'), device $(timeout 8 adb shell 'grep -E "MemAvail|SwapFree" /proc/meminfo | tr -s " \n" " "; ps -A -o RSS,NAME --sort=-RSS | sed -n 2,4p | tr -s " \n" " "' 2>/dev/null || echo 'does not answer')"; done; }
watch & W=$!
R=0; node tests/e2e/webview.mjs 9333 || R=$?
kill "$W" || true; sudo -n dmesg 2>/dev/null | grep -iE 'out of memory|oom-kill|segfault' | tail -5 || true
timeout 60 adb exec-out screencap -p > "$SMOKE_DIR/screen.png" || true; timeout 60 adb logcat -d > "$SMOKE_DIR/logcat.txt" || true
echo '--- app log'; grep -iE 'chromium|capacitor|fatal|lowmemorykiller|am_crash|am_proc_died|render process|ae\.drivedubai\.app' "$SMOKE_DIR/logcat.txt" | cut -c1-260 | tail -60 || true
exit "$R"
