import test from 'node:test';
import assert from 'node:assert/strict';
import { createDoubleTap, doubleTapPlan, doubleTapTarget } from '../src/layout.js';

test('voiced and nasalized targets', () => {
  assert.equal(doubleTapTarget('ㄅ'), 'ㆠ');
  assert.equal(doubleTapTarget('ㄍ'), 'ㆣ');
  assert.equal(doubleTapTarget('ㄗ'), 'ㆡ');
  assert.equal(doubleTapTarget('ㄐ'), 'ㆢ'); // voiced ㄐ (not ㆡ)
  assert.equal(doubleTapTarget('ㄓ'), 'ㄭ'); // empty rhyme, not voiced
  assert.equal(doubleTapTarget('ㄚ'), 'ㆩ');
  assert.equal(doubleTapTarget('ㄨ'), 'ㆫ');
  assert.equal(doubleTapTarget('ㄋ'), null);
});

test('double tap within window converts, preview armed after first', () => {
  const dt = createDoubleTap();
  const first = dt.press('ㄅ', 1000);
  assert.equal(first.action, 'plain');
  assert.equal(first.target, 'ㆠ'); // UI previews this on the key
  assert.equal(dt.pending().plan.preview, 'ㆠ');
  const second = dt.press('ㄅ', 1300);
  assert.equal(second.action, 'convert');
  assert.equal(second.target, 'ㆠ');
  assert.equal(second.previewTarget, 'ㄅ'); // closed cycle back to plain
});

test('no timeout: slow taps still walk the cycle; another key settles', () => {
  const dt = createDoubleTap();
  dt.press('ㄚ', 0);
  const slow = dt.press('ㄚ', 5000); // way past the old 600ms window
  assert.equal(slow.action, 'convert');
  assert.equal(slow.target, 'ㆩ');
  const dt2 = createDoubleTap();
  dt2.press('ㄅ', 0);
  assert.equal(dt2.press('ㄚ', 100).action, 'plain');
  assert.equal(dt2.pending().key, 'ㄚ');
  dt2.expire(100000);
  assert.equal(dt2.pending().key, 'ㄚ'); // expire no longer clears
  dt2.reset();
  assert.equal(dt2.pending(), null);
});

// Simulate the app buffer: plain/emit append, convert replaces suffix.
function typeSeq(keys, gap = 2000) {
  const dt = createDoubleTap();
  let buf = '';
  keys.forEach((k, i) => {
    const prev = [...buf].at(-1) || '';
    const r = dt.press(k, i * gap, prev);
    if (r.action === 'convert') buf = buf.slice(0, -r.from.length) + r.target;
    else if (r.action === 'emit') buf += r.target;
    else buf += k;
  });
  return buf;
}

test('buffer: ㄓ/ㄗ third tap replaces with double-write, even slow', () => {
  assert.equal(typeSeq(['ㄓ']), 'ㄓ');
  assert.equal(typeSeq(['ㄓ', 'ㄓ']), 'ㄭ');
  assert.equal(typeSeq(['ㄓ', 'ㄓ', 'ㄓ']), 'ㄓㄓ'); // was ㄭㄓ with timeout
  assert.equal(typeSeq(['ㄓ', 'ㄓ', 'ㄓ', 'ㄓ']), 'ㄓ'); // closed cycle
  assert.equal(typeSeq(['ㄗ', 'ㄗ', 'ㄗ']), 'ㄗㄗ');
});

test('buffer: ㄚ+ㄅ checked-coda four states, even slow', () => {
  assert.equal(typeSeq(['ㄚ', 'ㄅ']), 'ㄚㆴ');
  assert.equal(typeSeq(['ㄚ', 'ㄅ', 'ㄅ']), 'ㄚㆴㄅ');
  assert.equal(typeSeq(['ㄚ', 'ㄅ', 'ㄅ', 'ㄅ']), 'ㄚㆴㆠ'); // was ㄚㆴㄅㆠ
  assert.equal(typeSeq(['ㄚ', 'ㄅ', 'ㄅ', 'ㄅ', 'ㄅ']), 'ㄚㄅ');
  assert.equal(typeSeq(['ㄚ', 'ㄅ', 'ㄅ', 'ㄅ', 'ㄅ', 'ㄅ']), 'ㄚㆴ'); // cycle
});

test('tone yin/yang toggle at same key', () => {
  assert.equal(doubleTapTarget('ˊ'), '˥'); // 陽平 -> 高聲調 (陰平 is a separate key)
  assert.equal(doubleTapTarget('ˉ'), null); // 陰平 key does not toggle
  assert.equal(doubleTapTarget('ˇ'), 'ˋ'); // 陰上 -> 陽上
  assert.equal(doubleTapTarget('ˋ'), '˫'); // 陰去 -> 陽去
  assert.equal(doubleTapTarget('˙'), '˪'); // -> 陰入 -> 陽入
  const dt = createDoubleTap();
  assert.equal(dt.press('ˊ', 0).target, '˥'); // preview shows 高聲調
  assert.equal(dt.press('ˊ', 200).action, 'convert');
});

test('third tap on ㄓ/ㄗ restores two plain symbols', () => {
  const dt = createDoubleTap();
  dt.press('ㄓ', 0);
  const second = dt.press('ㄓ', 200);
  assert.equal(second.target, 'ㄭ');
  assert.equal(second.previewTarget, 'ㄓㄓ');
  const third = dt.press('ㄓ', 400);
  assert.equal(third.action, 'convert');
  assert.equal(third.from, 'ㄭ');
  assert.equal(third.target, 'ㄓㄓ');
  assert.equal(third.previewTarget, 'ㄓ'); // closed cycle
  const dt2 = createDoubleTap();
  dt2.press('ㄗ', 0);
  assert.equal(dt2.press('ㄗ', 200).target, 'ㆡ');
  const third2 = dt2.press('ㄗ', 400);
  assert.equal(third2.from, 'ㆡ');
  assert.equal(third2.target, 'ㄗㄗ');
});

test('nasal codas after a vowel: ㄇ/ㄋ/ㄦ double-tap', () => {
  // ㄇ labial nasal coda
  assert.deepEqual(doubleTapPlan('ㄇ', 'ㄚ'), { from: 'ㄚㄇ', to: 'ㆰ', preview: 'ㆰ' });
  assert.deepEqual(doubleTapPlan('ㄇ', 'ㆦ'), { from: 'ㆦㄇ', to: 'ㆱ', preview: 'ㆱ' });
  assert.deepEqual(doubleTapPlan('ㄇ', 'ㄧ'), { from: 'ㄧㄇ', to: 'ㄧㆬ', preview: 'ㆬ' });
  // ㄋ nasal coda; ㄛ+ㄋㄋ is the back-vowel nasal rhyme ㆲ
  assert.deepEqual(doubleTapPlan('ㄋ', 'ㄚ'), { from: 'ㄚㄋ', to: 'ㄢ', preview: 'ㄢ' });
  assert.deepEqual(doubleTapPlan('ㄋ', 'ㄛ'), { from: 'ㄛㄋ', to: 'ㆲ', preview: 'ㆲ' });
  assert.deepEqual(doubleTapPlan('ㄋ', 'ㄧ'), { from: 'ㄧㄋ', to: 'ㄧㄣ', preview: 'ㄣ' });
  // ㄦ velar nasal coda ㆭ
  assert.deepEqual(doubleTapPlan('ㄦ', 'ㄚ'), { from: 'ㄚㄦ', to: 'ㄤ', preview: 'ㄤ' });
  assert.deepEqual(doubleTapPlan('ㄦ', 'ㆦ'), { from: 'ㆦㄦ', to: 'ㆲ', preview: 'ㆲ' });
  assert.deepEqual(doubleTapPlan('ㄦ', 'ㄧ'), { from: 'ㄧㄦ', to: 'ㄧㆭ', preview: 'ㆭ' });
  // state machine carries the contextual plan through
  const dt = createDoubleTap();
  assert.equal(dt.press('ㄋ', 0, 'ㄛ').target, 'ㆲ'); // preview
  const r = dt.press('ㄋ', 200, 'ㄋ');
  assert.equal(r.action, 'convert');
  assert.equal(r.from, 'ㄛㄋ');
  assert.equal(r.target, 'ㆲ');
});

test('ㄇ/ㄋ/ㄦ without a preceding vowel keep plain meaning', () => {
  for (const key of ['ㄇ', 'ㄋ', 'ㄦ']) {
    assert.equal(doubleTapPlan(key, ''), null);
    assert.equal(doubleTapPlan(key, 'ㄅ'), null); // after an initial
    assert.equal(doubleTapTarget(key), null);
  }
});

test('checked-tone coda cycle after a vowel: ㄅ four states + cycle', () => {
  const dt = createDoubleTap();
  // 1st: 入聲韻尾 alone (emit ㆴ directly), preview next state
  const r1 = dt.press('ㄅ', 0, 'ㄚ');
  assert.equal(r1.action, 'emit');
  assert.equal(r1.target, 'ㆴ');
  assert.equal(r1.previewTarget, 'ㆴㄅ');
  // 2nd: coda + voiceless initial of next syllable
  const r2 = dt.press('ㄅ', 200, 'ㆴ');
  assert.deepEqual([r2.from, r2.target, r2.previewTarget], ['ㆴ', 'ㆴㄅ', 'ㆴㆠ']);
  // 3rd: coda + voiced initial
  const r3 = dt.press('ㄅ', 400, 'ㄅ');
  assert.deepEqual([r3.from, r3.target, r3.previewTarget], ['ㆴㄅ', 'ㆴㆠ', 'ㄅ']);
  // 4th: 舒聲韻 (coda dropped) + voiceless initial
  const r4 = dt.press('ㄅ', 600, 'ㆠ');
  assert.deepEqual([r4.from, r4.target, r4.previewTarget], ['ㆴㆠ', 'ㄅ', 'ㆴ']);
  // 5th: cycles back to coda alone
  const r5 = dt.press('ㄅ', 800, 'ㄅ');
  assert.deepEqual([r5.from, r5.target], ['ㄅ', 'ㆴ']);
});

test('checked coda symbols ㄉ/ㄍ/ㄏ and ㄉ/ㄏ voiced step skipped', () => {
  for (const [key, coda] of [['ㄉ', 'ㆵ'], ['ㄍ', 'ㆻ'], ['ㄏ', 'ㆷ']]) {
    const dt = createDoubleTap();
    assert.equal(dt.press(key, 0, 'ㄚ').target, coda);
  }
  const dt = createDoubleTap(); // ㄍ voiced initial ㆣ exists
  dt.press('ㄍ', 0, 'ㄚ');
  dt.press('ㄍ', 200, 'ㆻ');
  assert.equal(dt.press('ㄍ', 400, 'ㄍ').target, 'ㆻㆣ');
  const dt2 = createDoubleTap(); // ㄉ: no voiced symbol, 3rd = 舒聲韻+清聲母
  dt2.press('ㄉ', 0, 'ㄚ');
  assert.equal(dt2.press('ㄉ', 200, 'ㆵ').target, 'ㆵㄉ');
  assert.equal(dt2.press('ㄉ', 400, 'ㄉ').target, 'ㄉ');
});

test('ㄅ/ㄉ/ㄍ/ㄏ without a preceding vowel keep initial meaning', () => {
  assert.equal(doubleTapTarget('ㄅ'), 'ㆠ'); // voiced, not coda
  assert.equal(doubleTapTarget('ㄍ'), 'ㆣ');
  assert.equal(doubleTapTarget('ㄉ'), 'ㆵ'); // 族語 ṟ 入聲聲母
  assert.equal(doubleTapTarget('ㄏ'), 'ㆷ'); // 族語 ' 入聲聲母
  assert.equal(doubleTapTarget('ㄎ'), 'ㆶ'); // 族語 q
  assert.equal(doubleTapTarget('ㄩ'), 'ㆨ'); // 族語 ʉ
  const dt = createDoubleTap();
  assert.equal(dt.press('ㄅ', 0, '').action, 'plain'); // syllable-initial ㄅ, not coda
});
