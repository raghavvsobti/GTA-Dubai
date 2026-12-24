#!/usr/bin/env bash
# Starts the app on a simulator. The page writes its state to the system log.
set -euo pipefail
mkdir -p ios-smoke; APP=$(find build -name App.app -path '*iphonesimulator*' | head -1); D=$(xcrun simctl list devices available | grep -E 'iPhone' | grep -oE '[0-9A-F-]{36}' | head -1); xcrun simctl boot "$D"; xcrun simctl bootstatus "$D" -b
xcrun simctl install "$D" "$APP"; xcrun simctl launch --console-pty "$D" ae.drivedubai.app > ios-smoke/console.txt 2>&1 & sleep 100
xcrun simctl io "$D" screenshot ios-smoke/screen.png; tail -40 ios-smoke/console.txt; grep -q 'DD state' ios-smoke/console.txt && ! grep -q 'DD state error' ios-smoke/console.txt && echo 'SMOKE PASS ios (start screen)'
