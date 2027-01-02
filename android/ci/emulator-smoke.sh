#!/usr/bin/env bash
# IME-TW Android emulator smoke test. (scrolls to update section before asserting)
# Installs debug APK, enables+selects IME-TW, opens the app's test
# input field, taps t-a-i then long-presses t to enter tone digit 5, screenshots,
# taps space to commit, and asserts the committed text (台) is in
# the input field via uiautomator dump.
set -uxo pipefail
APK="${1:?usage: emulator-smoke.sh <apk>}"
PKG=org.shenghaolo.imetw
IME_QWERTY="$PKG/.QwertyImeService"
IME_DACHEN="$PKG/.DachenImeService"
IME="$IME_QWERTY"
OUT=/tmp
mkdir -p "$OUT"
exec > >(tee "$OUT/ime-smoke.log") 2>&1

snap() { adb exec-out screencap -p > "$OUT/$1.png" || true; }
dump() { adb shell uiautomator dump "/sdcard/$1.xml" >/dev/null 2>&1 || true; adb pull "/sdcard/$1.xml" "$OUT/$1.xml" || true; }
fail() { echo "SMOKE FAIL: $1"; echo "::error title=SMOKE FAIL::$1"; snap ime-fail; dump ime-ui-fail; for f in "$OUT"/ime-ui-*.xml; do [ -f "$f" ] && echo "::notice title=$f::$(grep -o 'text="[^"]*"' "$f" | head -40 | tr '\n' ' ')"; done; adb shell ime list -s || true; exit 1; }

echo "== devices =="; adb devices || fail "adb devices"
adb wait-for-device || fail "wait-for-device"
echo "== install $APK =="; ls -l "$APK" || fail "apk missing"
adb install -r "$APK" || fail "adb install"
echo "== reinstall over existing (fixed signing key) =="
adb install -r "$APK" || fail "adb reinstall over existing install"
echo "reinstall OK: same signature accepted as update"
adb shell pm path "$PKG" >/dev/null || fail "package path"
echo "::notice title=launcher-icon::$(adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER "$PKG" 2>/dev/null | tr '\n' ' ')"
echo "== ime list before =="; adb shell ime list -s || true
echo "::notice title=pm-imetw::$(adb shell pm list packages | grep -i ime | tr '\n' ' ')"
echo "::notice title=ime-list-a::$(adb shell ime list -a | head -30 | tr '\n' ' ' | cut -c1-900)"
# Wait for PackageManager to publish the two new IME services after APK install.
for i in 1 2 3 4 5; do
  IME_LIST=$(adb shell ime list -a)
  if printf '%s\n' "$IME_LIST" | grep -F "QwertyImeService" >/dev/null && printf '%s\n' "$IME_LIST" | grep -F "DachenImeService" >/dev/null; then break; fi
  echo "waiting for both IME services to register ($i)"
  sleep 2
done

adb shell ime enable "$IME_QWERTY" || fail "enable QWERTY IME"
adb shell ime enable "$IME_DACHEN" || fail "enable Dachen IME"
adb shell ime list -a | grep -F "QwertyImeService" || fail "QWERTY IME not registered"
adb shell ime list -a | grep -F "DachenImeService" || fail "Dachen IME not registered"
for i in 1 2 3 4 5; do
  adb shell ime set "$IME_QWERTY" && break
  echo "QWERTY ime set retry $i"; sleep 2
done
adb shell settings get secure default_input_method | grep -F "QwertyImeService" || fail "QWERTY ime set"
adb shell ime list -s | grep -F "QwertyImeService" || fail "QWERTY IME not enabled"

adb shell am start -n "$PKG/.MainActivity" || fail "am start"
sleep 3
dump ime-ui-before
snap ime-settings
grep -q '語言優先順序' "$OUT/ime-ui-before.xml" || fail "settings section missing"
grep -q '臺語' "$OUT/ime-ui-before.xml" || fail "language rows missing"
echo "settings UI present in app"
# Update section sits below the language-priority rows; scroll down
# before asserting it (it is not in the initial UI dump).
read -r SW SH <<<"$(adb shell wm size | sed -E 's/.*: ([0-9]+)x([0-9]+)/\1 \2/')"
echo "screen ${SW}x${SH}"
swipe_frac() { adb shell input swipe "$(python3 -c "print(int($SW*$1))")" "$(python3 -c "print(int($SH*$2))")" "$(python3 -c "print(int($SW*$3))")" "$(python3 -c "print(int($SH*$4))")" 300; sleep 0.8; }
for i in 1 2 3 4; do swipe_frac 0.5 0.8 0.5 0.3; done
dump ime-ui-update
snap ime-update
grep -q '檢查更新' "$OUT/ime-ui-update.xml" || fail "update check UI missing after scroll"
grep -q '目前版本' "$OUT/ime-ui-update.xml" || fail "version text missing after scroll"
echo "update UI present in app (after scroll)"
# Scroll back to the top so test_input is tappable again.
for i in 1 2 3 4 5 6; do swipe_frac 0.5 0.3 0.5 0.85; done
dump ime-ui-before
grep -q 'test_input' "$OUT/ime-ui-before.xml" || fail "test_input missing after scroll back"
python3 - "$OUT/ime-ui-before.xml" <<'PY' || fail "tap test_input"
import re, subprocess, sys
xml = open(sys.argv[1]).read()
m = re.search(r'resource-id="org\.shenghaolo\.imetw:id/test_input"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', xml)
assert m, 'test_input not found in UI dump'
x1,y1,x2,y2 = map(int, m.groups())
subprocess.run(['adb','shell','input','tap',str((x1+x2)//2),str((y1+y2)//2)], check=True)
PY
sleep 8  # keyboard WebView + dict load
snap ime-keyboard
dump ime-ui-keyboard

read -r W H <<<"$(adb shell wm size | sed -E 's/.*: ([0-9]+)x([0-9]+)/\1 \2/')"
# Close any retained IME settings sheet before coordinate-based typing.
# Otherwise the taps hit settings controls and the host EditText keeps its hint.
adb shell input tap "$(python3 -c "print(int($W*0.86))")" "$(python3 -c "print(int($H*0.60))")"
sleep 1
snap ime-keyboard-ready
echo "screen ${W}x${H}"
echo "screen ${W}x${H}"
tap_frac() { local x y; x=$(python3 -c "print(int($W*$1))"); y=$(python3 -c "print(int($H*$2))"); echo "tap $1,$2 -> $x,$y"; adb shell input tap "$x" "$y"; sleep 0.8; }
long_press_frac() {
  local x y popup_x popup_y
  x=$(python3 -c "print(int($W*$1))")
  y=$(python3 -c "print(int($H*$2))")
  # The popup is rendered by the IME WebView, so uiautomator cannot expose
  # its individual choices. On the Pixel 6 API 34 emulator it opens below
  # the held key with three horizontally arranged variants. The previous
  # near-center tap selected the middle "左" variant, as confirmed by the
  # failure screenshot (tai左). The tone-5 choice is the rightmost item.
  popup_x=$(python3 -c "print(int($x + $W*0.125))")
  popup_y=$(python3 -c "print(int($y + $H*0.036))")
  echo "long press $1,$2 then choose tone-5 popup item at $popup_x,$popup_y"
  adb shell input swipe "$x" "$y" "$x" "$y" 450
  sleep 0.4
  snap ime-number-popup
  adb shell input tap "$popup_x" "$popup_y"
  sleep 0.8
}
# Coordinates are normalized against the full emulator display. QWERTY follows
# Gboard's three-letter-row layout: digits are secondary legends and are
# entered by long-pressing the corresponding letter key.
tap_frac 0.45 0.72  # t (top alphabet row; number row is now a hint row)
tap_frac 0.08 0.80  # a (home row)
tap_frac 0.73 0.72  # i (top alphabet row)
long_press_frac 0.45 0.72  # long-press t to enter tone digit 5
sleep 1
snap ime-candidates
dump ime-ui-composing
# The unconfirmed romanisation must already be visible in the host EditText,
# before the candidate is committed (the screenshot captures the underline).
python3 - "$OUT/ime-ui-composing.xml" <<'PY' || fail "composing text tai5 not visible in host input field"
import sys
import xml.etree.ElementTree as ET
root = ET.parse(sys.argv[1]).getroot()
field = next((n for n in root.iter('node') if n.attrib.get('resource-id') == 'org.shenghaolo.imetw:id/test_input'), None)
assert field is not None, 'test_input node missing'
assert field.attrib.get('text', '') == 'tai5', f"expected actual composing text 'tai5', got {field.attrib.get('text')!r}"
PY
echo 'SMOKE PASS: actual composing text tai5 visible before commit'
# Space uses a deliberate-touch duration floor in the web IME. A zero-distance
# swipe generates a press/release with enough duration while keeping the
# pointer stationary; a very short adb tap is intentionally ignored as a graze.
press_frac() {
  local x y
  x=$(python3 -c "print(int($W*$1))")
  y=$(python3 -c "print(int($H*$2))")
  echo "press $1,$2 -> $x,$y for 150ms"
  adb shell input swipe "$x" "$y" "$x" "$y" 150
  sleep 0.8
}
press_frac 0.50 0.875  # space / commit (bottom row)
sleep 1
snap ime-committed
dump ime-ui-after
python3 - "$OUT/ime-ui-after.xml" <<'PY' || fail "committed text not found"
import sys
import xml.etree.ElementTree as ET
root = ET.parse(sys.argv[1]).getroot()
field = next((n for n in root.iter('node') if n.attrib.get('resource-id') == 'org.shenghaolo.imetw:id/test_input'), None)
assert field is not None, 'test_input node missing'
assert '台' in field.attrib.get('text', ''), f"expected committed 台, got {field.attrib.get('text')!r}"
PY
echo 'SMOKE PASS: 台 committed into input field'
# Switch to the separately registered revised Dachen IME and capture its
# keyboard surface; this verifies both entries can be selected by Android.
adb shell ime set "$IME_DACHEN" || fail "select Dachen IME"
sleep 3
adb shell settings get secure default_input_method | grep -F "DachenImeService" || fail "Dachen IME did not become active"
snap ime-dachen-keyboard
echo 'SMOKE PASS: revised Dachen IME can be selected separately'
echo "::notice title=shared-prefs::$(adb shell run-as "$PKG" cat shared_prefs/ime-tw-settings.xml 2>/dev/null | tr '\n' ' ' | cut -c1-500)"
