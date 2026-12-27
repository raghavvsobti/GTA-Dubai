#!/usr/bin/env bash
# Installs the APK, starts it on the emulator and asks the page, through the WebView debug port, whether the game runs.
# The emulator has no graphics chip, so the screen is small here.
set -euo pipefail
mkdir -p android-smoke; adb shell wm size 480x960; adb shell wm density 200; adb logcat -c || true
adb install -r android/app/build/outputs/apk/debug/app-debug.apk; adb shell am start -n ae.drivedubai.app/.MainActivity
for i in $(seq 60); do S=$(adb shell "cat /proc/net/unix" | grep -o 'webview_devtools_remote_[0-9]*' | head -1 || true); [ -n "$S" ] && break; sleep 2; done; adb forward tcp:9333 "localabstract:$S"
# Memory of the machine, of the emulator and of the device, every 15 seconds. When the device stops to answer, the threads of the emulator say where it hangs.
watch() { set +e +o pipefail; local said=0 q d; while sleep 15; do
  q=$(ps -eo pid,args | awk '/qemu-system/ && !/awk/{print $1; exit}'); d=$(timeout 8 adb shell 'grep -E "MemAvail|SwapFree" /proc/meminfo | tr -s " \n" " "; ps -A -o RSS,NAME --sort=-RSS | sed -n 2,4p | tr -s " \n" " "' 2>/dev/null || echo 'does not answer')
  echo "  mem: machine $(free -m | awk '/^Mem/{print $7}') MB free, emulator ${q:-gone} $([ -n "$q" ] && ps -o rss=,pcpu= -p "$q"), device $d"
  if [ "$d" = 'does not answer' ] && [ -n "$q" ] && [ $said -lt 2 ]; then said=$((said + 1)); top -H -b -n 1 -p "$q" | sed -n 7,22p; if command -v gdb > /dev/null; then sudo -n timeout 40 gdb -p "$q" -batch -ex 'thread apply all bt 14' 2>/dev/null | grep -E '^(Thread|#)' | cut -c1-170 > android-smoke/threads$said.txt || true; fi; fi
done; }
[ "${WATCH:-1}" = 1 ] && watch & W=$!
R=0; node tests/e2e/webview.mjs 9333 || R=$?
kill "$W" || true; sudo -n dmesg 2>/dev/null | grep -iE 'out of memory|oom-kill|segfault' | tail -5 || true
timeout 60 adb exec-out screencap -p > android-smoke/screen.png || true; timeout 60 adb logcat -d > android-smoke/logcat.txt || true
echo '--- app log'; grep -iE 'chromium|capacitor|fatal|lowmemorykiller|am_crash|am_proc_died|render process|ae\.drivedubai' android-smoke/logcat.txt | cut -c1-260 | tail -60 || true
exit "$R"
