import { Dictionary } from './engine.js';
import { createEngineService } from './engine-service.js';
import { createCompositionState } from './composition-state.js';
import { createHostTextInputAdapter } from './host-text-input.js';
import { loadDictionary, loadFrequencies } from './dictdata.js';
import {
  DACHEN_ROWS, DACHEN_MAP, createDoubleTap, LANGS, LANG_NAME, LANG_BADGE, IND_LANGS, ROWS, SYM_ROWS, FULLWIDTH, QUOTES, variantsFor, hasVariants, cycleList,
} from './layout.js';
import { normalizeOrder, normalizeOff } from './settings.js';
import { HAK_DIALECTS, hakDialect, normalizeHakDialect } from './hakka.js';
import { isLearningAllowed, buildLearningExport, clearLearningData } from './privacy.js';
import { isTap, isScrollDrag, scrollVelocity, FLING_MIN_VELOCITY, COMMIT_KEY_MIN_DURATION_MS } from './gesture.js';
import { candidateIndexForDigit, candidateNumber } from './selectkeys.js';
import { spacebarToneMetadata } from './phonology.js';
import { candidateLanguage, candidateReadingGroups, dachenKeyLabels, defaultCandidateIndex, shiftBehavior, shouldCommitSpaceTap, dachenSpacebarAction } from './ime-ui.js';
import {
  normalizeOneHand, normalizeOneHandWidth, normalizeGlide,
  isGlideStart, pathLetters, decodeGlide,
} from './glide.js';

// Dictionaries load in the background; typing works (conversions only) before they arrive.
const dicts = Object.fromEntries(LANGS.map((l) => [l, new Dictionary([])]));
const loading = new Set(LANGS);

const $ = (id) => document.getElementById(id);
const pad = $('pad');
// Android IME shell injects window.AndroidIME (commit/deleteBefore/moveCaret).
// When present this page is the system keyboard: no pad, text goes to the host app.
const androidBridge = typeof window !== 'undefined' ? window.AndroidIME : null;
// Do not treat a partial Android/browser integration object as the native IME.
// Browser previews, including Android Chrome, must retain the web layout picker.
const IME = androidBridge &&
  typeof androidBridge.commit === 'function' &&
  typeof androidBridge.setComposingText === 'function' &&
  typeof androidBridge.finishComposingText === 'function' &&
  typeof androidBridge.getKbdMode === 'function'
  ? androidBridge
  : null;
const hostInput = createHostTextInputAdapter({
  androidBridge: IME,
  textarea: IME ? null : pad,
  dispatchInput: () => pad.dispatchEvent(new Event('input')),
});
if (IME) document.body.classList.add('ime-mode');
const popup = $('popup');
const LONG_PRESS_MS = 380;

const compositionState = createCompositionState();

const state = {
  order: [...LANGS],
  on: true,       // conversion on/off
  get buffer() { return compositionState.buffer; },
  get dachenToneEntered() { return compositionState.toneEntered; },
  get spacebarSelectionArmed() { return compositionState.selectionArmed; },
  cands: [],
  sel: 0,
  shift: false,   // on-screen Shift latch (variant cycling)
  caps: false,    // capital for the next letter (or until switched off when locked)
  lock: false,    // caps locked (double-tap Aa)
  cycle: null,    // {key, i, len, upper, direct}: last Shift-cycle, valid until anything else happens
  native: false,
  layer: 'abc',   // 'abc' letters | 'sym' punctuation and symbols
  fullwidth: true, // type full-width punctuation (，。？) while converting
  ind: 'ami',     // the Indigenous language whose word list is used
  hakDialect: 'sixian', // the Hakka dialect whose dictionary/tone system is used
  off: [],        // languages switched off in the priority list
  kbd: 'qwerty',  // 'qwerty' | 'dachen'
  out: 'han',     // output script: 'han' | 'both' (漢字(拼音)) | 'latin'
  sugg: [],       // next-word suggestions shown while not composing
  numSelect: false, // digit keys 1-9 pick candidates while composing (#20); off by default so tone digits (tai5) keep working
  numberRow: false, // optional dedicated QWERTY number row
  sensitive: false, // password / no-personalized-learning field: never learn (#22)
  oneHand: 'off',   // one-hand keyboard: 'off' | 'left' | 'right' (#44)
  oneHandWidth: 80, // one-hand width, percent of the full width (#44)
  glide: true,      // glide (swipe) typing on letter keys (#40)
  glideFor: '',     // buffer the glide candidates below belong to
  glideCands: null, // candidates from glide alternatives, while buffer === glideFor
  candidatePage: false,
  candidateWordOnly: false,
  candidateDetailIndex: null,
  candidateDetailVisible: false,
  candidateDetailPinned: false,
  typoSuggestions: true,
  autoCorrect: false,
};

// On Android the app settings screen and this keyboard share one source of
// truth: SharedPreferences via the bridge (order/off). localStorage mirrors it
// and is the fallback on the web; a pre-existing localStorage order (set by
// long-pressing space before this existed) is migrated into the bridge.
const bridgeGet = (k) => {
  try {
    if (k === 'hakDialect') return IME?.getHakDialect?.() || null;
    if (k === 'numSelect') { const v = IME?.getNumSelect?.(); return typeof v === 'boolean' ? v : null; }
    if (k === 'numberRow') { const v = IME?.getNumberRow?.(); return typeof v === 'boolean' ? v : null; }
    if (k === 'oneHand') return IME?.getOneHand?.() || null;
    if (k === 'oneHandWidth') { const v = IME?.getOneHandWidth?.(); return typeof v === 'number' && v > 0 ? v : null; }
    if (k === 'glide') { const v = IME?.getGlide?.(); return typeof v === 'boolean' ? v : null; }
    const raw = k === 'order' ? IME?.getOrder?.() : k === 'off' ? IME?.getOff?.() : null;
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
};
const store = {
  get(k) {
    const fromBridge = bridgeGet(k);
    // Boolean false is a real bridge answer (numSelect off), not absence.
    if (fromBridge || fromBridge === false) return fromBridge;
    try { return JSON.parse(localStorage.getItem(`ime-tw-${k}`)); } catch { return null; }
  },
  set(k, v) {
    try { localStorage.setItem(`ime-tw-${k}`, JSON.stringify(v)); } catch { /* ignore */ }
    try {
      if (k === 'order') IME?.setOrder?.(JSON.stringify(v));
      if (k === 'off') IME?.setOff?.(JSON.stringify(v));
      if (k === 'hakDialect') IME?.setHakDialect?.(v);
      if (k === 'numSelect') IME?.setNumSelect?.(v === true);
      if (k === 'numberRow') IME?.setNumberRow?.(v === true);
      if (k === 'oneHand') IME?.setOneHand?.(v);
      if (k === 'oneHandWidth') IME?.setOneHandWidth?.(v);
      if (k === 'glide') IME?.setGlide?.(v === true);
    } catch { /* ignore */ }
  },
};

try { state.sensitive = IME?.isSensitive?.() === true; } catch { /* web */ }
state.typoSuggestions = store.get('typo') !== false;
state.autoCorrect = store.get('autoCorrect') === true;
state.order = normalizeOrder(store.get('order'), LANGS);
state.off = normalizeOff(store.get('off'), LANGS);
// Migrate a keyboard-only order into shared storage so the app screen sees it.
if (IME?.setOrder && !bridgeGet('order')) store.set('order', state.order);
if (IME?.setOff && !bridgeGet('off') && state.off.length) store.set('off', state.off);
if (IND_LANGS.some(([c]) => c === store.get('ind'))) state.ind = store.get('ind');
state.hakDialect = normalizeHakDialect(store.get('hakDialect'));
if (store.get('fullwidth') === false) state.fullwidth = false;
const imeMode = IME?.getKbdMode?.();
state.kbd = ['qwerty', 'dachen'].includes(imeMode) ? imeMode : (['qwerty', 'dachen'].includes(store.get('kbd')) ? store.get('kbd') : 'qwerty');
// Native Android exposes two separately selectable IME services; the web Preview
// has no native mode bridge, so its settings control selects either layout.
if (IME) {
  const layoutPicker = $('keyboard-layout-select');
  if (layoutPicker) { layoutPicker.hidden = true; layoutPicker.style.display = 'none'; }
  const modeNote = $('keyboard-mode-note');
  if (modeNote) modeNote.textContent = 'Android 系統輸入法清單可分別選擇「IME-TW QWERTY」或「IME-TW 改版大千」。';
}
if (['han', 'both', 'latin'].includes(store.get('out'))) state.out = store.get('out');
if (store.get('numSelect') === true) state.numSelect = true;
if (store.get('numberRow') === true) state.numberRow = true;
state.oneHand = normalizeOneHand(store.get('oneHand'));
state.oneHandWidth = normalizeOneHandWidth(store.get('oneHandWidth'));
state.glide = normalizeGlide(store.get('glide'));

// What a candidate writes into the text under the current output mode.
function outText(c) {
  if (!c.latin || c.latin === c.text || state.out === 'han') return c.text;
  return state.out === 'latin' ? c.latin : `${c.text}(${c.latin})`;
}

// What the user taught the keyboard: candidates they reordered, words they picked, which word followed which.
let learn = { pref: store.get('pref') || {}, uni: store.get('uni') || {}, bi: store.get('bi') || {}, tri: store.get('tri') || {} };
let prevWord2 = ''; // word before lastWord, for trigram learning
let lastWord = ''; // last word committed from the candidate bar, for learning word pairs

function bump(map, key, by = 1) {
  map[key] = (map[key] || 0) + by;
  const keys = Object.keys(map);
  if (keys.length > 4000) for (const k of keys) { map[k] = Math.floor(map[k] / 2); if (!map[k]) delete map[k]; }
}

const saveLearn = () => { store.set('pref', learn.pref); store.set('uni', learn.uni); store.set('bi', learn.bi); store.set('tri', learn.tri); };
const prefer = (text) => (state.sensitive ? 0 : Math.min(6, Math.log(1 + (learn.uni[text] || 0)) * 2));

const graphemes = (s) => (typeof Intl.Segmenter === 'function'
  ? Array.from(new Intl.Segmenter().segment(s), (x) => x.segment)
  : [...s]);

// ---- Text output ----

let capNext = false;
function insert(text) {
  if (text.length > 1 && isLearningAllowed(state.sensitive)) {
    const clip = [text, ...(store.get('clip') || []).filter((t) => t !== text)].slice(0, 20);
    store.set('clip', clip);
  }
  if (/[.!?。！？]\s?$/.test(text)) capNext = true;
  hostInput.commit(text);
}

function deleteBeforeCaret() {
  hostInput.deleteBeforeCaret();
}

// Letters, tone marks and the apostrophe/hyphen/^ used in spellings belong to the composing buffer;
// punctuation and symbols commit it and go straight into the text.
const BUFFERABLE = /^[\p{L}\p{M}\p{Sk}0-9'-]/u;

// Returns true when the text went straight into the text area (needed to undo it when cycling).
function emit(text) {
  if (state.on && BUFFERABLE.test(text)) {
    compositionState.setSelectionArmed(false);
    // First tone is implicit in the TPS/romanisation adapters. If the user
    // continues typing after marking it with space, the next syllable starts
    // a fresh tone state; do not serialize a made-up ˉ character.
    if (state.dachenToneEntered) compositionState.setToneEntered(false);
    compositionState.append(text);
    refresh();
    return false;
  }
  if (state.on && state.buffer) commit();
  insert(text);
  return true;
}

function retract(len, direct) {
  if (!direct) {
    compositionState.setBuffer(state.buffer.slice(0, -len));
    refresh();
  } else {
    hostInput.deleteBackwardUnits(len);
  }
}

const prevChar = () => hostInput.previousCharacter();

// Typed punctuation: full-width in Chinese mode, but "3.14" and "10:30" keep their half-width marks.
function punctText(ch) {
  if (!state.fullwidth) return ch;
  if (QUOTES[ch]) return QUOTES[ch][/^$|[\s（「『【《“‘([]/.test(prevChar()) ? 0 : 1];
  if (/\d/.test(prevChar()) && /[.,:]/.test(ch)) return ch;
  return FULLWIDTH[ch] ?? ch;
}

function typePunct(ch) {
  state.cycle = null;
  if (state.on && state.buffer) commit();
  insert(state.on ? punctText(ch) : ch);
}

function moveCaret(d) {
  state.cycle = null;
  if (state.buffer) commit();
  lastWord = ''; prevWord2 = '';
  hostInput.moveCaret(d);
}

// ---- Composition ----

// Languages in priority order, without the ones switched off.
const activeOrder = () => state.order.filter((l) => !state.off.includes(l));

// Web, Android and future native hosts share this same engine service boundary.
// Platform shells provide dictionaries and language priority; engine logic stays centralized.
const engineService = createEngineService({
  getDictionaries: () => dicts,
  getLanguageOrder: activeOrder,
});

// The user's manual order for this buffer first, then words they picked before, then the engine's ranking.
function personalise(list) {
  if (state.sensitive) return list; // no personal-dictionary ranking in password fields
  const pref = learn.pref[state.buffer.toLowerCase()] || [];
  const rank = (c) => {
    const i = pref.indexOf(c.text);
    if (i >= 0) return -1e6 + i;
    return c.langs.length ? -(learn.uni[c.text] || 0) : 0;
  };
  return list.map((c, i) => [c, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([c]) => c);
}

let lastComposingText = IME ? '' : null;
function syncComposingText() {
  if (hostInput.kind !== 'android' || state.buffer === lastComposingText) return;
  if (state.buffer) hostInput.setComposingText(state.buffer);
  else hostInput.finishComposingText();
  lastComposingText = state.buffer;
}

function refresh() {
  state.candidateDetailIndex = null;
  state.candidateDetailVisible = false;
  state.candidateDetailPinned = false;
  // Update the host composing span only when its text actually changes.
  // Avoid duplicate InputConnection transactions during UI-only renders.
  syncComposingText();
  // Glide alternatives stay until the buffer changes (typing, backspace
  // or committing all change it, which drops back to normal candidates).
  if (state.buffer && !state.dachenToneEntered && state.glideCands && state.glideFor === state.buffer) {
    state.cands = state.glideCands;
    state.sel = 0;
    render();
    return;
  }
  const toneInput = spacebarToneMetadata({
    keyboardMode: state.kbd,
    composing: Boolean(state.buffer),
    toneEntered: state.dachenToneEntered,
  });
  const candidateOptions = state.sensitive
    ? { typo: false, hakDialect: state.hakDialect, context: '', prev2: '', bigram: {}, trigram: {}, toneInput }
    : { typo: state.typoSuggestions, hakDialect: state.hakDialect, context: lastWord, prev2: prevWord2 && lastWord ? `${prevWord2} ${lastWord}` : '', bigram: learn.bi, trigram: learn.tri, toneInput };
  const ranked = engineService.getCandidates({
    buffer: state.buffer,
    order: activeOrder(),
    limit: 40,
    prefer,
    options: candidateOptions,
  });
  // Preserve phonological tone ordering while an explicit tone event is active;
  // personal preferences resume on the next composition update.
  state.cands = toneInput ? ranked : personalise(ranked);
  state.sel = defaultCandidateIndex(state.cands, state.autoCorrect && !state.sensitive);
  render();
}

// Next-word suggestions: words that followed the last one before, then compounds starting with the text so far.
function suggest() {
  if (state.sensitive) return []; // never surface learned words in a password field
  const before = hostInput.textBeforeCaret() ?? lastWord;
  const out = [];
  const seen = new Set();
  const add = (c) => { if (!seen.has(c.text)) { seen.add(c.text); out.push(c); } };
  if (lastWord && before.endsWith(lastWord)) {
    const next = learn.bi[lastWord] || {};
    Object.entries(next).sort((a, b) => b[1] - a[1]).slice(0, 4).forEach(([text]) => add({ text, label: '常接', langs: [] }));
  }
  if (state.on) engineService.getPredictions({ before, order: activeOrder() }).forEach(add);
  return out.slice(0, 10);
}

function renderCandidateDetail(source = state.buffer ? state.cands : state.sugg) {
  const panel = $('candidate-detail');
  if (!panel) return;
  const candidate = state.candidateDetailVisible ? source[state.candidateDetailIndex] : null;
  const hasCandidateBand = Boolean(IME) || Boolean(state.buffer) || state.sugg.length > 0;
  panel.replaceChildren();
  panel.hidden = !candidate && !hasCandidateBand;
  panel.setAttribute('aria-hidden', String(!candidate));
  document.body.classList.toggle('has-candidate-detail', Boolean(candidate));
  if (!candidate) {
    if (state.buffer) panel.textContent = '長按候選查看語言、讀音與意義';
    else if (state.sugg.length) panel.textContent = '下一詞建議 · 點選候選插入';
    else if (IME) panel.textContent = '長按候選可查看語言、讀音與意義';
    return;
  }
  const groups = candidateReadingGroups(candidate, activeOrder(), LANG_NAME);
  for (const group of groups) {
    const line = document.createElement('div');
    line.className = 'candidate-detail-language';
    line.dataset.language = group.code;
    const name = document.createElement('b');
    name.textContent = group.label;
    const reading = document.createElement('span');
    reading.textContent = group.readings.join('、') || '讀音未提供';
    line.append(name, reading);
    if (group.dialects.length) {
      const dialect = document.createElement('small');
      dialect.textContent = group.dialects.join('、');
      line.append(dialect);
    }
    panel.append(line);
  }
  if (candidate.meaning) {
    const meaning = document.createElement('div');
    meaning.className = 'candidate-detail-meaning';
    meaning.textContent = candidate.meaning;
    panel.append(meaning);
  }
  if (candidate.label) {
    const label = document.createElement('span');
    label.className = 'candidate-detail-source';
    label.textContent = candidate.label;
    panel.append(label);
  }
}

function showCandidateDetail(index, pinned = false) {
  const source = state.buffer ? state.cands : state.sugg;
  if (!source[index]) return;
  state.candidateDetailIndex = index;
  state.candidateDetailVisible = true;
  state.candidateDetailPinned = pinned;
  renderCandidateDetail(source);
}

function render() {
  document.body.classList.toggle('is-composing', Boolean(state.buffer));
  $('buffer').textContent = state.buffer;
  $('buffer').dataset.dachenToneEntered = String(state.dachenToneEntered);
  $('buffer').dataset.spacebarSelectionArmed = String(state.spacebarSelectionArmed);
  const list = $('cands');
  state.sugg = state.buffer ? [] : suggest();
  document.body.classList.toggle('has-suggestions', !state.buffer && state.sugg.length > 0);
  const shown = state.buffer ? state.cands : state.sugg;
  list.replaceChildren(...shown.map((c, i) => {
    const li = document.createElement('li');
    const num = candidateNumber(i, { enabled: state.numSelect, composing: Boolean(state.buffer) });
    if (num) {
      const n = document.createElement('span');
      n.className = 'num';
      n.textContent = num;
      n.setAttribute('aria-hidden', 'true');
      li.append(n);
    }
    li.append(outText(c));
    if (c.label) {
      const s = document.createElement('small');
      s.textContent = c.label;
      li.append(s);
    }
    if (c.glide && c.glide !== state.buffer) {
      const g = document.createElement('small');
      g.className = 'glide';
      g.textContent = `滑行 ${c.glide}`;
      li.append(g);
    }
    if (c.dialect) {
      const d = document.createElement('small');
      d.className = 'dialect';
      d.textContent = c.dialect;
      li.append(d);
    }
    if (c.langs.length) {
      const b = document.createElement('span');
      b.className = 'badge';
      b.textContent = c.langs.map((l) => LANG_BADGE[l]).join('');
      b.title = c.langs.map((l) => LANG_NAME[l]).join('、');
      li.append(b);
    }
    if (c.src) li.title = c.src;
    if (!state.buffer) li.className = state.candidatePage && i === state.sel ? 'sugg sel' : 'sugg';
    else if (i === state.sel) li.className = 'sel';
    li.dataset.index = i;
    li.dataset.kind = state.buffer ? 'cand' : 'sugg';
    li.dataset.languages = (c.langs || []).join(',');
    li.dataset.reading = c.latin || '';
    li.dataset.source = c.src || '';
    return li;
  }));
  list.querySelector('.sel')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  renderCandidateDetail(shown);
  updateSpaceLanguageLabel();
  const all = $('candidate-all');
  if (all) {
    const source = state.buffer ? state.cands : state.sugg;
    const nodes = [...list.children].map((node, i) => ({ node, i })).filter(({ i }) =>
      !state.candidateWordOnly || graphemes(source[i]?.text || '').length > 1);
    all.replaceChildren(...nodes.map(({ node, i }) => {
      const clone = node.cloneNode(true);
      clone.dataset.index = String(i);
      return clone;
    }));
    all.querySelectorAll('li').forEach((node) => node.classList.toggle('sel', Number(node.dataset.index) === state.sel));
  }
  const page = $('candidate-page');
  if (page) page.hidden = !state.candidatePage;
  $('candidate-expand')?.setAttribute('aria-expanded', String(state.candidatePage));
  const expand = $('candidate-expand');
  if (expand) { expand.textContent = state.candidatePage ? '▴' : '▾'; expand.setAttribute('aria-label', state.candidatePage ? '收合完整候選' : '展開完整候選'); }
}

// Candidate strip gestures, handled once on the list (items are rebuilt
// every render). We implement drag-scroll ourselves (touch-action: none
// in style.css) instead of native pan scrolling: committing on
// pointerdown (the old behaviour) meant a swipe to later candidates
// chose whatever the finger first touched, and native momentum meant a
// touch meant to stop the strip committed too. Here: movement past the
// threshold is scrolling and never commits; a touch that stops momentum
// is consumed without committing; only a deliberate, stationary tap
// (>=50ms for touch, so grazes do not choose) commits.
function setupCandidateStrip() {
  const list = $('cands');
  let drag = null;
  let momentum = null;
  const stopMomentum = () => { if (momentum) { cancelAnimationFrame(momentum.raf); momentum = null; } };
  const startMomentum = (velocity) => {
    stopMomentum();
    let v = velocity;
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(now - last, 50);
      last = now;
      const max = list.scrollWidth - list.clientWidth;
      list.scrollLeft = Math.max(0, Math.min(max, list.scrollLeft + v * dt));
      v *= Math.exp(-dt / 280);
      if (Math.abs(v) < 0.02 || list.scrollLeft <= 0 || list.scrollLeft >= max) { momentum = null; return; }
      momentum = { raf: requestAnimationFrame(step), velocity: v };
    };
    momentum = { raf: requestAnimationFrame(step), velocity: v };
  };
  const clearPressed = () => list.querySelector('.pressed')?.classList.remove('pressed');
  let detailTimer = null;
  let detailShownForPress = false;
  const clearDetailTimer = () => { if (detailTimer) { clearTimeout(detailTimer); detailTimer = null; } };
  list.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const li = e.target.closest?.('li[data-index]');
    if (li) showCandidateDetail(Number(li.dataset.index));
  });
  const hideTransientCandidateDetail = () => {
    if (!state.candidateDetailVisible || state.candidateDetailPinned) return;
    state.candidateDetailVisible = false;
    state.candidateDetailIndex = null;
    renderCandidateDetail();
  };
  // pointerout is more reliable than pointerleave in embedded WebViews,
  // especially when the pointer crosses descendants rebuilt during render.
  list.addEventListener('pointerout', (e) => {
    if (e.relatedTarget && list.contains(e.relatedTarget)) return;
    hideTransientCandidateDetail();
  });
  list.addEventListener('pointerleave', hideTransientCandidateDetail);
  list.addEventListener('pointerdown', (e) => {
    e.preventDefault(); // keep focus/caret in the textarea
    e.stopPropagation();
    clearDetailTimer();
    detailShownForPress = false;
    if (drag) return; // one finger owns the gesture
    const stoppedMomentum = Boolean(momentum);
    stopMomentum();
    const li = e.target.closest?.('li');
    const shown = state.buffer ? state.cands : state.sugg;
    const index = li ? Number(li.dataset.index) : -1;
    drag = {
      id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp,
      mouse: e.pointerType === 'mouse',
      startScroll: list.scrollLeft, scrolling: false, stoppedMomentum,
      index, kind: li?.dataset.kind,
      text: index >= 0 ? shown[index]?.text : undefined,
      samples: [{ x: e.clientX, t: e.timeStamp }],
    };
    capture(list, e);
    if (li && !stoppedMomentum) {
      li.classList.add('pressed');
      detailTimer = setTimeout(() => {
        if (drag?.id === e.pointerId && !drag.scrolling) {
          detailShownForPress = true;
          showCandidateDetail(index, true);
        }
      }, 420);
    }
  });
  list.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.samples.push({ x: e.clientX, t: e.timeStamp });
    if (drag.samples.length > 20) drag.samples.shift();
    if (isScrollDrag(drag, { x: e.clientX, y: e.clientY })) clearDetailTimer();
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
    clearDetailTimer();
    clearPressed();
    if (cancelled) return;
    if (d.scrolling) {
      const v = scrollVelocity(d.samples);
      if (Math.abs(v) > FLING_MIN_VELOCITY) startMomentum(v);
      return; // a swipe never commits
    }
    if (d.stoppedMomentum) return; // that touch only stopped the strip
    if (detailShownForPress) { detailShownForPress = false; return; }
    if (d.index < 0 || !isTap(d, { x: e.clientX, y: e.clientY, t: e.timeStamp },
                               d.mouse ? { minDuration: 0 } : {})) return;
    // Candidates may have re-rendered mid-press (dictionary load);
    // commit the same word, not whatever now sits at the old index.
    if (d.kind === 'cand' && state.buffer) {
      const i = state.cands[d.index]?.text === d.text
        ? d.index
        : state.cands.findIndex((c) => c.text === d.text);
      if (i >= 0) commit(i);
    } else if (d.kind === 'sugg' && !state.buffer) {
      const c = state.sugg[d.index]?.text === d.text
        ? state.sugg[d.index]
        : state.sugg.find((x) => x.text === d.text);
      if (c) acceptSuggestion(c);
    }
  };
  list.addEventListener('pointerup', (e) => finish(e, false));
  list.addEventListener('pointercancel', (e) => finish(e, true));
  list.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); });
  list.addEventListener('selectstart', (e) => e.preventDefault());
  list.addEventListener('dragstart', (e) => e.preventDefault());
}
setupCandidateStrip();
document.addEventListener('contextmenu', (e) => {
  if (e.target.closest?.('#candidate-strip, #candidate-page')) { e.preventDefault(); e.stopPropagation(); }
}, true);
document.addEventListener('selectstart', (e) => {
  if (e.target.closest?.('#candidate-strip, #candidate-page')) e.preventDefault();
}, true);
$('function-menu')?.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); openMenu(); });
$('function-settings')?.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); openSettings(); });
$('function-clipboard')?.addEventListener('click', () => {
  openMenu('personal');
  $('clip-list')?.scrollIntoView({block:'center'});
});
$('function-language')?.addEventListener('click', (e) => {
  e.preventDefault();
  e.stopPropagation();
  closePops();
  openLanguagePanel();
});

$('candidate-expand')?.addEventListener('click', (e) => {
  e.preventDefault();
  e.stopPropagation();
  state.candidatePage = !state.candidatePage;
  render();
});
$('candidate-all')?.addEventListener('click', (e) => {
  const li = e.target.closest('li[data-index]');
  if (!li) return;
  const i = Number(li.dataset.index);
  if (state.buffer) commit(i);
  else if (state.sugg[i]) acceptSuggestion(state.sugg[i]);
  state.candidatePage = false;
  render();
});
$('candidate-up')?.addEventListener('click', () => { moveSelection(-1); render(); });
$('candidate-down')?.addEventListener('click', () => { moveSelection(1); render(); });
$('candidate-enter')?.addEventListener('click', () => {
  if (state.buffer) commit(state.sel);
  else if (state.candidatePage && state.sugg[state.sel]) acceptSuggestion(state.sugg[state.sel]);
  else insert(String.fromCharCode(10));
  state.candidatePage = false;
  render();
});
$('candidate-input')?.addEventListener('click', () => {
  commitRaw();
  state.candidatePage = false;
  render();
});
$('candidate-correction')?.addEventListener('click', () => {
  const enabled = store.get('typo') !== false;
  store.set('typo', !enabled);
  $('candidate-correction')?.setAttribute('aria-pressed', String(!enabled));
  refresh();
});
$('candidate-words')?.addEventListener('click', () => {
  state.candidateWordOnly = !state.candidateWordOnly;
  $('candidate-words')?.setAttribute('aria-pressed', String(state.candidateWordOnly));
  render();
});


function learnWord(text) {
  if (!isLearningAllowed(state.sensitive)) return;
  const before = hostInput.textBeforeCaret();
  const adjacent = Boolean(lastWord) && (hostInput.kind === 'android' || (before || '').endsWith(lastWord));
  if (adjacent) {
    learn.bi[lastWord] = learn.bi[lastWord] || {};
    bump(learn.bi[lastWord], text);
  }
  if (adjacent && prevWord2 && lastWord) {
    const key = `${prevWord2} ${lastWord}`;
    learn.tri[key] = learn.tri[key] || {};
    bump(learn.tri[key], text);
  }
  bump(learn.uni, text);
  prevWord2 = adjacent ? lastWord : '';
  lastWord = text;
  saveLearn();
}

function commitAtBoundary() {
  commit(state.sel);
}

function commit(i = state.sel) {
  compositionState.setToneEntered(false);
  compositionState.setSelectionArmed(false);
  state.cycle = null;
  doubleTap.reset(); clearPreview();
  const c = state.cands[i];
  if (c) {
    if (c.langs.length) learnWord(c.text);
    insert(outText(c));
  }
  compositionState.setBuffer('');
  refresh();
}

function acceptSuggestion(c) {
  state.cycle = null;
  learnWord(c.text);
  insert(c.text);
  render();
  pad.focus({ preventScroll: true });
}

// Manual reorder from the long-press popup: remember the order for this buffer.
function reorderCandidates(texts, picked) {
  if (isLearningAllowed(state.sensitive)) {
    learn.pref[state.buffer.toLowerCase()] = texts;
    saveLearn();
  }
  const rest = state.cands.filter((c) => !texts.includes(c.text));
  state.cands = [...texts.map((t) => state.cands.find((c) => c.text === t)), ...rest];
  state.sel = Math.max(0, texts.indexOf(picked));
  render();
}

function commitRaw() {
  compositionState.setToneEntered(false);
  compositionState.setSelectionArmed(false);
  state.cycle = null;
  doubleTap.reset(); clearPreview();
  if (state.buffer) insert(state.buffer);
  compositionState.setBuffer('');
  refresh();
}

// ---- Key handling ----

// Digit 1-9 while composing picks the numbered candidate (#20).
// Returns true when the digit selected a candidate; otherwise the caller
// treats it as ordinary input (digit itself / tone digit / 大千 symbol).
function pickByDigit(digit) {
  const i = candidateIndexForDigit(digit, {
    enabled: state.numSelect, composing: state.on && Boolean(state.buffer), count: state.cands.length,
  });
  if (i === null) return false;
  commit(i);
  return true;
}

function typePlain(c) {
  state.cycle = null;
  if (pickByDigit(c)) return;
  if (!state.on) { insert(c); return; }
  if (/[A-Za-z]/.test(c) || c === "'" || (state.buffer && /[0-9^-]/.test(c))) {
    if (capNext && store.get('autocap') !== false && !state.buffer && /[a-z]/.test(c)) c = c.toUpperCase();
    capNext = false;
    compositionState.append(c); refresh(); return;
  }
  if (state.buffer) commitAtBoundary();
  insert(c);
}

// Shift+key: insert the best variant; repeating the same key swaps it for the next, ending on the plain key.
function cycleVariant(key) {
  const list = cycleList(key, state.order);
  let i = 0;
  let upper = state.caps;
  const c = state.cycle;
  if (c && c.key === key) {
    retract(c.len, c.direct);
    i = (c.i + 1) % list.length;
    upper = c.upper;
  }
  releaseCaps();
  const text = upper ? list[i].toUpperCase() : list[i];
  const direct = emit(text);
  state.cycle = { key, i, len: text.length, upper, direct };
}

// Non-character keys. Returns true when handled.
function press(key) {
  state.cycle = null;
  setShift(false);
  if (!state.on || !state.buffer) return false;
  const n = state.cands.length;
  switch (key) {
    case 'Backspace':
      compositionState.setBuffer(graphemes(state.buffer).slice(0, -1).join(''));
      refresh();
      return true;
    case 'Escape':
      // Escape cancels rather than commits the host editor's composing span.
      compositionState.setBuffer(''); refresh(); return true;
    case 'Enter': commitRaw(); return true;
    case ' ': commitAtBoundary(); return true;
    case 'ArrowRight': case 'ArrowDown': state.sel = (state.sel + 1) % n; state.candidateDetailIndex = state.sel; state.candidateDetailVisible = true; state.candidateDetailPinned = true; render(); return true;
    case 'ArrowLeft': case 'ArrowUp': state.sel = (state.sel - 1 + n) % n; state.candidateDetailIndex = state.sel; state.candidateDetailVisible = true; state.candidateDetailPinned = true; render(); return true;
    default: return false;
  }
}

const MODIFIERS = ['Shift', 'CapsLock', 'Control', 'Alt', 'Meta', 'AltGraph'];

// Physical keyboard. Shift+letter cycles variants; CapsLock gives capitals; Shift+digit/punctuation types
// the usual symbols (full-width in Chinese mode).
pad.addEventListener('keydown', (e) => {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || MODIFIERS.includes(e.key)) return;
  // 大千 number row is Bopomofo (1=ㄅ...8=ㄚ): while composing, 1-9
  // selects the numbered candidate; with no composition (or the setting
  // off) the key keeps typing its Bopomofo symbol (#20).
  if (state.kbd === 'dachen' && !e.shiftKey && pickByDigit(e.key)) { e.preventDefault(); return; }
  if (state.kbd === 'dachen' && !e.shiftKey && DACHEN_MAP[e.key]) { e.preventDefault(); tapSymbol(DACHEN_MAP[e.key]); return; }
  const m = /^Key([A-Z])$/.exec(e.code);
  if (m && e.shiftKey && hasVariants(m[1].toLowerCase())) { e.preventDefault(); cycleVariant(m[1].toLowerCase()); return; }
  if (state.on) {
    if (/^[A-Za-z0-9]$/.test(e.key) || e.key === "'" || (state.buffer && /^[-^]$/.test(e.key))) { e.preventDefault(); typePlain(e.key); return; }
    if (FULLWIDTH[e.key] || e.key === '"') { e.preventDefault(); typePunct(e.key); return; }
    if (state.buffer && e.key.length === 1 && e.key !== ' ') { commit(); return; }
  }
  if (press(e.key)) e.preventDefault();
});
pad.addEventListener('click', () => { state.cycle = null; });
// Next-word suggestions follow the text before the caret while nothing is being composed.
pad.addEventListener('input', () => { if (!state.buffer) render(); });
document.addEventListener('selectionchange', () => { if (document.activeElement === pad && !state.buffer) render(); });

// ---- On-screen keyboard ----

let shiftBtn;
let capsBtn;

function syncDachenShiftLegends() {
  const shifted = state.kbd === 'dachen' && state.layer === 'abc' && state.shift;
  document.querySelectorAll('#kbd .key[data-key]').forEach((key) => {
    const base = key.dataset.key;
    const next = variantsFor(base, state.order)[0]?.text || '';
    const labels = dachenKeyLabels(base, next, shifted);
    const primary = key.querySelector('.lbl');
    const secondary = key.querySelector('.hint');
    if (primary) primary.textContent = labels.primary;
    if (secondary) secondary.textContent = labels.secondary;
    key.classList.toggle('dachen-shifted', shifted && Boolean(next));
  });
}
function setShift(on) {
  state.shift = on;
  shiftBtn?.setAttribute('aria-pressed', String(on));
  syncDachenShiftLegends();
}

function setCaps(on) {
  state.caps = on;
  if (!on) state.lock = false;
  shiftBtn?.setAttribute('aria-pressed', String(on));
  capsBtn?.setAttribute('aria-pressed', String(on));
  if (capsBtn) capsBtn.textContent = state.lock ? 'AA' : 'Aa';
  $('kbd').classList.toggle('caps', on);
}

// A one-shot capital ends after a key; a locked one (double-tap Aa) stays.
function releaseCaps() {
  if (!state.lock) setCaps(false);
}

let lastCapsTap = 0;

function toggleCaps() {
  const now = Date.now();
  if (state.caps && !state.lock && now - lastCapsTap < 400) {
    state.lock = true;
    setCaps(true);
  } else setCaps(!state.caps);
  lastCapsTap = now;
}

// `tap` types the key's own character when it is neither cycled nor popped up.
function tapKey(base, tap = typePlain) {
  if (state.shift && hasVariants(base)) {
    if (!state.cycle || state.cycle.key === base) { cycleVariant(base); return; }
  }
  setShift(false);
  const c = state.caps && /[a-z]/.test(base) ? base.toUpperCase() : base;
  releaseCaps();
  tap(c);
}

const doubleTap = createDoubleTap();
let previewTimer = null;
function clearPreview() {
  clearTimeout(previewTimer);
  document.querySelectorAll('.key.preview').forEach((b) => {
    b.classList.remove('preview');
    const lbl = b.querySelector('.lbl');
    if (lbl && b.dataset.key) lbl.textContent = b.dataset.key;
  });
}
const showDoubleTapPreview = (c, label) => {
  clearPreview();
  const btn = [...document.querySelectorAll('.key')].find((b) => b.dataset.key === c);
  if (btn) {
    btn.classList.add('preview');
    btn.querySelector('.lbl').textContent = label;
  }
};
const tapSymbol = (c) => {
  state.cycle = null;
  if (state.kbd !== 'dachen') { emit(c); return; }
  const r = doubleTap.press(c, Date.now());
  if (r.action === 'convert') {
    // A variant edit changes the composing input, so any implicit tone
    // previously attached to the old syllable must be cleared.
    compositionState.setToneEntered(false);
    const from = r.from || r.key;
    if (state.buffer.endsWith(from)) {
      compositionState.setBuffer(state.buffer.slice(0, -from.length) + r.target);
      compositionState.setSelectionArmed(true);
      refresh();
    }
    clearPreview();
    // Preview the next member of the fixed key-local sequence, if any.
    if (r.previewTarget) showDoubleTapPreview(c, r.previewTarget);
    return;
  }
  emit(c);
  clearPreview();
  // Preview: the key face shows what a second tap will turn it into.
  if (r.target) showDoubleTapPreview(c, r.target);
};

function pickVariant(text) {
  state.cycle = null;
  setShift(false);
  releaseCaps();
  emit(text);
}

let popupItems = [];

// Pointer capture keeps move/up events on the key while the popup is used; it can throw for stale pointers.
function capture(el, e) {
  try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
}

function hidePopup() {
  popup.hidden = true;
  popupItems = [];
}

function showPopup(btn, base, extraItems = []) {
  const upper = state.caps;
  const entries = [
    ...variantsFor(base, state.order).map((v) => ({
      text: upper ? v.text.toUpperCase() : v.text,
      title: v.langs.map((l) => LANG_NAME[l]).join('、'),
      select: () => pickVariant(upper ? v.text.toUpperCase() : v.text),
    })),
    ...extraItems,
  ];
  popup.replaceChildren(...entries.map((entry) => {
    const s = document.createElement('span');
    s.textContent = entry.text;
    s.title = entry.title || '';
    s.dataset.direct = entry.direct || '';
    s.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      entry.select ? entry.select() : pickVariant(entry.text);
      hidePopup();
    });
    return s;
  }));
  popupItems = [...popup.children];
  popup.hidden = false;
  const r = btn.getBoundingClientRect();
  const w = popup.offsetWidth;
  const h = popup.offsetHeight;
  popup.style.left = `${Math.max(4, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 4))}px`;
  popup.style.top = `${r.top - h - 6 < 4 ? r.bottom + 6 : r.top - h - 6}px`;
}

const itemAt = (x, y) => {
  const el = document.elementFromPoint(x, y);
  return popupItems.includes(el) ? el : null;
};


// ---- Glide typing (#40) ----
// Only QWERTY letter keys glide. A press becomes a glide when the finger
// clearly leaves the starting key *before* the long-press timer fires;
// once the variant popup is open the press is a long-press forever, so
// slide-to-variant is untouched. The candidate strip and the space bar
// have their own handlers and never see glide paths.
let glideOwner = null; // pointerId currently gliding, if any
let glideTrail = null;

function letterGeometry() {
  const centers = {};
  for (const b of document.querySelectorAll('.key[data-key]')) {
    if (!/^[a-z]$/.test(b.dataset.key)) continue;
    const r = b.getBoundingClientRect();
    centers[b.dataset.key] = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  const keyWidth = centers.q && centers.w
    ? Math.abs(centers.w.x - centers.q.x)
    : 36;
  return { centers, keyWidth };
}

function drawGlideTrail(points) {
  const kbd = $('kbd');
  if (!glideTrail || glideTrail.parentElement !== kbd) {
    glideTrail = document.createElement('canvas');
    glideTrail.id = 'glide-trail';
    glideTrail.setAttribute('aria-hidden', 'true');
    kbd.append(glideTrail);
  }
  const r = kbd.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  glideTrail.width = Math.round(r.width * dpr);
  glideTrail.height = Math.round(r.height * dpr);
  const ctx = glideTrail.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent') || '#1f6f5c';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  points.forEach((pt, i) => {
    const x = pt.x - r.left;
    const y = pt.y - r.top;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

function clearGlideTrail() {
  const trail = glideTrail;
  if (!trail) return;
  setTimeout(() => trail.getContext('2d')?.clearRect(0, 0, trail.width, trail.height), 140);
}

// Finger lifted after a glide: decode against the loaded dictionaries
// (English + toneless romanisation keys, on-device) and show the best
// key as the composing buffer with candidates from every alternative,
// so a wrong first guess is one tap away instead of a retype.
function finishGlide(path, centers, keyWidth, base, tap) {
  const decoded = decodeGlide(path, centers, keyWidth, dicts, activeOrder());
  if (!decoded.length) { tapKey(base, tap); return; } // no match: type the starting letter
  state.cycle = null;
  setShift(false);
  const cased = (k) => (state.caps
    ? (state.lock ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1))
    : k);
  const key = cased(decoded[0].key);
  releaseCaps();
  if (!state.on) { insert(`${key} `); return; } // conversion off: direct text, Gboard-style
  const hadBuffer = Boolean(state.buffer);
  compositionState.append(key);
  if (hadBuffer) { refresh(); return; } // syllable-by-syllable: normal candidates for the whole buffer
  const opts = state.sensitive
    ? { typo: false, hakDialect: state.hakDialect, context: '', prev2: '', bigram: {}, trigram: {} }
    : { typo: false, hakDialect: state.hakDialect, context: lastWord, prev2: prevWord2 && lastWord ? `${prevWord2} ${lastWord}` : '', bigram: learn.bi, trigram: learn.tri };
  const seen = new Set();
  const merged = [];
  for (const d of decoded) {
    const k = cased(d.key);
    const order = [d.lang, ...activeOrder().filter((l) => l !== d.lang)];
    for (const c of candidates(k, dicts, order, 8, prefer, opts)) {
      if (!c.langs.length || seen.has(c.text)) continue;
      seen.add(c.text);
      merged.push({ ...c, glide: k });
      if (merged.length >= 24) break;
    }
    if (merged.length >= 24) break;
  }
  if (!seen.has(state.buffer)) merged.push({ text: state.buffer, label: '原樣', langs: [] });
  state.glideFor = state.buffer;
  state.glideCands = personalise(merged);
  refresh();
}

// A character key: tap types it; long-press opens the variant popup (release over one to choose it).
function characterKey(base, tap = typePlain, longPressText = '') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'key';
  b.dataset.key = base;
  const lbl = document.createElement('span');
  lbl.className = 'lbl';
  const top = variantsFor(base, state.order)[0];
  const labels = dachenKeyLabels(base, top?.text || '', state.kbd === 'dachen' && state.layer === 'abc' && state.shift);
  lbl.textContent = labels.primary;
  b.append(lbl);
  if (top) {
    const h = document.createElement('span');
    h.className = 'hint';
    h.textContent = labels.secondary;
    b.append(h);
  }
  b.classList.toggle('dachen-shifted', state.kbd === 'dachen' && state.layer === 'abc' && state.shift && Boolean(top));
  if (longPressText) {
    const number = document.createElement('span');
    number.className = 'secondary-hint';
    number.textContent = longPressText;
    b.append(number);
  }

  let timer = null;
  let active = false;
  let opened = false;
  let pressStart = null;
  let path = null;
  let gliding = false;
  let geometry = null;

  const glideable = () => state.glide && state.kbd === 'qwerty' && state.layer === 'abc'
    && /^[a-z]$/.test(base) && !state.shift;

  b.addEventListener('pointerdown', (e) => {
    e.preventDefault(); // keep focus and caret in the textarea
    capture(b, e);
    active = true;
    opened = false;
    gliding = false;
    pressStart = { x: e.clientX, y: e.clientY };
    path = [pressStart];
    geometry = glideable() ? letterGeometry() : null;
    b.classList.add('down');
    if (hasVariants(base) || longPressText) {
      timer = setTimeout(() => {
        opened = true;
        showPopup(b, base, longPressText ? [{
          text: longPressText,
          title: /^\d$/.test(longPressText) ? '數字' : '符號',
          direct: /^\d$/.test(longPressText) ? 'digit' : 'punctuation',
          select: () => {
            if (/^\d$/.test(longPressText) && state.on && state.buffer) emit(longPressText);
            else if (/^\d$/.test(longPressText)) insert(longPressText);
            else typePunct(longPressText);
          },
        }] : []);
      }, LONG_PRESS_MS);
    }
  });
  b.addEventListener('pointermove', (e) => {
    if (opened) {
      const hit = itemAt(e.clientX, e.clientY);
      popupItems.forEach((s) => s.classList.toggle('on', s === hit));
      return;
    }
    if (!active || !geometry) return;
    const pt = { x: e.clientX, y: e.clientY };
    const last = path[path.length - 1];
    if (Math.hypot(pt.x - last.x, pt.y - last.y) > 3) path.push(pt);
    if (!gliding) {
      // Another finger is already gliding: this press stays a tap.
      if (glideOwner !== null) return;
      if (!isGlideStart(pressStart, pt, geometry.keyWidth)) return;
      gliding = true;
      glideOwner = e.pointerId;
      clearTimeout(timer); // moving early cancels the long-press popup
      hidePopup();
    }
    drawGlideTrail(path);
    const visited = pathLetters(path, geometry.centers, geometry.keyWidth).join('');
    if (visited) $('buffer').textContent = state.buffer ? `${state.buffer} ${visited}` : visited;
  });
  const finish = (e, cancelled) => {
    if (!active) return;
    active = false;
    clearTimeout(timer);
    b.classList.remove('down');
    if (gliding) {
      gliding = false;
      glideOwner = null;
      clearGlideTrail();
      if (cancelled) { refresh(); return; } // restore the real buffer display, type nothing
      path.push({ x: e.clientX, y: e.clientY });
      finishGlide(path, geometry.centers, geometry.keyWidth, base, tap);
      return;
    }
    if (!opened) {
      // A second finger tapping mid-glide must not type into the glide.
      if (!cancelled && glideOwner === null) tapKey(base, tap);
      return;
    }
    const hit = cancelled ? null : itemAt(e.clientX, e.clientY);
    // Released elsewhere: leave the popup open so a variant can still be tapped.
    if (hit) {
      if (hit.dataset.direct === 'digit' && state.on && state.buffer) emit(hit.textContent);
      else if (hit.dataset.direct === 'digit') insert(hit.textContent);
      else if (hit.dataset.direct === 'punctuation') typePunct(hit.textContent);
      else pickVariant(hit.textContent);
      hidePopup();
    }
  };
  b.addEventListener('pointerup', (e) => finish(e, false));
  b.addEventListener('pointercancel', (e) => finish(e, true));
  return b;
}

function actionKey(label, cls, fn, { repeat = false } = {}) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `key ${cls}`.trim();
  b.textContent = label;
  let t = null;
  const stop = () => { clearTimeout(t); clearInterval(t); b.classList.remove('down'); };
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    capture(b, e);
    b.classList.add('down');
    fn();
    if (repeat) t = setTimeout(() => { t = setInterval(fn, 60); }, 400);
  });
  b.addEventListener('pointerup', stop);
  b.addEventListener('pointercancel', stop);
  return b;
}

let spaceButton = null;
function updateSpaceLanguageLabel() {
  if (!spaceButton) return;
  const list = state.buffer ? state.cands : state.sugg;
  const candidate = list[state.sel] || list[0];
  const resolved = candidateLanguage(candidate, activeOrder()[0], LANG_NAME);
  const active = activeOrder()[0];
  // Keep language and dialect/Indigenous language visible in a fixed two-line
  // spacebar label; never let a long language name resize the candidate band.
  const main = active === 'hak' ? '客語' : active === 'ind' ? '族語'
    : active ? langLabel(active) : resolved.label;
  const detail = active === 'hak' ? hakDialect(state.hakDialect).name
    : active === 'ind' ? (IND_LANGS.find(([code]) => code === state.ind)?.[1] || '')
      : '';
  const mainNode = spaceButton.querySelector('.space-language');
  const detailNode = spaceButton.querySelector('.space-detail');
  const toneNode = spaceButton.querySelector('.space-tone');
  if (mainNode) mainNode.textContent = main;
  if (detailNode) {
    detailNode.textContent = detail;
    detailNode.hidden = !detail;
  }
  if (toneNode) toneNode.hidden = state.kbd !== 'dachen';
  const label = detail ? `${main}（${detail}）` : main;
  spaceButton.title = resolved.title || label;
  const toneHint = state.kbd === 'dachen' ? '；組字時輸入高平／頂平調，未組字時輸入空白' : '';
  spaceButton.setAttribute('aria-label', `空白鍵；目前語言：${label}${toneHint}`);
}

// ---- Space bar: tap = space / confirm highlighted candidate; swipe = move the highlight only.
// Long-press opens Android's IME picker, or the web fallback popup.

const STEP_PX = 22; // horizontal slide per step
const SLIDE_START_PX = 12; // a swipe this wide on the space bar starts moving through candidates

function moveSelection(d) {
  if (state.candidatePage && state.candidateWordOnly) {
    const source = state.buffer ? state.cands : state.sugg;
    const visible = source.map((c, i) => ({ c, i })).filter(({ c }) => graphemes(c.text || '').length > 1).map(({ i }) => i);
    if (visible.length > 1) {
      const current = visible.indexOf(state.sel);
      const position = Math.max(0, Math.min(visible.length - 1, (current < 0 ? 0 : current) + d));
      state.sel = visible[position];
      state.candidateDetailIndex = state.sel;
      state.candidateDetailVisible = true;
      state.candidateDetailPinned = true;
      render();
    }
  } else if (state.on && state.buffer && state.cands.length > 1) {
    state.sel = Math.max(0, Math.min(state.cands.length - 1, state.sel + d));
    state.candidateDetailIndex = state.sel;
    state.candidateDetailVisible = true;
    state.candidateDetailPinned = true;
    render();
  } else if (!state.buffer && state.candidatePage && state.sugg.length > 1) {
    state.sel = Math.max(0, Math.min(state.sugg.length - 1, state.sel + d));
    state.candidateDetailIndex = state.sel;
    state.candidateDetailVisible = true;
    render();
  } else if (!state.buffer) moveCaret(d);
}

function spaceKey() {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'key wide';
  const mainLabel = document.createElement('span');
  mainLabel.className = 'space-language';
  const detailLabel = document.createElement('small');
  detailLabel.className = 'space-detail';
  detailLabel.hidden = true;
  const toneLabel = document.createElement('small');
  toneLabel.className = 'space-tone';
  toneLabel.textContent = 'ˉ';
  toneLabel.hidden = state.kbd !== 'dachen';
  b.replaceChildren(mainLabel, detailLabel, toneLabel);
  spaceButton = b;
  let timer = null;
  let held = false;
  let sliding = false;
  let anchor = 0;
  let steps = 0;
  let pop = prioPop;
  let activeId = null; // owning pointer; one press fires exactly once
  let downAt = 0;
  let downMouse = false;
  let systemPicker = false;

  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (activeId !== null) return; // already held by another finger
    activeId = e.pointerId;
    downAt = e.timeStamp;
    downMouse = e.pointerType === 'mouse';
    capture(b, e);
    b.classList.add('down');
    held = false;
    sliding = false;
    systemPicker = false;
    anchor = e.clientX;
    steps = 0;
    timer = setTimeout(() => {
      held = true;
      if (hostInput.showInputMethodPicker()) { systemPicker = true; return; }
      pop = state.on && state.buffer && state.cands.length > 1 ? candPop : prioPop;
      openPop(pop, b);
    }, LONG_PRESS_MS);
  });
  b.addEventListener('pointermove', (e) => {
    if (e.pointerId !== activeId) return;
    if (!held && !sliding) {
      if (Math.abs(e.clientX - anchor) < SLIDE_START_PX) return;
      clearTimeout(timer);
      sliding = true;
      anchor = e.clientX;
    }
    const r = held ? pop.getBoundingClientRect() : { left: 0, right: 0, top: 0, bottom: 0 };
    const inPop = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (inPop || drag.li) {
      if (!drag.li) {
        const li = document.elementFromPoint(e.clientX, e.clientY)?.closest('li');
        if (li && li.parentElement === pop) dragStart(pop, li);
      }
      dragMove(e.clientX, e.clientY);
      return;
    }
    const target = Math.trunc((e.clientX - anchor) / STEP_PX);
    while (steps !== target) {
      const d = Math.sign(target - steps);
      steps += d;
      moveSelection(d);
    }
  });
  const finish = (e, cancelled) => {
    if (e.pointerId !== activeId) return;
    activeId = null; // clear first: one press can only ever fire once
    clearTimeout(timer);
    b.classList.remove('down');
    const heldMs = e.timeStamp - downAt;
    if (!held && !sliding) {
      // Tap = space / pick, with a short duration floor for touch so a
      // graze while reaching for the keyboard does not commit.
      if (shouldCommitSpaceTap({ held, sliding, systemPicker, cancelled, heldMs, minDuration: COMMIT_KEY_MIN_DURATION_MS, mouse: downMouse })) {
        state.cycle = null;
        const action = dachenSpacebarAction({
          keyboardMode: state.kbd,
          composing: Boolean(state.buffer),
          hasExplicitTone: /[ˊˇˋ˫˪˙]/u.test(state.buffer),
          firstToneEntered: state.dachenToneEntered,
          selectionArmed: state.spacebarSelectionArmed,
        });
        if (action === 'first-tone') {
          // First tone is implicit in language adapters; never write ˉ to buffer.
          compositionState.setToneEntered(true);
          refresh();
        } else if (action === 'commit') {
          compositionState.setSelectionArmed(false);
          commitAtBoundary();
        } else if (!press(' ')) insert(' ');
      }
      return;
    }
    const wasHeld = held;
    const wasSliding = sliding;
    held = false;
    sliding = false;
    if (systemPicker) { closePops(); return; }
    if (wasHeld && drag.li) dragEnd(); // reorder survives even a system cancel
    // A Dachen spacebar swipe arms candidate-select mode, but release never commits.
    if (wasSliding && steps !== 0 && state.kbd === 'dachen' && state.buffer) {
      compositionState.setSelectionArmed(true);
      render();
    }
    // Long-press selection remains a separate popup interaction.
    closePops();
  };
  b.addEventListener('pointerup', (e) => finish(e, false));
  b.addEventListener('pointercancel', (e) => finish(e, true));
  return b;
}

function row(...keys) {
  const r = document.createElement('div');
  r.className = 'row';
  r.append(...keys);
  return r;
}

function backspace() {
  compositionState.setToneEntered(false);
  compositionState.setSelectionArmed(false);
  doubleTap.reset(); clearPreview();
  if (!press('Backspace')) deleteBeforeCaret();
}

function buildKeyboard() {
  shiftBtn = actionKey('⇧', 'fn', () => {
    state.cycle = null;
    if (shiftBehavior(state.kbd, state.layer) === 'caps') toggleCaps();
    else setShift(!state.shift);
  });
  shiftBtn.setAttribute('aria-label', state.kbd === 'qwerty' && state.layer === 'abc' ? '切換大小寫 Shift' : '變體切換 Shift');
  shiftBtn.setAttribute('aria-pressed', String(shiftBehavior(state.kbd, state.layer) === 'caps' ? state.caps : state.shift));
  capsBtn = actionKey(state.lock ? 'AA' : 'Aa', 'fn', toggleCaps);
  capsBtn.setAttribute('aria-pressed', String(state.caps));
  capsBtn.setAttribute('aria-label', '大寫（連點兩下鎖定）');

  const chars = (s, tap, hints = {}) => [...s].map((c) => characterKey(c, tap, hints[c] || ''));
  // Every key on the symbol pages is punctuation; route all through the
  // full-width/half-width policy rather than the phonological Dachen cycler.
  const symbolTap = (c) => typePunct(c);
  const layer = (name) => () => { state.layer = name; state.cycle = null; setShift(false); buildKeyboard(); };
  const enter = actionKey('↵', 'fn', () => { if (!press('Enter')) insert('\\n'); });
  // Open the emoji panel on a completed click, not pointerdown: a finger
  // that starts on this key and drags away must not trigger the panel.
  const emoji = document.createElement('button');
  emoji.type = 'button';
  emoji.className = 'key fn emoji-key';
  emoji.textContent = '😊';
  emoji.setAttribute('aria-label', '開啟 Emoji 面板');
  emoji.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    openEmojiPanel();
  });
  const space = spaceKey();
  const back = actionKey('⌫', 'fn', backspace, { repeat: true });
  const bottomRow = (toggleLabel, toggleAction) => row(
    actionKey(toggleLabel, 'fn', toggleAction),
    characterKey(',', typePunct),
    emoji,
    space,
    characterKey('.', typePunct),
    characterKey('/', typePunct),
    enter,
  );

  if (state.layer === 'sym') {
    const symbolRows = state.kbd === 'dachen'
      ? [
          row(...chars(SYM_ROWS[0], symbolTap)),
          row(...chars(SYM_ROWS[1], symbolTap)),
          row(shiftBtn, ...chars(SYM_ROWS[2], symbolTap), back),
        ]
      : [
          row(...chars(SYM_ROWS[0], symbolTap)),
          row(shiftBtn, ...chars(SYM_ROWS[1], symbolTap, {"'": "^"}), back),
        ];
    $('kbd').replaceChildren(
      row(...chars('1234567890')),
      ...symbolRows,
      bottomRow('ABC', layer('abc')),
    );
    return;
  }
  if (state.kbd === 'dachen') {
    $('kbd').replaceChildren(
      row(...chars(DACHEN_ROWS[0], tapSymbol)),
      row(...chars(DACHEN_ROWS[1], tapSymbol)),
      row(...chars(DACHEN_ROWS[2], tapSymbol)),
      row(shiftBtn, ...chars(DACHEN_ROWS[3], tapSymbol), back),
      bottomRow('?123', layer('sym')),
    );
    return;
  }
  const numberHints = Object.fromEntries([...ROWS[1]].map((key, index) => [key, String((index + 1) % 10)]));
  const homeHints = Object.fromEntries([...ROWS[2]].map((key, index) => [key, '@#$_&-+()'[index]]));
  const bottomHints = Object.fromEntries([...ROWS[3]].map((key, index) => [key, `*\"':;!?`[index]]));
  const qwertyRows = [];
  if (state.numberRow) {
    const numberRow = row(...chars('1234567890', (digit) => {
      if (state.numSelect && state.buffer && pickByDigit(digit)) return;
      typePlain(digit);
    }));
    numberRow.classList.add('number-row');
    qwertyRows.push(numberRow);
  }
  qwertyRows.push(
    row(...chars(ROWS[1], typePlain, state.numberRow ? {} : numberHints)),
    row(...chars(ROWS[2], typePlain, homeHints)),
    row(shiftBtn, ...chars(ROWS[3], typePlain, bottomHints), back),
    bottomRow('?123', layer('sym')),
  );
  $('kbd').replaceChildren(...qwertyRows);
}

// ---- Settings ----

function updateHint() {
  const order = activeOrder().map(langLabel).join(' › ');
  const status = loading.size ? `字典載入中（${[...loading].map((l) => LANG_NAME[l]).join('、')}）…` : '';
  $('hint').textContent = state.sensitive
    ? '密碼欄：不學習、不記錄剪貼簿、不顯示個人建議。'
    : state.native
    ? '使用系統鍵盤：不進行轉換。'
    : `${status}優先順序：${order}。長按按鍵或 ⇧＋按鍵 選擇擴充字母與標點，空白鍵選字${state.numSelect ? '，組字中按數字 1–9 選編號候選' : ''}${state.oneHand !== 'off' ? `，單手模式（${state.oneHand === 'left' ? '靠左' : '靠右'} ${state.oneHandWidth}%）` : ''}。`;
}

function setOrder(list) {
  compositionState.setToneEntered(false);
  compositionState.setSelectionArmed(false);
  state.order = list;
  store.set('order', list);
  renderPriority();
  buildKeyboard();
  updateHint();
  refresh();
}

function setActive(lang, on) {
  compositionState.setToneEntered(false);
  compositionState.setSelectionArmed(false);
  const off = new Set(state.off);
  if (on) off.delete(lang); else if (LANGS.length - off.size > 1) off.add(lang);
  state.off = [...off];
  store.set('off', state.off);
  renderPriority();
  updateHint();
  refresh();
}

// Called by the Android shell every time the keyboard opens, so changes made
// in the app settings screen apply immediately (and vice versa via store.set).
// Called by the Android shell on every field change (#22): password and
// no-personalized-learning fields disable learning, personal ranking,
// suggestions and clipboard recording, and drop the learning context so
// nothing typed before/after leaks across the boundary.
window.__imeResetComposition = () => {
  compositionState.clear();
  lastWord = ''; prevWord2 = '';
  state.cycle = null;
  refresh();
};

window.__imeSetSensitive = (on) => {
  const next = on === true;
  if (next === state.sensitive) return;
  state.sensitive = next;
  compositionState.clear();
  lastWord = '';
  prevWord2 = '';
  state.cycle = null;
  document.body.classList.toggle('sensitive-field', next);
  refresh();
  updateHint();
};
if (state.sensitive) document.body.classList.add('sensitive-field');

window.__imeReloadSettings = () => {
  const mode = window.AndroidIME?.getKbdMode?.();
  if (mode && mode !== state.kbd) setKbd(mode);
  const order = normalizeOrder(bridgeGet('order'), LANGS);
  const off = normalizeOff(bridgeGet('off'), LANGS);
  const hak = normalizeHakDialect(bridgeGet('hakDialect') || state.hakDialect);
  if (hak !== state.hakDialect) setHakDialect(hak);
  const numSel = bridgeGet('numSelect');
  if (typeof numSel === 'boolean' && numSel !== state.numSelect) setNumSelect(numSel);
  const oneHand = normalizeOneHand(bridgeGet('oneHand') || state.oneHand);
  if (oneHand !== state.oneHand) setOneHand(oneHand);
  const ohWidth = bridgeGet('oneHandWidth');
  if (typeof ohWidth === 'number' && normalizeOneHandWidth(ohWidth) !== state.oneHandWidth) setOneHandWidth(ohWidth);
  const glide = bridgeGet('glide');
  if (typeof glide === 'boolean' && glide !== state.glide) setGlide(glide);
  if (order.join() === state.order.join() && off.join() === state.off.join()) return;
  compositionState.setToneEntered(false);
  compositionState.setSelectionArmed(false);
  state.order = order;
  state.off = off;
  renderPriority();
  buildKeyboard();
  updateHint();
  refresh();
};

// ---- Language priority: draggable list in the menu and in the space-bar popup ----

const prioPop = $('prio-pop');
const candPop = $('cand-pop');
const prioList = $('prio-list');
const drag = { ol: null, li: null };

function langLabel(l) {
  if (l === 'ind') return `族語（${IND_LANGS.find(([c]) => c === state.ind)[1]}）`;
  if (l === 'hak') return `客語（${hakDialect(state.hakDialect).name}）`;
  return LANG_NAME[l];
}

function renderPriority() {
  for (const ol of [prioList, prioPop]) {
    ol.replaceChildren(...state.order.map((l, i) => {
      const li = document.createElement('li');
      const on = !state.off.includes(l);
      li.dataset.lang = l;
      li.tabIndex = ol === prioList ? 0 : -1;
      li.setAttribute('role', 'checkbox');
      li.setAttribute('aria-checked', String(on));
      li.innerHTML = '<span class="n"></span><span class="name"></span><span class="st"></span>';
      li.querySelector('.n').textContent = i + 1;
      li.querySelector('.name').textContent = langLabel(l);
      li.querySelector('.st').textContent = on ? '啟用' : '停用';
      return li;
    }));
  }
  $('prio-strip').textContent = `優先：${activeOrder().map((l) => LANG_BADGE[l]).join(' › ')}`;
  const languageList = $('language-list');
  if (languageList) {
    languageList.replaceChildren(...state.order.map((l) => {
      const li = document.createElement('li');
      const on = !state.off.includes(l);
      li.dataset.lang = l;
      li.setAttribute('role', 'checkbox');
      li.setAttribute('aria-checked', String(on));
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = langLabel(l);
      const status = document.createElement('span');
      status.className = 'st';
      status.textContent = on ? '已啟用' : '已停用';
      li.append(name, status);
      return li;
    }));
  }
}

function dragStart(ol, li) {
  drag.ol = ol;
  drag.li = li;
  li.classList.add('grab');
}

// Moves the grabbed item to the slot under the pointer.
function dragMove(x, y) {
  const over = document.elementFromPoint(x, y)?.closest('li');
  if (!drag.li || !over || over === drag.li || over.parentElement !== drag.ol) return;
  const items = [...drag.ol.children];
  if (items.indexOf(drag.li) < items.indexOf(over)) over.after(drag.li); else over.before(drag.li);
}

function dragEnd() {
  if (drag.ol === candPop) {
    const picked = drag.li.dataset.text;
    const texts = [...candPop.children].map((li) => li.dataset.text);
    drag.ol = null;
    drag.li = null;
    reorderCandidates(texts, picked);
    return;
  }
  const lang = drag.li?.dataset.lang;
  const list = drag.ol ? [...drag.ol.children].map((li) => li.dataset.lang) : state.order;
  drag.ol = null;
  drag.li = null;
  if (list.join() !== state.order.join()) setOrder(list); else renderPriority();
  if (!menu.hidden) prioList.querySelector(`[data-lang="${lang}"]`)?.focus({ preventScroll: true });
}

// Direct dragging inside the menu list: a short press toggles the language, moving drags it.
let press0 = null;
prioList.addEventListener('pointerdown', (e) => {
  const li = e.target.closest('li');
  if (!li) return;
  press0 = { li, x: e.clientX, y: e.clientY, moved: false };
  capture(prioList, e);
});
prioList.addEventListener('pointermove', (e) => {
  if (!press0) return;
  if (!press0.moved && Math.hypot(e.clientX - press0.x, e.clientY - press0.y) > 6) {
    press0.moved = true;
    dragStart(prioList, press0.li);
  }
  if (press0.moved) dragMove(e.clientX, e.clientY);
});
const endPress = (cancelled) => {
  if (!press0) return;
  const { li, moved } = press0;
  press0 = null;
  if (moved) dragEnd();
  else if (!cancelled) setActive(li.dataset.lang, li.getAttribute('aria-checked') !== 'true');
};
prioList.addEventListener('pointerup', () => endPress(false));
prioList.addEventListener('pointercancel', () => endPress(true));

function renderCandPop() {
  candPop.replaceChildren(...state.cands.slice(0, 8).map((c, i) => {
    const li = document.createElement('li');
    li.dataset.text = c.text;
    const n = document.createElement('span');
    n.className = 'n';
    n.textContent = i + 1;
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = c.text;
    const cl = document.createElement('span');
    cl.className = 'cl';
    cl.textContent = c.label || '';
    li.append(n, name, cl);
    return li;
  }));
}

function openPop(pop, anchorEl) {
  if (pop === candPop) renderCandPop(); else renderPriority();
  pop.hidden = false;
  const r = anchorEl.getBoundingClientRect();
  const w = pop.offsetWidth;
  const h = pop.offsetHeight;
  pop.style.left = `${Math.max(4, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 4))}px`;
  pop.style.top = `${Math.max(4, r.top - h - 8)}px`;
}

function closePops() {
  prioPop.hidden = true;
  candPop.hidden = true;
}

// ---- Menu (GUI) with W A S D / arrow navigation; hold Shift to grab a language and move it ----

const menu = $('menu');
const settingsPanel = $('settings-panel');
let grabbed = null;

const languagePanel = $('language-panel');
const emojiPanel = $('emoji-panel');
function openLanguagePanel() {
  closeSettings();
  closeMenu();
  renderPriority();
  languagePanel.hidden = false;
}
function closeLanguagePanel() { languagePanel.hidden = true; }
function openEmojiPanel() {
  closeSettings();
  closeMenu();
  state.candidatePage = false;
  render();
  emojiCategory = 'smileys';
  $('emoji-search').value = '';
  renderEmojiPicker();
  emojiPanel.hidden = false;
}
function closeEmojiPanel() { emojiPanel.hidden = true; }
$('language-close')?.addEventListener('click', closeLanguagePanel);
$('emoji-close')?.addEventListener('click', closeEmojiPanel);
languagePanel?.addEventListener('click', (e) => { if (e.target === languagePanel) closeLanguagePanel(); });
emojiPanel?.addEventListener('click', (e) => { if (e.target === emojiPanel) closeEmojiPanel(); });
$('language-list')?.addEventListener('click', (e) => {
  const li = e.target.closest('li[data-lang]');
  if (!li) return;
  const lang = li.dataset.lang;
  setActive(lang, state.off.includes(lang));
  renderPriority();
});

function openSettings(section = 'keyboard') {
  closePops();
  menu.hidden = true;
  document.body.classList.add('settings-open');
  settingsPanel.hidden = false;
  settingsPanel.querySelectorAll('[data-settings-tab]').forEach((b) =>
    b.setAttribute('aria-pressed', String(b.dataset.settingsTab === section)));
  settingsPanel.querySelectorAll('[data-settings-panel]').forEach((p) =>
    p.hidden = p.dataset.settingsPanel !== section);
}
function closeSettings() {
  settingsPanel.hidden = true;
  document.body.classList.remove('settings-open');
}
settingsPanel?.querySelectorAll('[data-settings-tab]').forEach((b) => {
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    openSettings(b.dataset.settingsTab);
  });
});
$('settings-close')?.addEventListener('pointerdown', (e) => {
  e.preventDefault(); e.stopPropagation(); closeSettings();
});
settingsPanel?.addEventListener('pointerdown', (e) => {
  if (e.target === settingsPanel) closeSettings();
});

function openMenu(section = 'language') {
  closeSettings();
  renderPriority();
  menu.hidden = false;
  menu.querySelectorAll('[data-menu-tab]').forEach((button) =>
    button.setAttribute('aria-pressed', String(button.dataset.menuTab === section)));
  menu.querySelectorAll('[data-menu-panel]').forEach((panel) => {
    panel.hidden = panel.dataset.menuPanel !== section;
  });
  const target = menu.querySelector(`[data-menu-panel="${section}"]`);
  const firstControl = target?.querySelector('button, select, [tabindex="0"]');
  (firstControl || menu.querySelector(`[data-menu-tab="${section}"]`))?.focus({ preventScroll: true });
}
menu?.querySelectorAll('[data-menu-tab]').forEach((button) => {
  button.addEventListener('click', () => openMenu(button.dataset.menuTab));
});

function closeMenu() {
  grabbed = null;
  menu.hidden = true;
  pad.focus();
}

const navRows = () => [...menu.querySelectorAll('#prio-list li, .navrow')]
  .map((el) => (el.matches('li') ? [el] : [...el.querySelectorAll('button, select')]))
  .filter((r) => r.length);

function navigate(dr, dc) {
  const rows = navRows();
  let r = rows.findIndex((row) => row.includes(document.activeElement));
  if (r < 0) { rows[0][0].focus(); return; }
  let c = rows[r].indexOf(document.activeElement);
  if (dr) {
    r = Math.max(0, Math.min(rows.length - 1, r + dr));
    c = Math.min(c, rows[r].length - 1);
  } else {
    const el = rows[r][c];
    if (el.tagName === 'SELECT') {
      el.selectedIndex = Math.max(0, Math.min(el.options.length - 1, el.selectedIndex + dc));
      el.dispatchEvent(new Event('change'));
      return;
    }
    c = Math.max(0, Math.min(rows[r].length - 1, c + dc));
  }
  rows[r][c].focus();
}

function grabbedMove(d) {
  const li = grabbed;
  const sib = d < 0 ? li.previousElementSibling : li.nextElementSibling;
  if (!sib) return;
  if (d < 0) sib.before(li); else sib.after(li);
  li.focus();
  for (const [i, x] of [...prioList.children].entries()) x.querySelector('.n').textContent = i + 1;
}

const NAV_KEYS = { KeyW: [-1, 0], KeyS: [1, 0], KeyA: [0, -1], KeyD: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (emojiPanel && !emojiPanel.hidden) { e.preventDefault(); closeEmojiPanel(); return; }
    if (languagePanel && !languagePanel.hidden) { e.preventDefault(); closeLanguagePanel(); return; }
  }
  if (!settingsPanel.hidden) {
    if (e.key === 'Escape') { e.preventDefault(); closeSettings(); }
    return;
  }
  if (menu.hidden) return;
  if (e.key === 'Escape') { e.preventDefault(); closeMenu(); return; }
  if (e.key === 'Shift') {
    const li = document.activeElement.closest?.('#prio-list li');
    if (li && !e.repeat) { grabbed = li; li.classList.add('grab'); drag.ol = prioList; drag.li = li; }
    return;
  }
  const dir = NAV_KEYS[e.code];
  if (dir) {
    e.preventDefault();
    if (grabbed) { if (dir[0]) grabbedMove(dir[0]); } else navigate(...dir);
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && document.activeElement.matches?.('#prio-list li')) {
    e.preventDefault();
    const li = document.activeElement;
    setActive(li.dataset.lang, li.getAttribute('aria-checked') !== 'true');
    prioList.querySelector(`[data-lang="${li.dataset.lang}"]`)?.focus();
  }
});

document.addEventListener('keyup', (e) => {
  if (e.key !== 'Shift' || !grabbed) return;
  grabbed = null;
  dragEnd();
});

$('menu-btn').addEventListener('click', openMenu);
$('prio-strip').addEventListener('click', openMenu);
$('menu-close').addEventListener('click', closeMenu);
menu.addEventListener('pointerdown', (e) => { if (e.target === menu) closeMenu(); });

function setFullwidth(on) {
  state.fullwidth = on;
  store.set('fullwidth', on);
  $('toggle-fw').setAttribute('aria-pressed', String(on));
  if (state.layer === 'sym') buildKeyboard();
}

let indToken = 0;

async function setInd(code) {
  compositionState.setToneEntered(false);
  compositionState.setSelectionArmed(false);
  state.ind = code;
  store.set('ind', code);
  $('ind-lang').value = code;
  renderPriority();
  const token = ++indToken;
  loading.add('ind');
  updateHint();
  let d = new Dictionary([]);
  try { d = await loadDictionary('ind', `ind/${code}`); } catch (err) { console.error(err); }
  if (token !== indToken) return; // a newer choice is loading
  dicts.ind = d;
  loading.delete('ind');
  updateHint();
  refresh();
}

let hakToken = 0;

async function setHakDialect(id) {
  compositionState.setToneEntered(false);
  compositionState.setSelectionArmed(false);
  state.hakDialect = normalizeHakDialect(id);
  store.set('hakDialect', state.hakDialect);
  const sel = $('hak-dialect');
  if (sel) sel.value = state.hakDialect;
  renderPriority();
  const token = ++hakToken;
  loading.add('hak');
  updateHint();
  let d = new Dictionary([]);
  try {
    d = await loadDictionary('hak', hakDialect(state.hakDialect).file);
    d.applyFreq(await freqReady);
  } catch (err) { console.error(err); }
  if (token !== hakToken) return; // a newer choice is loading
  dicts.hak = d;
  loading.delete('hak');
  updateHint();
  refresh();
}

function setKbd(k) {
  if (state.kbd !== k) {
    compositionState.setToneEntered(false);
    compositionState.setSelectionArmed(false);
  }
  state.kbd = k;
  store.set('kbd', k);
  state.layer = 'abc';
  state.cycle = null;
  document.querySelectorAll('[data-kbd]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kbd === k)));
  const numberRowToggle = $('toggle-number-row');
  if (numberRowToggle) {
    numberRowToggle.disabled = k === 'dachen';
    numberRowToggle.title = k === 'dachen' ? '數字列僅適用 QWERTY 鍵盤' : '';
  }
  buildKeyboard();
  refresh();
}

function setOut(o) {
  state.out = o;
  store.set('out', o);
  document.querySelectorAll('[data-out]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.out === o)));
  render();
}

function setTypoSuggestions(on) {
  state.typoSuggestions = on === true;
  store.set('typo', state.typoSuggestions);
  $('toggle-typo')?.setAttribute('aria-pressed', String(state.typoSuggestions));
  refresh();
}
function setAutoCorrect(on) {
  state.autoCorrect = on === true;
  store.set('autoCorrect', state.autoCorrect);
  $('toggle-autocorrect')?.setAttribute('aria-pressed', String(state.autoCorrect));
  refresh();
}
function setNumSelect(on) {
  state.numSelect = on === true;
  store.set('numSelect', state.numSelect);
  $('toggle-numselect')?.setAttribute('aria-pressed', String(state.numSelect));
  render();
}

function setNumberRow(on) {
  state.numberRow = on === true;
  store.set('numberRow', state.numberRow);
  const toggle = $('toggle-number-row');
  if (toggle) {
    toggle.setAttribute('aria-pressed', String(state.numberRow));
    toggle.classList.toggle('active', state.numberRow);
    toggle.textContent = state.numberRow ? '隱藏數字列' : '顯示數字列';
    toggle.disabled = state.kbd === 'dachen';
    toggle.title = state.kbd === 'dachen' ? '數字列僅適用 QWERTY 鍵盤' : '';
  }
  buildKeyboard();
}

// One-hand mode (#44): shrink the composer + keyboard to one side.
// The choice and width are remembered (localStorage, and SharedPreferences
// via the bridge on Android, so the app settings screen agrees).
function applyOneHand() {
  document.body.dataset.onehand = state.oneHand;
  document.documentElement.style.setProperty('--onehand-w', `${state.oneHandWidth}%`);
  document.querySelectorAll('button[data-onehand]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.onehand === state.oneHand)));
  const slider = $('onehand-width');
  if (slider) slider.value = state.oneHandWidth;
  const label = $('onehand-width-val');
  if (label) label.textContent = `${state.oneHandWidth}%`;
}

function setOneHand(mode) {
  state.oneHand = normalizeOneHand(mode);
  store.set('oneHand', state.oneHand);
  applyOneHand();
  updateHint();
}

function setOneHandWidth(w) {
  state.oneHandWidth = normalizeOneHandWidth(w);
  store.set('oneHandWidth', state.oneHandWidth);
  applyOneHand();
}

function setGlide(on) {
  state.glide = on === true;
  store.set('glide', state.glide);
  $('toggle-glide')?.setAttribute('aria-pressed', String(state.glide));
  updateHint();
}

function setNative(on) {
  state.native = on;
  $('toggle-native').setAttribute('aria-pressed', String(on));
  $('kbd').hidden = on;
  // inputmode=none stops phones and tablets from popping up their own keyboard over ours.
  pad.setAttribute('inputmode', on ? 'text' : 'none');
  updateHint();
}

$('ind-lang').replaceChildren(...IND_LANGS.map(([code, name]) => new Option(name, code)));
$('ind-lang').addEventListener('change', (e) => setInd(e.target.value));
$('hak-dialect').replaceChildren(...HAK_DIALECTS.map((d) => new Option(d.name, d.id)));
$('hak-dialect').value = state.hakDialect;
$('hak-dialect').addEventListener('change', (e) => setHakDialect(e.target.value));
$('toggle-ime').addEventListener('click', (e) => {
  commitRaw();
  state.on = !state.on;
  e.currentTarget.setAttribute('aria-pressed', String(state.on));
});
$('toggle-fw').addEventListener('click', () => setFullwidth(!state.fullwidth));
$('toggle-native').addEventListener('click', () => setNative(!state.native));
$('toggle-numselect').addEventListener('click', () => setNumSelect(!state.numSelect));
$('toggle-typo')?.addEventListener('click', () => setTypoSuggestions(!state.typoSuggestions));
$('toggle-autocorrect')?.addEventListener('click', () => setAutoCorrect(!state.autoCorrect));
document.querySelectorAll('button[data-onehand]').forEach((b) => b.addEventListener('click', () => setOneHand(b.dataset.onehand)));
$('onehand-width').addEventListener('input', (e) => setOneHandWidth(e.target.value));
$('toggle-glide').addEventListener('click', () => setGlide(!state.glide));
$('copy').addEventListener('click', () => navigator.clipboard?.writeText(pad.value));
$('clear').addEventListener('click', () => { pad.value = ''; compositionState.setBuffer(''); compositionState.setToneEntered(false); state.cycle = null; refresh(); pad.focus(); });
document.addEventListener('pointerdown', (e) => { if (!popup.hidden && !popup.contains(e.target)) hidePopup(); }, true);
$('kbd').addEventListener('contextmenu', (e) => e.preventDefault());

document.querySelectorAll('[data-kbd]').forEach((b) => b.addEventListener('click', () => setKbd(b.dataset.kbd)));
document.querySelectorAll('[data-out]').forEach((b) => b.addEventListener('click', () => setOut(b.dataset.out)));
$('toggle-number-row')?.addEventListener('click', () => setNumberRow(!state.numberRow));
setKbd(state.kbd);
setOut(state.out);
setNumSelect(state.numSelect);
setTypoSuggestions(state.typoSuggestions);
setAutoCorrect(state.autoCorrect);
setNumberRow(state.numberRow);
applyOneHand();
setGlide(state.glide);
setNative(false);
setFullwidth(state.fullwidth);
setOrder(state.order);

// Word frequencies order homophones (wo → 我 first) and drive sentence inference for the Han dictionaries.
const freqReady = loadFrequencies().catch((err) => { console.error(err); return new Map(); });

for (const lang of LANGS.filter((l) => l !== 'ind' && l !== 'hak')) {
  loadDictionary(lang)
    .then(async (d) => {
      if (['nan', 'hak', 'cmn'].includes(lang)) d.applyFreq(await freqReady);
      dicts[lang] = d;
    })
    .catch((err) => console.error(err))
    .finally(() => { loading.delete(lang); updateHint(); refresh(); });
}
setInd(state.ind);
setHakDialect(state.hakDialect);

if (!IME && 'serviceWorker' in navigator && location.protocol !== 'file:') {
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

// ---- Gboard-style basics: local emoji picker, clipboard, height, haptics, dict ----
const EMOJI_GROUPS = [
  { id:'smileys', label:'表情', icon:'😀', items:[
    ['😀','笑臉 微笑'],['😃','開心 大笑'],['😄','開心'],['😁','露齒笑'],['😆','笑到瞇眼'],['😅','尷尬笑 冷汗'],
    ['😂','笑哭'],['🤣','笑翻'],['🥹','感動 流淚'],['😊','微笑 害羞'],['😇','天使'],['🙂','微笑'],
    ['🙃','顛倒'],['😉','眨眼'],['😍','愛心眼 喜歡'],['🥰','愛心 療癒'],['😘','親吻'],['😋','好吃'],
    ['😎','墨鏡 酷'],['🤓','眼鏡'],['🧐','思考'],['🤔','思考 想想'],['🫡','敬禮'],['🤗','擁抱'],
    ['🤭','偷笑'],['🫢','驚訝'],['🤫','噓'],['🤥','說謊'],['😐','無表情'],['😑','無言'],
    ['😶','沉默'],['🙄','白眼'],['😏','得意'],['😴','睡覺'],['🥱','打哈欠'],['😮','驚訝'],
    ['😱','尖叫'],['🥺','拜託 可憐'],['😭','大哭'],['😢','哭泣'],['😡','生氣'],['🤬','罵人'],
    ['😤','不滿'],['😷','口罩 生病'],['🤒','發燒'],['🤧','打噴嚏'],['🥳','派對'],['🤩','星星眼'],
  ]},
  { id:'people', label:'人物', icon:'👋', items:[
    ['👋','揮手'],['🤚','手掌'],['🖐️','張手'],['✋','停止'],['🖖','瓦肯手勢'],['👌','OK'],
    ['🤌','手勢'],['🤏','一點點'],['✌️','勝利 YA'],['🤞','幸運'],['🫰','愛心手勢'],['🤟','我愛你'],
    ['🤘','搖滾'],['🤙','打電話'],['👈','向左'],['👉','向右'],['👆','向上'],['👇','向下'],
    ['☝️','指上'],['👍','讚'],['👎','倒讚'],['✊','拳頭'],['👊','碰拳'],['👏','鼓掌'],
    ['🙌','歡呼'],['👐','雙手張開'],['🤲','捧手'],['🙏','感謝 拜託'],['💪','肌肉 力量'],['🫶','手比愛心'],
    ['💅','美甲'],['🧑‍💻','工程師'],['👨‍👩‍👧‍👦','家庭'],['🧑‍🎓','學生'],['🧑‍🏫','老師'],
  ]},
  { id:'animals', label:'動物', icon:'🐱', items:[
    ['🐶','狗'],['🐱','貓'],['🐭','老鼠'],['🐹','倉鼠'],['🐰','兔子'],['🦊','狐狸'],
    ['🐻','熊'],['🐼','貓熊'],['🐨','無尾熊'],['🐯','老虎'],['🦁','獅子'],['🐮','牛'],
    ['🐷','豬'],['🐸','青蛙'],['🐵','猴子'],['🙈','猴子'],['🐔','雞'],['🐧','企鵝'],
    ['🐦','鳥'],['🦆','鴨'],['🦉','貓頭鷹'],['🦇','蝙蝠'],['🐺','狼'],['🐗','野豬'],
    ['🐴','馬'],['🦄','獨角獸'],['🐝','蜜蜂'],['🦋','蝴蝶'],['🐢','烏龜'],['🐍','蛇'],
    ['🐙','章魚'],['🦀','螃蟹'],['🐠','熱帶魚'],['🐬','海豚'],['🐳','鯨魚'],['🦖','恐龍'],
  ]},
  { id:'food', label:'食物', icon:'🍜', items:[
    ['🍎','蘋果'],['🍊','橘子'],['🍋','檸檬'],['🍌','香蕉'],['🍉','西瓜'],['🍇','葡萄'],
    ['🍓','草莓'],['🫐','藍莓'],['🍒','櫻桃'],['🍑','水蜜桃'],['🥭','芒果'],['🍍','鳳梨'],
    ['🥑','酪梨'],['🍅','番茄'],['🥕','紅蘿蔔'],['🌽','玉米'],['🥐','可頌'],['🍞','麵包'],
    ['🧀','起司'],['🥚','雞蛋'],['🍳','煎蛋'],['🥞','鬆餅'],['🧇','格子鬆餅'],['🍔','漢堡'],
    ['🍟','薯條'],['🍕','披薩'],['🌭','熱狗'],['🥪','三明治'],['🌮','塔可'],['🍜','拉麵'],
    ['🍝','義大利麵'],['🍣','壽司'],['🍱','便當'],['🥟','餃子'],['🍚','白飯'],['🍙','飯糰'],
    ['🍰','蛋糕'],['🎂','生日蛋糕'],['🍩','甜甜圈'],['🍪','餅乾'],['☕','咖啡'],['🧋','珍珠奶茶'],
    ['🍵','茶'],['🥤','飲料'],['🍺','啤酒'],['🍷','紅酒'],
  ]},
  { id:'travel', label:'旅行', icon:'🚗', items:[
    ['🚗','汽車'],['🚕','計程車'],['🚌','公車'],['🚎','無軌電車'],['🏎️','賽車'],['🚓','警車'],
    ['🚑','救護車'],['🚲','腳踏車'],['🛵','機車'],['🏍️','重機'],['🚂','火車'],['🚆','電車'],
    ['🚄','高鐵'],['✈️','飛機'],['🛫','起飛'],['🛬','降落'],['🚀','火箭'],['⛵','帆船'],
    ['🚢','船'],['🗺️','地圖'],['🧭','指南針'],['🏖️','海灘'],['🏝️','島嶼'],['⛰️','山'],
    ['🏕️','露營'],['🏠','房子'],['🏙️','城市'],['🌉','橋'],['🌃','夜景'],['🗼','塔'],
  ]},
  { id:'activities', label:'活動', icon:'⚽', items:[
    ['⚽','足球'],['🏀','籃球'],['🏈','美式足球'],['⚾','棒球'],['🎾','網球'],['🏐','排球'],
    ['🏉','橄欖球'],['🥏','飛盤'],['🎱','撞球'],['🏓','桌球'],['🏸','羽球'],['🥊','拳擊'],
    ['🥋','武術'],['⛳','高爾夫'],['🎯','射箭'],['🎮','電玩'],['🎲','骰子'],['🎸','吉他'],
    ['🎹','鋼琴'],['🎷','薩克斯風'],['🎺','小號'],['🥁','鼓'],['🎤','麥克風'],['🎧','耳機'],
    ['🎬','電影'],['🎨','藝術'],['🎉','慶祝'],['🎊','彩帶'],['🎁','禮物'],['🏆','獎盃'],
  ]},
  { id:'objects', label:'物品', icon:'💡', items:[
    ['⌚','手錶'],['📱','手機'],['💻','筆電'],['⌨️','鍵盤'],['🖥️','桌機'],['🖨️','印表機'],
    ['📷','相機'],['📹','攝影機'],['💡','燈泡'],['🔦','手電筒'],['📚','書'],['📖','閱讀'],
    ['✏️','鉛筆'],['🖊️','筆'],['📝','筆記'],['📌','圖釘'],['📎','迴紋針'],['🔑','鑰匙'],
    ['🔒','鎖'],['🔋','電池'],['🔌','插頭'],['🧰','工具箱'],['🛠️','工具'],['🧹','掃把'],
    ['🧺','洗衣籃'],['🛏️','床'],['🛁','浴缸'],['🚿','淋浴'],['🧴','乳液'],['🎒','背包'],
  ]},
  { id:'symbols', label:'符號', icon:'❤️', items:[
    ['❤️','紅心 愛'],['🧡','橘心'],['💛','黃心'],['💚','綠心'],['💙','藍心'],['💜','紫心'],
    ['🖤','黑心'],['🤍','白心'],['💔','心碎'],['💕','愛心'],['💞','旋轉愛心'],['💖','閃亮愛心'],
    ['💯','一百分'],['💢','怒氣'],['💥','爆炸'],['💫','暈眩'],['💦','水滴'],['💤','睡覺'],
    ['🔥','火焰'],['✨','閃亮'],['⭐','星星'],['🌟','閃耀'],['🌈','彩虹'],['☀️','太陽'],
    ['🌙','月亮'],['☁️','雲'],['🌧️','下雨'],['❄️','雪'],['⚡','閃電'],['✅','正確'],
    ['❌','錯誤'],['⚠️','警告'],['❓','問號'],['❗','驚嘆號'],['💬','對話'],['♻️','回收'],
  ]},
];
let emojiCategory = 'smileys';
function renderEmojiPicker() {
  const recent = state.sensitive ? [] : (store.get('emojiRecent') || []);
  const groups = [{ id:'recent', label:'最近', icon:'🕘', items:recent.map((emoji) => [emoji, '最近使用']) }, ...EMOJI_GROUPS];
  const query = ($('emoji-search')?.value || '').trim().toLocaleLowerCase();
  const nav = $('emoji-categories');
  nav.replaceChildren(...groups.map((group) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = group.icon;
    button.title = group.label;
    button.setAttribute('aria-label', group.label);
    button.setAttribute('aria-pressed', String(emojiCategory === group.id && !query));
    button.addEventListener('click', () => { emojiCategory = group.id; $('emoji-search').value = ''; renderEmojiPicker(); });
    return button;
  }));
  let items;
  if (query) {
    const seen = new Set();
    items = groups.flatMap((group) => group.items).filter(([emoji, keywords]) => {
      const match = `${emoji} ${keywords}`.toLocaleLowerCase().includes(query);
      if (!match || seen.has(emoji)) return false;
      seen.add(emoji); return true;
    });
  } else {
    items = (groups.find((group) => group.id === emojiCategory) || groups[1]).items;
  }
  $('emoji-grid').replaceChildren(...items.map(([emoji, keywords]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = emoji;
    button.title = keywords;
    button.setAttribute('aria-label', `${keywords} ${emoji}`);
    button.addEventListener('click', () => {
      if (!state.sensitive) store.set('emojiRecent', [emoji, ...recent.filter((item) => item !== emoji)].slice(0, 32));
      if (state.buffer) commit();
      insert(emoji);
      closeEmojiPanel();
    });
    return button;
  }));
}
$('emoji-search')?.addEventListener('input', renderEmojiPicker);

function renderClip() {
  if (state.sensitive) {
    $('clip-list').replaceChildren(Object.assign(document.createElement('span'), { textContent: '（密碼欄已停用剪貼簿）' }));
    return;
  }
  const clip = store.get('clip') || [];
  $('clip-list').replaceChildren(...(clip.length ? clip.map((t) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = t;
    b.addEventListener('click', () => { insert(t); closeMenu(); });
    return b;
  }) : [Object.assign(document.createElement('span'), { textContent: '（尚無）' })]));
}
$('clip-clear').addEventListener('click', () => { store.set('clip', []); renderClip(); });
function renderDict() {
  if (state.sensitive) {
    $('dict-list').replaceChildren(Object.assign(document.createElement('span'), { textContent: '（密碼欄已停用個人字典）' }));
    return;
  }
  const top = Object.entries(learn.uni).sort((a, b) => b[1] - a[1]).slice(0, 20);
  $('dict-list').replaceChildren(...(top.length ? top.map(([t, n]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = `${t} ×${n} ✕`;
    b.setAttribute('aria-label', `刪除學習詞 ${t}`);
    b.addEventListener('click', () => { delete learn.uni[t]; saveLearn(); renderDict(); });
    return b;
  }) : [Object.assign(document.createElement('span'), { textContent: '（尚無學習資料）' })]));
}
let clearArmed = false;
$('dict-clear').addEventListener('click', (e) => {
  if (!clearArmed) {
    clearArmed = true;
    e.currentTarget.textContent = '確定清除全部學習資料與剪貼簿？再點一次';
    setTimeout(() => { clearArmed = false; e.currentTarget.textContent = '清除全部學習資料'; }, 4000);
    return;
  }
  clearArmed = false;
  e.currentTarget.textContent = '清除全部學習資料';
  learn = clearLearningData(store);
  lastWord = ''; prevWord2 = '';
  renderDict(); renderClip(); refresh();
  $('privacy-status').textContent = '學習資料與剪貼簿歷史已清除。';
});
$('dict-export').addEventListener('click', async () => {
  const json = JSON.stringify(buildLearningExport(learn, store.get('clip') || []), null, 2);
  const status = $('privacy-status');
  if (hostInput.copyTextAvailable) {
    // Android WebView has no download UI: hand the JSON to the system
    // clipboard (explicit user action) so it can be pasted anywhere.
    status.textContent = hostInput.copyText(json)
      ? '學習資料 JSON 已複製到剪貼簿，可貼到記事或檔案保存。'
      : '複製失敗，請稍後再試。';
    return;
  }
  try {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'ime-tw-learning.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = '學習資料已匯出為 ime-tw-learning.json。';
  } catch {
    try { await navigator.clipboard.writeText(json); status.textContent = '學習資料 JSON 已複製到剪貼簿。'; }
    catch { status.textContent = '匯出失敗，請稍後再試。'; }
  }
});
const heightInput = $('kbd-height');
heightInput.value = store.get('keyH') || 46;
document.documentElement.style.setProperty('--key-h', `${heightInput.value}px`);
heightInput.addEventListener('input', () => {
  document.documentElement.style.setProperty('--key-h', `${heightInput.value}px`);
  store.set('keyH', Number(heightInput.value));
});
const vibBtn = $('toggle-vibrate');
vibBtn.setAttribute('aria-pressed', String(store.get('vibrate') === true));
vibBtn.addEventListener('click', () => {
  const on = store.get('vibrate') !== true;
  store.set('vibrate', on);
  vibBtn.setAttribute('aria-pressed', String(on));
  if (on) navigator.vibrate?.(15);
});
document.addEventListener('pointerdown', (e) => {
  if (store.get('vibrate') === true && e.target.closest?.('.key')) navigator.vibrate?.(10);
}, true);
const capBtn = $('toggle-autocap');
capBtn.setAttribute('aria-pressed', String(store.get('autocap') !== false));
capBtn.addEventListener('click', () => {
  const on = store.get('autocap') === false;
  store.set('autocap', on);
  capBtn.setAttribute('aria-pressed', String(on));
});
$('menu-btn').addEventListener('click', () => { renderClip(); renderDict(); });

const typoBtn = document.createElement('button');
typoBtn.type = 'button';
typoBtn.textContent = 'typo 校正候選';
typoBtn.setAttribute('aria-pressed', String(store.get('typo') !== false));
typoBtn.addEventListener('click', () => {
  const on = store.get('typo') === false;
  store.set('typo', on);
  typoBtn.setAttribute('aria-pressed', String(on));
  refresh();
});
$('toggle-autocap').after(typoBtn);


