import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Issue #19: 方音符號/聲調符號 must not depend on system fonts (tofu on
// devices missing them). Two WOFF2 subsets are embedded in style.css as
// base64 data URIs (text, so they travel with the snapshot push, the
// service-worker precache and the APK asset copy, fully offline).
// Glyph-level coverage (U+31A0–U+31BF + tone marks, 177 codepoints) is
// verified by `python3 tools/build-font.py --check style.css`; here we
// pin the CSS contract so the faces cannot silently disappear.
const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');

test('embedded IME-TW Symbols faces cover Bopomofo Extended and tone marks', () => {
  const faces = [...css.matchAll(/@font-face \{[^}]*\}/g)].map((m) => m[0]);
  assert.equal(faces.length, 4, 'two symbol faces + two HanaMin CJK faces');
  assert.equal(faces.filter((face) => face.includes('font-family: "IME-TW Symbols"')).length, 2);
  assert.equal(faces.filter((face) => face.includes('font-family: "HanaMin"')).length, 2);
  const symbolFaces = faces.filter((face) => face.includes('font-family: "IME-TW Symbols"'));
  for (const face of symbolFaces) {
    assert.match(face, /font-family: "IME-TW Symbols"/);
    assert.match(face, /src: url\(data:font\/woff2;base64,[A-Za-z0-9+/=]+\) format\("woff2"\)/);
    assert.doesNotMatch(face, /https?:/, 'font must not load from the network');
  }
  const ranges = symbolFaces.join('\n');
  // Whole Bopomofo Extended block + standard Bopomofo used on keys.
  assert.match(ranges, /unicode-range: U\+3105-312D, U\+31A0-31BF;/);
  // Tone marks ˊˇˋ˙ˉˆ˖˥˪˫, combining o͘, IPA ɨʉṟṳ, superscript ⁿ.
  for (const range of ['U+02BC', 'U+02C6-02C7', 'U+02C9-02CB', 'U+02D9',
    'U+02E5', 'U+02EA-02EB', 'U+0358', 'U+0268', 'U+0289', 'U+1E5F',
    'U+1E73', 'U+207F'])
    assert.ok(ranges.includes(range), `unicode-range must include ${range}`);
});

test('embedded subsets are real WOFF2 and stay small', () => {
  const blobs = [...css.matchAll(/data:font\/woff2;base64,([A-Za-z0-9+/=]+)/g)]
    .map((m) => Buffer.from(m[1], 'base64'));
  assert.equal(blobs.length, 4);
  for (const blob of blobs)
    assert.equal(blob.subarray(0, 4).toString('ascii'), 'wOF2');
  const total = blobs.reduce((n, b) => n + b.length, 0);
  assert.ok(total < 600 * 1024, `subsets total ${total} B, budget 600 KiB`);
});

test('symbol font is applied to key faces, candidates and composing buffer', () => {
  assert.match(css, /\.key, #cands li, #popup span \{ font-family: "IME-TW Symbols"/);
  assert.match(css, /#buffer \{[^}]*font-family: "IME-TW Symbols"/);
  // Body stack also leads with it; unicode-range keeps Han/Latin untouched.
  assert.match(css, /font: 18px\/1\.5 "IME-TW Symbols"/);
});
