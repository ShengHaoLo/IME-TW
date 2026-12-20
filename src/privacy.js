// Privacy helpers (#22): pure logic shared by app.js and tests.
//
// Sensitive fields (password inputs, or fields the host app marks with
// IME_FLAG_NO_PERSONALIZED_LEARNING) must never feed learning, the
// personal dictionary, next-word suggestions, or the local clipboard
// history. The Android shell detects the field type and tells the
// keyboard via window.__imeSetSensitive; everything here is the
// keyboard-side gate plus export/clear of the on-device learning data.

export const LEARNING_KEYS = ['pref', 'uni', 'bi', 'tri'];

export function isLearningAllowed(sensitive) {
  return !sensitive;
}

export function emptyLearning() {
  return { pref: {}, uni: {}, bi: {}, tri: {} };
}

const clone = (v) => JSON.parse(JSON.stringify(v ?? {}));

// The export is exactly what is stored on-device: learned preferences,
// word counts, word-pair/triple counts, and the local clipboard history.
// Nothing else (no settings, no typed text beyond those records).
export function buildLearningExport(learn, clip, exportedAt = new Date().toISOString()) {
  return {
    app: 'IME-TW',
    kind: 'learning-data',
    version: 1,
    exportedAt,
    learn: {
      pref: clone(learn?.pref),
      uni: clone(learn?.uni),
      bi: clone(learn?.bi),
      tri: clone(learn?.tri),
    },
    clip: Array.isArray(clip) ? [...clip] : [],
  };
}

// Wipe every learning record and the clipboard history from storage.
// Returns a fresh empty learning object for the caller to adopt.
export function clearLearningData(store) {
  for (const k of LEARNING_KEYS) store.set(k, {});
  store.set('clip', []);
  return emptyLearning();
}
