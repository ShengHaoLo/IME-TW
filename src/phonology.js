// Language-relative tone classes and spacebar state policy.
export const TONE_CLASSES = {
  highLevel: { key: ' ', label: '高平／頂平調' },
  highRising: { key: 'ˊ', label: '高升調' },
  lowLevelOrRising: { key: 'ˇ', label: '低平／低升調' },
  highFalling: { key: 'ˋ', label: '高降調' },
  midLevel: { key: '˫', label: '中平調' },
  bottomLevelOrLowFalling: { key: '˪', label: '底平／低降調' },
};

// Resolve the intended spacebar action from explicit composition state.
// A completed tone takes precedence over candidate selection; no composition
// always means a literal space.
export function resolveSpacebarAction({ composing = false, toneEntered = false, gesture = 'tap' } = {}) {
  if (!composing) return 'insert-space';
  if (gesture === 'swipe') return 'browse-candidates';
  if (gesture === 'repeat') return 'select-candidate';
  if (!toneEntered) return 'enter-high-level-tone';
  return 'select-candidate';
}

export function languageSpacebarLabel({ languageName = '語言', dialectName = '' } = {}) {
  return dialectName ? `${languageName}・${dialectName}` : languageName;
}

// Keep transliteration, romanization, kana conversion and semantic translation
// as distinct candidate kinds. The adapter supplies verified lexical records.
export function outputCandidate({ input, value, script, kind, language, source = null, confidence = null }) {
  if (!input || !value || !script || !kind || !language) throw new TypeError('Incomplete output candidate');
  if (!['phonetic-transliteration', 'romanization', 'kana', 'han', 'translation', 'semantic-equivalent'].includes(kind)) {
    throw new TypeError(`Unsupported output kind: ${kind}`);
  }
  return { input, value, script, kind, language, source, confidence };
}

// Explicit metadata for the implicit first tone supplied by the Dachen spacebar.
// The display notation is descriptive only; it is never inserted into the input buffer.
export function spacebarToneMetadata({ keyboardMode = 'qwerty', composing = false, toneEntered = false } = {}) {
  if (keyboardMode !== 'dachen' || !composing || !toneEntered) return null;
  return Object.freeze({ category: 'high-level', notation: 'ˉ', source: 'spacebar' });
}
