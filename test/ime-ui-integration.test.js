import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('IME app wires tested Shift, space, language and top-band helpers', async () => {
  const app = await read('../src/app.js');
  assert.match(app, /shiftBehavior\(state\.kbd, state\.layer\)/);
  assert.match(app, /candidateLanguage\(candidate, activeOrder\(\)\[0\], LANG_NAME\)/);
  assert.match(app, /shouldCommitSpaceTap\(/);
  assert.match(app, /classList\.toggle\('is-composing', Boolean\(state\.buffer\)\)/);
  assert.match(app, /classList\.toggle\('has-suggestions', !state\.buffer && state\.sugg\.length > 0\)/);
  assert.doesNotMatch(app, /b\.textContent = 'English \(US\)'/);
});

test('Android IME editor bridge serializes InputConnection operations on main looper', async () => {
  const service = await read('../android/app/src/main/java/org/shenghaolo/imetw/ImeService.kt');
  assert.match(service, /private val mainHandler = Handler\(Looper\.getMainLooper\(\)\)/);
  assert.match(service, /mainHandler\.post \{ currentInputConnection\?\.setComposingText\(text, 1\) \}/);
  assert.match(service, /minimumHeight = \(\(if \(landscape\) 156 else 344\) \* density\)\.toInt\(\)/);
  assert.match(service, /onEvaluateFullscreenMode\(\): Boolean = false/);
});

test('Android keyboard top band switches between options and candidates', async () => {
  const css = await read('../style.css');
  assert.match(css, /body\.ime-mode:not\(\.is-composing\) #candidate-strip \{ display: none; \}/);
  assert.match(css, /body\.ime-mode\.is-composing #function-row \{ display: none; \}/);
  assert.match(css, /body\.ime-mode:not\(\.is-composing\) #function-row/);
  assert.match(css, /body\.ime-mode\.is-composing #candidate-strip/);
  assert.match(css, /@media \(orientation: landscape\) and \(max-height: 500px\)/);
});

test('Dachen spacebar supplies first tone before committing candidates and labels active dialect', async () => {
  const app = await read('../src/app.js');
  assert.match(app, /state\.kbd === 'dachen' && state\.buffer/);
  assert.match(app, /hasExplicitTone: \/\[ˊˇˋ˫˪˙\]\/u\.test\(state\.buffer\)/);
  assert.match(app, /if \(action === 'first-tone'\)/);
  assert.match(app, /dachenSpacebarAction\(/);
  assert.match(app, /compositionState\.setToneEntered\(true\)/);
  assert.doesNotMatch(app, /emit\('ˉ'\)/);
  assert.match(app, /const main = active === 'hak' \? '客語' : active === 'ind' \? '族語'/);
  assert.match(app, /const label = detail \? `\$\{main\}（\$\{detail\}）` : main/);
  assert.match(app, /spaceButton\.setAttribute\('aria-label'/);
});

test('expanded candidate sheet owns its hit area and vertical scrolling', async () => {
  const css = await read('../style.css');
  assert.match(css, /#candidate-page \{[^}]*z-index: 100/);
  assert.match(css, /#candidate-page \{[^}]*pointer-events: auto/);
  assert.match(css, /#candidate-page \{[^}]*overscroll-behavior: contain/);
  assert.match(css, /#candidate-page \{[^}]*touch-action: pan-y/);
});


test('spacebar keeps Hakka dialect and Indigenous language labels in fixed child slots', async () => {
  const app = await read('../src/app.js');
  const css = await read('../style.css');
  assert.match(app, /spaceButton\.querySelector\('\.space-language'\)/);
  assert.match(app, /spaceButton\.querySelector\('\.space-detail'\)/);
  assert.match(app, /active === 'hak' \? hakDialect\(state\.hakDialect\)\.name/);
  assert.match(app, /active === 'ind' \? \(IND_LANGS\.find/);
  assert.match(css, /\.key\.wide \.space-language/);
  assert.match(css, /\.key\.wide \.space-detail/);
  assert.match(css, /\.space-detail\[hidden\] \{ display:none; \}/);
});

test('expanded candidate panel is an opaque, independently scrollable grid', async () => {
  const css = await read('../style.css');
  assert.match(css, /#candidate-page:not\(\[hidden\]\)[\s\S]*?pointer-events:auto/);
  assert.match(css, /#candidate-page:not\(\[hidden\]\)[\s\S]*?z-index:35/);
  assert.match(css, /#candidate-all \{[\s\S]*?display:grid/);
  assert.match(css, /#candidate-all li \{[\s\S]*?min-height:44px/);
});


test('optional key haptics are declared for Android and remain user-controlled', async () => {
  const manifest = await read('../android/app/src/main/AndroidManifest.xml');
  const app = await read('../src/app.js');
  assert.match(manifest, /android\.permission\.VIBRATE/);
  assert.match(app, /store\.get\('vibrate'\) === true/);
  assert.match(app, /navigator\.vibrate\?\.\(10\)/);
});

test('implicit Dachen tone metadata reaches candidate refresh without changing buffer text', async () => {
  const app = await read('../src/app.js');
  const phonology = await read('../src/phonology.js');
  assert.match(app, /import \{ spacebarToneMetadata \} from '\.\/phonology\.js'/);
  assert.match(app, /toneInput = spacebarToneMetadata\(/);
  assert.match(app, /const ranked = engineService\.getCandidates\(\{/);
  assert.match(app, /options: candidateOptions/);
  assert.match(app, /if \(state\.buffer && !state\.dachenToneEntered && state\.glideCands/);
  assert.match(app, /compositionState\.setToneEntered\(true\);\s*refresh\(\);/);
  assert.match(phonology, /category: 'high-level', notation: 'ˉ', source: 'spacebar'/);
  assert.doesNotMatch(app, /emit\('ˉ'\)/);
  assert.doesNotMatch(app, /r\.action === 'emit'/);
  assert.doesNotMatch(app, /vowel\+ㄇ\/ㄋ\/ㄦ for/);
});


test('Dachen key cycles and spacebar swipes arm candidate selection without committing on release', async () => {
  const app = await read('../src/app.js');
  const helper = await read('../src/ime-ui.js');
  assert.match(app, /get spacebarSelectionArmed\(\) \{ return compositionState\.selectionArmed; \}/);
  assert.match(app, /compositionState\.setSelectionArmed\(true\);\s*refresh\(\);/);
  assert.match(app, /wasSliding && steps !== 0 && state\.kbd === 'dachen' && state\.buffer/);
  assert.match(app, /selectionArmed: state\.spacebarSelectionArmed/);
  assert.match(app, /dataset\.spacebarSelectionArmed/);
  assert.match(helper, /selectionArmed \? 'commit' : 'first-tone'/);
  assert.match(app, /compositionState\.setSelectionArmed\(false\)/);
});


test('HanaMin CJK fallback is embedded, offline, and license-attributed', async () => {
  const css = await read('../style.css');
  const licenses = await read('../licenses.html');
  const builder = await read('../tools/build-font.py');
  assert.ok(css.includes('font-family: "HanaMin"'));
  assert.ok(css.includes('unicode-range: U+27000-273FF;'));
  assert.ok(css.includes('unicode-range: U+29C00-29FFF;'));
  assert.ok(licenses.includes('HanaMinB CJK Extension B'));
  assert.ok(licenses.includes('SIL OPEN FONT LICENSE Version 1.1'));
  assert.ok(builder.includes('CJK_VISIBLE_REQUIRED = [0x2725F, 0x29E19]'));
});


test('offline cache includes every shared IME module used by the Android/web shell', async () => {
  const sw = await read('../sw.js');
  for (const path of [
    'src/app.js', 'src/engine.js', 'src/engine-service.js',
    'src/composition-state.js', 'src/host-text-input.js',
    'src/ime-ui.js', 'src/phonology.js', 'src/glide.js',
  ]) assert.ok(sw.includes(path), path + ' must be precached');
  assert.match(sw, /ime-tw-v24/);
});


test('auto-correction is opt-in, non-sensitive, and preserves explicit candidate selection', async () => {
  const app = await read('../src/app.js');
  assert.match(app, /state\.sel = defaultCandidateIndex\(state\.cands, state\.autoCorrect && !state\.sensitive\)/);
  assert.match(app, /function commitAtBoundary\(\) \{\s*commit\(state\.sel\);\s*\}/);
  assert.match(app, /typo: false, hakDialect: state\.hakDialect/);
});


test('Android landscape IME reserves height for the compact candidate band and four key rows', async () => {
  const service = await read('../android/app/src/main/java/org/shenghaolo/imetw/ImeService.kt');
  assert.match(service, /minimumHeight = \(\(if \(landscape\) 180 else 344\) \* density\)\.toInt\(\)/);
});
