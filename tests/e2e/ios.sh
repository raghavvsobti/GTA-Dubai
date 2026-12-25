#!/usr/bin/env bash
# Starts the app on a simulator, then starts it again inside a mission. The page writes its state to the console.
# iOS gives no debug port here, so the second start uses a copy of the app whose page opens the mission by itself.
set -euo pipefail
mkdir -p ios-smoke; APP=$(find build -name App.app -path '*iphonesimulator*' | head -1); D=$(xcrun simctl list devices available | grep -E 'iPhone' | grep -oE '[0-9A-F-]{36}' | head -1); xcrun simctl boot "$D"; xcrun simctl bootstatus "$D" -b
xcrun simctl install "$D" "$APP"; xcrun simctl launch --console-pty "$D" ae.drivedubai.app > ios-smoke/console.txt 2>&1 & for i in $(seq 50); do sleep 5; grep -qE 'DD state (onboarding|menu|error)' ios-smoke/console.txt && break; done; sleep 20
xcrun simctl io "$D" screenshot ios-smoke/screen.png; tail -40 ios-smoke/console.txt; grep -qE 'DD state (onboarding|menu)' ios-smoke/console.txt && ! grep -q 'DD state error' ios-smoke/console.txt && echo 'SMOKE PASS ios (start screen)'
xcrun simctl terminate "$D" ae.drivedubai.app || true
node tests/e2e/ios-page.mjs "$APP/public/index.html"
xcrun simctl install "$D" "$APP"; xcrun simctl launch --console-pty "$D" ae.drivedubai.app > ios-smoke/drive.txt 2>&1 & for i in $(seq 100); do sleep 5; grep -qE 'DD state error|DD drive t=([4-9]|[1-9][0-9]+) .*driving' ios-smoke/drive.txt && break; done
xcrun simctl io "$D" screenshot ios-smoke/drive.png; grep 'DD ' ios-smoke/drive.txt | tail -20
grep -qE 'DD drive t=([4-9]|[1-9][0-9]+) .*driving' ios-smoke/drive.txt && ! grep -q 'DD state error' ios-smoke/drive.txt && echo 'SMOKE PASS ios (drive)'
