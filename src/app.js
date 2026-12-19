import { buildEntries, candidates, ZHUYIN_LAYOUT } from './engine.js';
import { HAKKA_DIALECTS } from './hakka.js';
import { NAN_RAW, HAK_RAW, CMN_RAW, OVERLAY_META } from '../data/dict.js';
import { INDIGENOUS_LANGUAGES } from '../data/indigenous.js';
import { moeDataPath, moeDictionary } from './moe-data.js';
import { isTap, isCommitPress, isScrollDrag, scrollVelocity, FLING_MIN_VELOCITY } from './gesture.js';

// MOE datasets are lazy-loaded per language (Mandarin per Zhuyin shard,
// Hakka per dialect) so first paint and offline install stay small; the
// service worker caches a data file only after it has been used.
// Overlay entries (our own corrections) rank before imported ones.
const OVERLAY = {
  nan: buildEntries(NAN_RAW, 'nan', OVERLAY_META),
  hak: buildEntries(HAK_RAW, 'hak', OVERLAY_META),
  cmn: buildEntries(CMN_RAW, 'cmn', OVERLAY_META),
};
const dictCache = new Map(); // data path -> Promise<Dictionary>
const dicts = {}; // mode -> Dictionary currently in use
const dictPath = {}; // mode -> data path dicts[mode] was built from

function loadDict(mode) {
  const path = moeDataPath(mode, { hakDialect: state.hakDialect, buffer: state.buffer });
  if (!path || dictPath[mode] === path) return;
  dictPath[mode] = path;
  delete dicts[mode]; // don't show the previous dialect/shard while loading
  if (!dictCache.has(path)) {
    dictCache.set(path, import(path)
      .then((mod) => moeDictionary(mod, OVERLAY[mode]))
      .catch(() => null));
  }
  dictCache.get(path).then((dict) => {
    if (!dict) { delete dictPath[mode]; return; } // allow retry on next use
    if (dictPath[mode] !== path) return; // a newer shard/dialect won
    dicts[mode] = dict;
    if (state.mode === mode) refresh();
  });
}

const $ = (id) => document.getElementById(id);
const pad = $('pad');
const state = { mode: 'nan', buffer: '', cands: [], sel: 0, hakDialect: 'sixian', indLang: '' };

const HINTS = {
  nan: '輸入臺羅，數字為聲調（如 tai5-uan5）。候選含漢字、方音符號與 Tâi-lô。',
  hak: '輸入客語拼音，數字為聲調類別 1陰平 2陽平 3上聲 4陰去 5陽去 6陰入 7陽入（如 hag6-ga1）。可切換腔調。',
  ind: '原住民族語羅馬字輸入（\' 為喉塞音）。目前尚無詞庫，候選為你輸入的拼音；詞庫需授權資料與族語使用者審查後加入。',
  cmn: '以標準注音鍵盤輸入，空白鍵選字。',
  raw: '不轉換，直接輸入。',
};

const ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl;', 'zxcvbnm,./'];

const EXT_BOPOMOFO = 'ㆠㆡㆢㆣㆤㆥㆦㆧㆨㆩㆪㆫㆬㆭㆮㆯㆰㆱㆲㆳㆴㆵㆶㆷㆸㆹㆺㆻㆼㆽㆾㆿ'.split('');
const TONES_BPMF = ['ˊ', 'ˇ', 'ˋ', '˙', '˪', '˫'];
const LATIN_EXTRA = ['ê', 'û', 'ô', 'ṳ', 'ŭ', 'ɨ', 'o͘', 'O͘', 'ⁿ', 'ū', 'ō', 'ǎ', 'à', 'á', 'â', 'ā', 'a̍', 'è', 'é', 'ē', 'e̍', 'ì', 'í', 'ī', 'i̍', 'ò', 'ó', 'o̍', 'ù', 'ú', 'u̍', 'm̀', 'ḿ', 'm̄', 'm̍', 'ǹ', 'ń', 'n̄', 'n̍'];

function insert(text) {
  pad.setRangeText(text, pad.selectionStart, pad.selectionEnd, 'end');
  pad.dispatchEvent(new Event('input'));
}

function refresh() {
  loadDict(state.mode); // no-op unless mode/dialect/shard changed
  state.cands = candidates(state.mode, state.buffer, dicts, { hakDialect: state.hakDialect });
  state.sel = 0;
  render();
}

function render() {
  const wantPath = moeDataPath(state.mode, { hakDialect: state.hakDialect, buffer: state.buffer });
  const loading = wantPath && dictPath[state.mode] === wantPath && !dicts[state.mode];
  $('buffer').textContent = state.buffer + (loading ? '（詞庫載入中…）' : '');
  const list = $('cands');
  list.replaceChildren(...state.cands.map((c, i) => {
    const li = document.createElement('li');
    li.textContent = c.text;
    if (c.label) {
      const s = document.createElement('small');
      s.textContent = c.label;
      li.append(s);
    }
    if (c.src) li.title = c.status && c.status !== 'reviewed' ? `${c.src}（未校對）` : c.src;
    if (i === state.sel) li.className = 'sel';
    li.dataset.index = i;
    return li;
  }));
  list.querySelector('.sel')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

// Candidate strip gestures, handled once on the list (items are rebuilt
// every render). We implement drag-scroll ourselves (touch-action: none
// in style.css) instead of native pan scrolling: with native momentum,
// a touch meant to stop the moving strip — or tap a candidate while it
// still moved — committed whatever was under the finger, which felt
// like "swiping selects a word". Here: movement past the threshold is
// scrolling and never commits; a touch that stops momentum is consumed
// without committing; only a deliberate, stationary tap commits.
function setupCandidateStrip() {
  const list = $('cands');
  let drag = null; // active pointer press
  let momentum = null; // { raf, velocity } fling animation
  const stopMomentum = () => {
    if (momentum) { cancelAnimationFrame(momentum.raf); momentum = null; }
  };
  const startMomentum = (velocity) => {
    stopMomentum();
    let v = velocity;
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(now - last, 50);
      last = now;
      const max = list.scrollWidth - list.clientWidth;
      list.scrollLeft = Math.max(0, Math.min(max, list.scrollLeft + v * dt));
      v *= Math.exp(-dt / 280); // friction
      if (Math.abs(v) < 0.02 || list.scrollLeft <= 0 || list.scrollLeft >= max) {
        momentum = null;
        return;
      }
      momentum = { raf: requestAnimationFrame(step), velocity: v };
    };
    momentum = { raf: requestAnimationFrame(step), velocity: v };
  };
  const clearPressed = () => list.querySelector('.pressed')?.classList.remove('pressed');

  list.addEventListener('pointerdown', (e) => {
    e.preventDefault(); // keep focus/caret in the textarea
    if (drag) return; // one finger owns the gesture
    const stoppedMomentum = Boolean(momentum);
    stopMomentum();
    const li = e.target.closest?.('li');
    drag = {
      id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp,
      mouse: e.pointerType === 'mouse',
      startScroll: list.scrollLeft, scrolling: false, stoppedMomentum,
      index: li ? Number(li.dataset.index) : -1,
      text: li && state.cands[Number(li.dataset.index)]?.text,
      samples: [{ x: e.clientX, t: e.timeStamp }],
    };
    try { list.setPointerCapture(e.pointerId); } catch { /* older browsers */ }
    if (li && !stoppedMomentum) li.classList.add('pressed');
  });
  list.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.samples.push({ x: e.clientX, t: e.timeStamp });
    if (drag.samples.length > 20) drag.samples.shift();
    if (!drag.scrolling && isScrollDrag(drag, { x: e.clientX, y: e.clientY })) {
      drag.scrolling = true;
      clearPressed();
    }
    if (drag.scrolling) list.scrollLeft = drag.startScroll - (e.clientX - drag.x);
  });
  const finish = (e, cancelled) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    clearPressed();
    if (cancelled) return;
    if (d.scrolling) {
      const v = scrollVelocity(d.samples);
      if (Math.abs(v) > FLING_MIN_VELOCITY) startMomentum(v);
      return; // a swipe never commits
    }
    if (d.stoppedMomentum) return; // that touch only stopped the strip
    if (d.index >= 0 && isTap(d, { x: e.clientX, y: e.clientY, t: e.timeStamp },
                               d.mouse ? { minDuration: 0 } : {})) {
      // Candidates may have re-rendered mid-press (dictionary load);
      // commit the same word, not whatever now sits at the old index.
      const i = state.cands[d.index]?.text === d.text
        ? d.index
        : state.cands.findIndex((c) => c.text === d.text);
      if (i >= 0) commit(i);
    }
  };
  list.addEventListener('pointerup', (e) => finish(e, false));
  list.addEventListener('pointercancel', (e) => finish(e, true));
  list.addEventListener('contextmenu', (e) => e.preventDefault());
}

function commit(i = state.sel) {
  const c = state.cands[i];
  if (c) insert(c.text);
  state.buffer = '';
  refresh();
}

function commitRaw() {
  if (state.buffer) insert(state.buffer);
  state.buffer = '';
  refresh();
}

// Single entry point for physical and on-screen keys. Returns true if handled.
function press(key) {
  const { mode, buffer } = state;
  if (mode === 'raw') return false;

  if (key === 'Backspace') {
    if (!buffer) return false;
    state.buffer = [...buffer].slice(0, -1).join('');
    refresh();
    return true;
  }
  if (key === 'Escape') { if (!buffer) return false; state.buffer = ''; refresh(); return true; }
  if (key === 'Enter') { if (!buffer) return false; commitRaw(); return true; }
  if (key === ' ') {
    if (!buffer) return false;
    commit();
    return true;
  }
  if (buffer && state.cands.length && (key === 'ArrowRight' || key === 'ArrowDown')) { state.sel = (state.sel + 1) % state.cands.length; render(); return true; }
  if (buffer && state.cands.length && (key === 'ArrowLeft' || key === 'ArrowUp')) { state.sel = (state.sel - 1 + state.cands.length) % state.cands.length; render(); return true; }
  if (key.length !== 1) return false;

  if (mode === 'cmn') {
    const z = ZHUYIN_LAYOUT[key.toLowerCase()];
    if (!z) return false;
    state.buffer += z;
  } else if (mode === 'ind' && /[a-z'-]/i.test(key) && (buffer || /[a-z']/i.test(key))) {
    state.buffer += key.toLowerCase();
  } else if (mode !== 'ind' && (/[a-z]/i.test(key) || (buffer && /[1-8'-]/.test(key)))) {
    state.buffer += key.toLowerCase();
  } else {
    if (buffer) commitRaw();
    return false;
  }
  refresh();
  return true;
}

pad.addEventListener('keydown', (e) => {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (press(e.key)) e.preventDefault();
});

// On-screen keys. Letter keys fire on pointerdown for fast typing.
// Commit keys (space/enter, opts.commit) fire once on pointerup instead:
// pointer capture keeps the release delivered to the key even if the
// finger slides off while held, so a long press that drifts still
// commits exactly once instead of being lost — and never repeats.
// Backspace (opts.repeat) fires on pointerdown, then repeats while held.
// Every key captures its pointer, suppresses the long-press context
// menu/callout, and ignores extra fingers while already pressed.
// preventDefault keeps focus (and the caret) in the textarea.
const REPEAT_DELAY_MS = 400;
let pendingCommit = null; // flush fn of a held commit key, if any
const REPEAT_INTERVAL_MS = 60;
function keyButton(label, sub, onPress, cls = '', opts = {}) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `key ${cls}`.trim();
  b.textContent = label;
  if (sub) {
    const s = document.createElement('small');
    s.textContent = sub;
    b.append(s);
  }
  let active = null; // { id, x, y, t } of the owning pointer
  let repeatTimer = null;
  const stopRepeat = () => {
    if (repeatTimer !== null) { clearTimeout(repeatTimer); clearInterval(repeatTimer); repeatTimer = null; }
  };
  let flushSelf = null;
  const endPress = () => {
    active = null; stopRepeat(); b.classList.remove('pressed');
    if (pendingCommit === flushSelf) pendingCommit = null;
    flushSelf = null;
  };
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (active) return; // already held by another finger
    if (pendingCommit) pendingCommit(); // held space/enter commits before this key
    active = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, mouse: e.pointerType === 'mouse' };
    try { b.setPointerCapture(e.pointerId); } catch { /* mouse/older browsers */ }
    b.classList.add('pressed');
    if (opts.commit) {
      // Wait for release (see pointerup), unless another key is pressed
      // first, which flushes this commit to preserve typing order.
      flushSelf = () => { if (active) { endPress(); onPress(); } };
      pendingCommit = flushSelf;
      return;
    }
    onPress();
    if (opts.repeat) {
      const id = e.pointerId;
      repeatTimer = setTimeout(() => {
        if (!active || active.id !== id || !b.isConnected) { stopRepeat(); return; }
        repeatTimer = setInterval(() => {
          if (active && active.id === id && b.isConnected) onPress(); else stopRepeat();
        }, REPEAT_INTERVAL_MS);
      }, REPEAT_DELAY_MS);
    }
  });
  b.addEventListener('pointerup', (e) => {
    if (!active || e.pointerId !== active.id) return;
    const s = active;
    endPress(); // clear first: one press can only ever fire once
    e.preventDefault();
    if (opts.commit && isCommitPress(s, { x: e.clientX, y: e.clientY, t: e.timeStamp },
                                     s.mouse ? { minDuration: 0 } : {})) {
      onPress();
    }
  });
  b.addEventListener('pointercancel', (e) => {
    if (!active || e.pointerId !== active.id) return;
    const s = active;
    endPress();
    // Some Android browsers cancel the pointer on long-press (context
    // menu/callout) despite preventDefault, which lost a deliberate
    // space long-press. A commit key held this long was intentional,
    // so commit once; short cancels (system gestures) still do not.
    if (opts.commit && isCommitPress(s, { x: e.clientX, y: e.clientY, t: e.timeStamp },
                                     { minDuration: 300 })) {
      onPress();
    }
  });
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  return b;
}

function insertKey(ch) {
  if (!press(ch)) insert(ch);
}

function buildKeyboard() {
  pendingCommit = null;
  const kbd = $('kbd');
  kbd.replaceChildren();
  if (state.mode === 'raw') {
    // Direct mode: only editing helpers; typing uses the system/physical keyboard.
    const row = document.createElement('div');
    row.className = 'row';
    row.append(keyButton('空白', '', () => insert(' '), 'wide', { commit: true }), keyButton('⌫', '', backspace, 'fn', { repeat: true }), keyButton('↵', '', () => insert('\n'), 'fn', { commit: true }));
    kbd.append(row);
    return;
  }
  for (const r of ROWS) {
    const row = document.createElement('div');
    row.className = 'row';
    for (const k of r) {
      const z = ZHUYIN_LAYOUT[k];
      if (state.mode === 'cmn') row.append(keyButton(z || k, k, () => insertKey(k)));
      else row.append(keyButton(k, '', () => insertKey(k)));
    }
    if (r === ROWS[3]) {
      row.append(keyButton('⌫', '', backspace, 'fn', { repeat: true }));
    }
    kbd.append(row);
  }
  const last = document.createElement('div');
  last.className = 'row';
  if (state.mode !== 'cmn') last.append(keyButton('-', '', () => insertKey('-')));
  if (state.mode === 'ind') last.append(keyButton("'", '喉塞音', () => insertKey("'")));
  last.append(
    keyButton('空白 / 選字', '', () => { if (!press(' ')) insert(' '); }, 'wide', { commit: true }),
    keyButton('↹', '下一個', () => press('ArrowRight'), 'fn'),
    keyButton('↵', '', () => { if (!press('Enter')) insert('\n'); }, 'fn', { commit: true }),
  );
  kbd.append(last);
}

function backspace() {
  if (press('Backspace')) return;
  const s = pad.selectionStart;
  if (s !== pad.selectionEnd) pad.setRangeText('', s, pad.selectionEnd, 'end');
  else if (s > 0) {
    const prev = [...pad.value.slice(0, s)].pop();
    pad.setRangeText('', s - prev.length, s, 'end');
  }
}

function buildSymbols() {
  const box = $('symbols');
  const addGroup = (chars) => {
    for (const ch of chars) box.append(keyButton(ch, '', () => insert(ch), 'sym'));
    const sep = document.createElement('span');
    sep.className = 'sep';
    box.append(sep);
  };
  addGroup(EXT_BOPOMOFO);
  addGroup(TONES_BPMF);
  addGroup(LATIN_EXTRA);
  for (const b of box.querySelectorAll('.key')) b.className = '';
}

function setMode(mode) {
  commitRaw();
  state.mode = mode;
  for (const b of document.querySelectorAll('#modes button')) b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
  $('hint').textContent = HINTS[mode];
  $('subbar').hidden = mode !== 'hak' && mode !== 'ind';
  $('hak-dialect-wrap').hidden = mode !== 'hak';
  $('ind-lang-wrap').hidden = mode !== 'ind';
  pad.lang = { nan: 'nan', hak: 'hak', cmn: 'cmn', ind: 'und', raw: 'zh-Hant-TW' }[mode] || 'zh-Hant-TW';
  buildKeyboard();
  refresh();
  pad.focus({ preventScroll: true });
}

function setNative(on) {
  $('toggle-native').setAttribute('aria-pressed', String(on));
  $('kbd').hidden = on;
  // inputmode=none stops phones/tablets from popping up their own keyboard over ours.
  pad.setAttribute('inputmode', on ? 'text' : 'none');
}

for (const b of document.querySelectorAll('#modes button')) b.addEventListener('click', () => setMode(b.dataset.mode));
$('toggle-symbols').addEventListener('click', (e) => {
  const open = $('symbols').hidden;
  $('symbols').hidden = !open;
  e.currentTarget.setAttribute('aria-pressed', String(open));
});
$('toggle-native').addEventListener('click', () => setNative($('toggle-native').getAttribute('aria-pressed') !== 'true'));
$('copy').addEventListener('click', () => navigator.clipboard?.writeText(pad.value));
$('clear').addEventListener('click', () => { pad.value = ''; state.buffer = ''; refresh(); pad.focus(); });

for (const d of HAKKA_DIALECTS) {
  const o = document.createElement('option');
  o.value = d.id; o.textContent = d.name;
  $('hak-dialect').append(o);
}
$('hak-dialect').value = state.hakDialect;
$('hak-dialect').addEventListener('change', (e) => { state.hakDialect = e.target.value; refresh(); pad.focus({ preventScroll: true }); });
{
  const o = document.createElement('option');
  o.value = ''; o.textContent = '未指定';
  $('ind-lang').append(o);
  for (const l of INDIGENOUS_LANGUAGES) {
    const opt = document.createElement('option');
    opt.value = l.slug; opt.textContent = `${l.name}（尚無詞庫）`;
    $('ind-lang').append(opt);
  }
}
$('ind-lang').addEventListener('change', (e) => { state.indLang = e.target.value; refresh(); pad.focus({ preventScroll: true }); });

const coarse = matchMedia('(pointer: coarse)').matches;
setupCandidateStrip();
buildSymbols();
setNative(false);
if (!coarse) pad.setAttribute('inputmode', 'text'); // desktop: physical keyboard is the primary path
setMode('nan');

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // A page left open across a deploy keeps running the old code; when a
  // new service worker takes over, offer a one-tap reload instead of
  // silently staying stale. The footer version shows which build runs.
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register('sw.js').then((reg) => {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return; // first install, not an update
    const banner = $('update-banner');
    if (banner) banner.hidden = false;
  });
  $('update-banner')?.addEventListener('click', () => location.reload());
}
