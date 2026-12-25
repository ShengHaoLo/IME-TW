export function topBandMode(buffer) {
  return buffer ? 'candidates' : 'options';
}

export function shiftBehavior(keyboardMode, layer) {
  return keyboardMode === 'qwerty' && layer === 'abc' ? 'caps' : 'variants';
}

export function candidateLanguage(candidate, fallbackLanguage, names) {
  const languages = Array.isArray(candidate?.langs) ? candidate.langs.filter((code) => names[code]) : [];
  const code = languages[0] || fallbackLanguage;
  const label = names[code] || '語言';
  const title = languages.length ? languages.map((item) => names[item]).join('、') : label;
  return { code, label, title };
}

export function shouldCommitSpaceTap({ held, sliding, systemPicker, cancelled, heldMs, minDuration, mouse }) {
  return !held && !sliding && !systemPicker && !cancelled && (mouse || heldMs >= minDuration);
}

// Dachen spacebar is a tone key first; it becomes candidate-select only after
// a tone, an implicit first-tone event, a completed key cycle, or a swipe.
// QWERTY and idle keyboards always retain ordinary space insertion.
export function dachenSpacebarAction({ keyboardMode, composing, hasExplicitTone, firstToneEntered, selectionArmed }) {
  if (keyboardMode !== 'dachen' || !composing) return 'space';
  return hasExplicitTone || firstToneEntered || selectionArmed ? 'commit' : 'first-tone';
}
