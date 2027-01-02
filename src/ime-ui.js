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


// Dachen Shift changes which legend is visually primary without changing the
// underlying key identity or the language-prioritized variant sequence.
export function dachenKeyLabels(base, nextVariant, shifted) {
  if (!shifted || !nextVariant) return { primary: base, secondary: nextVariant || '' };
  return { primary: nextVariant, secondary: base };
}

// Keep pronunciation metadata separated by language and follow the user's
// active language priority. Multiple readings in one language remain visible.
export function candidateReadingGroups(candidate, order = [], names = {}) {
  const groups = new Map();
  const readings = Array.isArray(candidate?.readings) ? candidate.readings : [];
  for (const item of readings) {
    if (!item?.lang) continue;
    const group = groups.get(item.lang) || { code: item.lang, label: names[item.lang] || item.lang, readings: [], dialects: [] };
    if (item.reading && !group.readings.includes(item.reading)) group.readings.push(item.reading);
    if (item.dialect && !group.dialects.includes(item.dialect)) group.dialects.push(item.dialect);
    groups.set(item.lang, group);
  }
  if (!groups.size && candidate?.latin) {
    const code = candidate.langs?.[0] || order[0] || '';
    groups.set(code, { code, label: names[code] || code || '讀音', readings: [candidate.latin], dialects: candidate.dialect ? [candidate.dialect] : [] });
  }
  for (const code of candidate?.langs || []) {
    if (!groups.has(code)) groups.set(code, {
      code, label: names[code] || code, readings: [],
      dialects: code === 'hak' && candidate.dialect ? [candidate.dialect] : [],
    });
  }
  const priority = new Map(order.map((code, index) => [code, index]));
  return [...groups.values()].sort((a, b) =>
    (priority.get(a.code) ?? order.length) - (priority.get(b.code) ?? order.length));
}


// Only auto-apply a correction when the user opted in and exactly one
// dictionary correction exists with no normal lexical candidate to prefer.
export function autoCorrectionIndex(candidates, enabled) {
  if (!enabled || !Array.isArray(candidates)) return null;
  const corrections = candidates.map((candidate, index) => ({ candidate, index }))
    .filter(({ candidate }) => candidate?.typo === true);
  const hasNormalLexical = candidates.some((candidate) =>
    candidate?.langs?.length > 0 && candidate.typo !== true);
  return corrections.length === 1 && !hasNormalLexical ? corrections[0].index : null;
}


// Keep the raw spelling selected by default when correction is not enabled.
// With explicit opt-in, select only a unique correction and never override a
// normal lexical candidate or an ambiguous correction set.
export function defaultCandidateIndex(candidates, autoCorrect) {
  const correction = autoCorrectionIndex(candidates, autoCorrect);
  if (correction !== null) return correction;
  if (Array.isArray(candidates)) {
    const normal = candidates.findIndex((candidate) => candidate?.langs?.length > 0 && candidate.typo !== true);
    if (normal >= 0) return normal;
    if (candidates.some((candidate) => candidate?.typo === true)) {
      const raw = candidates.findIndex((candidate) => candidate?.label === '原樣');
      if (raw >= 0) return raw;
    }
  }
  return 0;
}
