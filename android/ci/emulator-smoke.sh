#!/usr/bin/env bash
# IME-TW Android emulator smoke test.
# Installs debug APK, enables+selects IME-TW, opens the app's test
# input field, taps t-a-i-5 on the on-screen keyboard, screenshots,
# taps space to commit, and asserts the committed text (台) is in
# the input field via uiautomator dump.
set -euo pipefail
APK="${1:?usage: emulator-smoke.sh <apk>}"
PKG=org.shenghaolo.imetw
IME="$PKG/.ImeService"

adb wait-for-device
adb install -r "$APK"
adb shell ime enable "$IME"
adb shell ime set "$IME"
adb shell ime list -s | grep -F "$IME"

adb shell am start -n "$PKG/.MainActivity"
sleep 3
# Tap the test EditText (resource-id test_input) via uiautomator dump.
adb shell uiautomator dump /sdcard/ui.xml >/dev/null
adb pull /sdcard/ui.xml /tmp/ime-ui-before.xml && cp /tmp/ime-ui-before.xml /tmp/ui.xml >/dev/null
python3 - <<'PY'
import re, subprocess
xml = open('/tmp/ui.xml').read()
m = re.search(r'resource-id="org\.shenghaolo\.imetw:id/test_input"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', xml)
assert m, 'test_input not found in UI dump'
x1,y1,x2,y2 = map(int, m.groups())
subprocess.run(['adb','shell','input','tap',str((x1+x2)//2),str((y1+y2)//2)], check=True)
PY
sleep 8  # keyboard WebView + dict load
adb exec-out screencap -p > /tmp/ime-keyboard.png

# Tap keys by relative position in the keyboard area. Coordinates are
# fractions of screen size; rows/cols follow the PWA QWERTY layout.
# This is a smoke test: if layout shifts, screenshot artifact shows it.
read -r W H <<<"$(adb shell wm size | sed -E 's/.*: ([0-9]+)x([0-9]+)/\1 \2/')"
# 150ms press: space/candidate commit has a 40-50ms duration floor,
# and a plain `input tap` can be shorter than that.
tap_frac() { local x y; x=$(python3 -c "print(int($W*$1))"); y=$(python3 -c "print(int($H*$2))"); adb shell input swipe "$x" "$y" "$x" "$y" 150; sleep 0.6; }
# NOTE: fractions must be calibrated from /tmp/ime-keyboard.png on
# first run (keyboard occupies bottom ~45% of screen).
tap_frac 0.45 0.68   # t
tap_frac 0.05 0.76   # a
tap_frac 0.75 0.68   # i
tap_frac 0.45 0.60   # 5
sleep 1
adb exec-out screencap -p > /tmp/ime-candidates.png
tap_frac 0.50 0.92   # space / commit
sleep 1
adb exec-out screencap -p > /tmp/ime-committed.png
adb shell uiautomator dump /sdcard/ui2.xml >/dev/null
adb pull /sdcard/ui2.xml /tmp/ime-ui-after.xml && cp /tmp/ime-ui-after.xml /tmp/ui2.xml >/dev/null
grep -q '台' /tmp/ui2.xml && echo 'SMOKE PASS: 台 committed into input field' \
  || { echo 'SMOKE FAIL: committed text not found'; cat /tmp/ui2.xml; exit 1; }
