// Platform-neutral state for an in-progress IME composition.
// This module deliberately has no DOM, storage, dictionary, or host dependencies.
export function createCompositionState(initial = {}) {
  if (!initial || typeof initial !== 'object' || Array.isArray(initial)) {
    throw new TypeError('initial composition state must be an object');
  }

  let buffer = initial.buffer ?? '';
  let toneEntered = initial.toneEntered ?? false;
  let selectionArmed = initial.selectionArmed ?? false;

  if (typeof buffer !== 'string') {
    throw new TypeError('composition buffer must be a string');
  }

  if (typeof toneEntered !== 'boolean' || typeof selectionArmed !== 'boolean') {
    throw new TypeError('composition flags must be booleans');
  }

  const setBuffer = (value) => {
    if (typeof value !== 'string') throw new TypeError('composition buffer must be a string');
    buffer = value;
    return snapshot();
  };

  const setFlag = (value, name) => {
    if (typeof value !== 'boolean') throw new TypeError(`${name} must be a boolean`);
    return value;
  };

  const snapshot = () => Object.freeze({ buffer, toneEntered, selectionArmed });

  return Object.freeze({
    get buffer() { return buffer; },
    get toneEntered() { return toneEntered; },
    get selectionArmed() { return selectionArmed; },
    setBuffer,
    append(value) {
      if (typeof value !== 'string') throw new TypeError('composition input must be a string');
      buffer += value;
      return snapshot();
    },
    setToneEntered(value) {
      toneEntered = setFlag(value, 'toneEntered');
      return snapshot();
    },
    setSelectionArmed(value) {
      selectionArmed = setFlag(value, 'selectionArmed');
      return snapshot();
    },
    clear() {
      buffer = '';
      toneEntered = false;
      selectionArmed = false;
      return snapshot();
    },
    snapshot,
  });
}
